import { generateUuid, getSupabase, isDbConnected, isValidUuid } from '../config/db.js';
import { computeResult } from './scoring.service.js';
import {
  analyse,
  compressKeystrokes,
  computeKeystrokeChecksum,
} from './anticheat.service.js';
import { applyRace } from './stats.service.js';
import { appCache } from './cache.service.js';
import { DEFAULT_FLUSH_TIMEOUT_MS } from './batch.service.js';

function compareEntries(a, b) {
  if (a.dnf !== b.dnf) {
    return a.dnf ? 1 : -1;
  }
  if (!a.dnf && !b.dnf) {
    const timeDiff = (a.timeMs || Infinity) - (b.timeMs || Infinity);
    if (timeDiff !== 0) return timeDiff;
  }
  return (b.netWpm || 0) - (a.netWpm || 0);
}

/**
 * Finalizes a completed or timed-out race:
 * - Flushes late keystroke batches (up to 2 s)
 * - Rebuilds text & computes WPM/accuracy via `computeResult`
 * - Runs 6-signal anti-cheat via `analyse`
 * - Persists `races`, `keystrokes`, `flags` in Supabase and updates `stats.service.applyRace`
 */
export async function finalizeRace(room, race, deps = {}) {
  const {
    computeResultFn = computeResult,
    analyseFn = analyse,
    applyRaceFn = applyRace,
    persistHooks = null,
    flushTimeoutMs = DEFAULT_FLUSH_TIMEOUT_MS,
    persistToDb = isDbConnected(),
  } = deps;

  if (!room || !race) {
    return { raceDoc: null, results: [] };
  }

  const humanRacers = room.racers.filter((r) => !r.isGhost);
  const computedEntries = [];

  for (const racer of humanRacers) {
    const state = race.racers?.get(racer.userId);
    let keys = [];
    if (state?.tracker) {
      keys = await state.tracker.flushPending(flushTimeoutMs);
    }

    const result = computeResultFn(race.text || '', keys);
    const meta = {
      events: state?.metaEvents || [],
      seqGaps: state?.tracker?.seqGaps || [],
      reorderedCount: state?.tracker?.reorderedCount || 0,
    };
    const anticheat = analyseFn(keys, result, meta);

    const completedText = state?.done && !state?.dnf;
    const dnf = Boolean(state?.dnf) || !completedText;
    const timeMs =
      state?.finishT && state.finishT > 0
        ? state.finishT
        : result.finishT > 0
          ? result.finishT
          : Math.max(0, Date.now() - race.startAt);

    computedEntries.push({
      racer,
      keys,
      result,
      anticheat,
      dnf,
      timeMs,
      netWpm: result.netWpm,
      grossWpm: result.grossWpm,
      acc: result.accuracy,
      series: result.series,
    });
  }

  computedEntries.sort(compareEntries);

  const participantDocs = computedEntries.map((entry, idx) => {
    const place = idx + 1;
    const isGuest = Boolean(entry.racer.isGuest) || !isValidUuid(String(entry.racer.userId));
    return {
      userId: isGuest ? null : String(entry.racer.userId),
      guestName: isGuest ? entry.racer.name : null,
      place: entry.dnf ? null : place,
      netWpm: entry.netWpm,
      grossWpm: entry.grossWpm,
      acc: entry.acc,
      timeMs: entry.timeMs,
      dnf: entry.dnf,
      flagged: entry.anticheat.flagged,
      reasons: entry.anticheat.reasons,
    };
  });

  let raceDoc = null;
  const resolvedRaceId = isValidUuid(String(race.raceId)) ? String(race.raceId) : generateUuid();

  if ((persistToDb || persistHooks?.createRace) && isValidUuid(String(race.textId))) {
    const racePayload = {
      id: resolvedRaceId,
      room_id: room.code,
      text_id: String(race.textId),
      mode: race.mode || room.mode || 'QUOTE',
      start_at: new Date(race.startAt).toISOString(),
      ended_at: new Date().toISOString(),
      participants: participantDocs,
    };

    if (persistHooks?.createRace) {
      raceDoc = await persistHooks.createRace(racePayload);
    } else {
      const supabase = getSupabase();
      const { data } = await supabase.from('races').insert(racePayload).select('*').single();
      raceDoc = data;
    }
  }

  const results = [];
  for (let i = 0; i < computedEntries.length; i += 1) {
    const entry = computedEntries[i];
    const place = entry.dnf ? null : i + 1;
    const isGuest = Boolean(entry.racer.isGuest) || !isValidUuid(String(entry.racer.userId));
    let isPersonalBest = false;

    if ((persistToDb || persistHooks) && !isGuest) {
      const userIdStr = String(entry.racer.userId);
      const raceIdForDb = raceDoc?.id || resolvedRaceId;

      const statsResult = await applyRaceFn({
        userId: userIdStr,
        isGuest: false,
        textId: race.textId,
        mode: race.mode || room.mode,
        raceId: raceIdForDb,
        netWpm: entry.netWpm,
        accuracy: entry.acc,
        flagged: entry.anticheat.flagged,
        dnf: entry.dnf,
        keyStats: entry.result.keyStats,
      });
      isPersonalBest = Boolean(statsResult?.isNewPersonalBest);

      const compressed = compressKeystrokes(entry.keys);
      const checksum = computeKeystrokeChecksum(compressed);
      const keystrokePayload = {
        race_id: raceIdForDb,
        user_id: userIdStr,
        keys: compressed,
        checksum,
        is_personal_best: isPersonalBest,
      };

      if (persistHooks?.upsertKeystroke) {
        await persistHooks.upsertKeystroke(keystrokePayload);
      } else {
        const supabase = getSupabase();
        await supabase
          .from('keystrokes')
          .upsert(keystrokePayload, { onConflict: 'race_id,user_id' });
      }

      if (entry.anticheat.flagged) {
        const flagPayload = {
          race_id: raceIdForDb,
          user_id: userIdStr,
          reasons: entry.anticheat.reasons,
          scores: { total: entry.anticheat.score },
          status: 'OPEN',
        };
        if (persistHooks?.createFlag) {
          await persistHooks.createFlag(flagPayload);
        } else {
          const supabase = getSupabase();
          await supabase.from('flags').insert(flagPayload);
        }
      }
    }

    results.push({
      userId: entry.racer.userId,
      name: entry.racer.name,
      isGuest,
      place,
      netWpm: entry.netWpm,
      grossWpm: entry.grossWpm,
      acc: entry.acc,
      timeMs: entry.timeMs,
      dnf: entry.dnf,
      flagged: entry.anticheat.flagged,
      reasons: entry.anticheat.reasons,
      verified: !entry.anticheat.flagged,
      isPersonalBest,
      series: entry.series,
    });
  }

  appCache.invalidatePrefix('lb:');
  return { raceDoc, results };
}
