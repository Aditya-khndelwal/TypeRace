import mongoose from 'mongoose';
import { Race } from '../models/Race.model.js';
import { Keystroke } from '../models/Keystroke.model.js';
import { Flag } from '../models/Flag.model.js';
import { computeResult } from './scoring.service.js';
import {
  analyse,
  compressKeystrokes,
  computeKeystrokeChecksum,
} from './anticheat.service.js';
import { applyRace } from './stats.service.js';
import { DEFAULT_FLUSH_TIMEOUT_MS } from './batch.service.js';

function isValidObjectId(id) {
  return Boolean(id) && mongoose.Types.ObjectId.isValid(String(id));
}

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
 * - Persists `Race`, `Keystroke`, `Flag`, and updates `stats.service.applyRace`
 *
 * @param {object} room
 * @param {object} race
 * @param {object} [deps]
 */
export async function finalizeRace(room, race, deps = {}) {
  const {
    computeResultFn = computeResult,
    analyseFn = analyse,
    applyRaceFn = applyRace,
    RaceModel = Race,
    KeystrokeModel = Keystroke,
    FlagModel = Flag,
    flushTimeoutMs = DEFAULT_FLUSH_TIMEOUT_MS,
    persistToDb = mongoose.connection.readyState === 1,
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
    const isGuest = Boolean(entry.racer.isGuest) || !isValidObjectId(entry.racer.userId);
    return {
      userId: isGuest ? null : new mongoose.Types.ObjectId(String(entry.racer.userId)),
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
  const resolvedRaceId = isValidObjectId(race.raceId)
    ? new mongoose.Types.ObjectId(String(race.raceId))
    : new mongoose.Types.ObjectId();

  if (persistToDb && isValidObjectId(race.textId)) {
    raceDoc = await RaceModel.create({
      _id: resolvedRaceId,
      roomId: room.code,
      textId: new mongoose.Types.ObjectId(String(race.textId)),
      mode: race.mode || room.mode || 'QUOTE',
      startAt: new Date(race.startAt),
      endedAt: new Date(),
      participants: participantDocs,
    });
  }

  const results = [];
  for (let i = 0; i < computedEntries.length; i += 1) {
    const entry = computedEntries[i];
    const place = entry.dnf ? null : i + 1;
    const isGuest = Boolean(entry.racer.isGuest) || !isValidObjectId(entry.racer.userId);
    let isPersonalBest = false;

    if (persistToDb && !isGuest) {
      const userIdStr = String(entry.racer.userId);
      const statsResult = await applyRaceFn({
        userId: userIdStr,
        isGuest: false,
        textId: race.textId,
        mode: race.mode || room.mode,
        raceId: raceDoc?._id || resolvedRaceId,
        netWpm: entry.netWpm,
        accuracy: entry.acc,
        flagged: entry.anticheat.flagged,
        dnf: entry.dnf,
        keyStats: entry.result.keyStats,
      });
      isPersonalBest = Boolean(statsResult?.isNewPersonalBest);

      const compressed = compressKeystrokes(entry.keys);
      const checksum = computeKeystrokeChecksum(compressed);
      await KeystrokeModel.findOneAndUpdate(
        {
          raceId: raceDoc?._id || resolvedRaceId,
          userId: new mongoose.Types.ObjectId(userIdStr),
        },
        {
          $set: {
            keys: compressed,
            checksum,
            isPersonalBest,
          },
        },
        { upsert: true, new: true }
      );

      if (entry.anticheat.flagged) {
        await FlagModel.create({
          raceId: raceDoc?._id || resolvedRaceId,
          userId: new mongoose.Types.ObjectId(userIdStr),
          reasons: entry.anticheat.reasons,
          scores: { total: entry.anticheat.score },
          status: 'OPEN',
        });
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

  return { raceDoc, results };
}
