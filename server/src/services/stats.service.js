import { getSupabase, isValidUuid } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { mapRace, mapUser } from '../utils/dbHelpers.js';

function roundOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

/**
 * Applies a finished race result for a single participant:
 * - Skips guests
 * - Updates users.stats (races, avgWpm, bestWpm, avgAcc)
 * - Upserts personalbests & texts.top_run when beaten (unless flagged or DNF)
 * - Upserts keystats
 */
export async function applyRace(entry) {
  if (!entry) {
    return { skipped: true, reason: 'EMPTY' };
  }

  if (Array.isArray(entry.participants)) {
    const results = [];
    for (const p of entry.participants) {
      results.push(
        await applyRace({
          ...p,
          raceId: entry.raceId || entry._id || entry.id,
          textId: entry.textId,
          mode: entry.mode,
        })
      );
    }
    return { batch: true, results };
  }

  const {
    userId,
    isGuest = false,
    textId,
    mode,
    raceId,
    netWpm = 0,
    accuracy,
    acc,
    flagged = false,
    dnf = false,
    keyStats = {},
  } = entry;

  if (isGuest || !userId || String(userId).startsWith('guest_') || !isValidUuid(String(userId))) {
    return { skipped: true, reason: 'GUEST' };
  }

  const supabase = getSupabase();
  const uid = String(userId);
  const accValue = typeof accuracy === 'number' ? accuracy : typeof acc === 'number' ? acc : 0;

  // Record per-key presses/errors
  const keyEntries = Object.entries(keyStats || {}).filter(
    ([k, v]) => k && v && (v.presses > 0 || v.errors > 0)
  );

  if (keyEntries.length > 0) {
    const { data: existingRows } = await supabase
      .from('keystats')
      .select('key, presses, errors')
      .eq('user_id', uid)
      .in(
        'key',
        keyEntries.map(([k]) => k)
      );

    const existingMap = new Map((existingRows || []).map((r) => [r.key, r]));
    const upserts = keyEntries.map(([key, counts]) => {
      const prev = existingMap.get(key) || { presses: 0, errors: 0 };
      return {
        user_id: uid,
        key,
        presses: (prev.presses || 0) + (counts.presses || 0),
        errors: (prev.errors || 0) + (counts.errors || 0),
      };
    });

    await supabase.from('keystats').upsert(upserts, { onConflict: 'user_id,key' });
  }

  if (dnf || flagged) {
    return {
      skipped: false,
      userId: uid,
      statsUpdated: false,
      isNewPersonalBest: false,
      isNewTextTopRun: false,
    };
  }

  const { data: userRow } = await supabase
    .from('users')
    .select('id, stats')
    .eq('id', uid)
    .maybeSingle();

  if (!userRow) {
    return { skipped: true, reason: 'USER_NOT_FOUND' };
  }

  const prev = userRow.stats || { races: 0, avgWpm: 0, bestWpm: 0, avgAcc: 0 };
  const races = (prev.races || 0) + 1;
  const avgWpm = roundOneDecimal(((prev.avgWpm || 0) * (prev.races || 0) + netWpm) / races);
  const avgAcc = roundOneDecimal(((prev.avgAcc || 0) * (prev.races || 0) + accValue) / races);
  const bestWpm = Math.max(prev.bestWpm || 0, netWpm);

  await supabase
    .from('users')
    .update({ stats: { races, avgWpm, bestWpm, avgAcc } })
    .eq('id', uid);

  let isNewPersonalBest = false;
  let isNewTextTopRun = false;

  if (textId && raceId && isValidUuid(String(textId)) && isValidUuid(String(raceId))) {
    const tid = String(textId);
    const rid = String(raceId);

    const { data: textRow } = await supabase
      .from('texts')
      .select('id, mode, times_raced, top_run')
      .eq('id', tid)
      .maybeSingle();

    const resolvedMode = mode || textRow?.mode || 'QUOTE';

    const { data: existingPb } = await supabase
      .from('personalbests')
      .select('id, net_wpm')
      .eq('user_id', uid)
      .eq('text_id', tid)
      .maybeSingle();

    if (!existingPb || netWpm > Number(existingPb.net_wpm || 0)) {
      await supabase.from('personalbests').upsert(
        {
          user_id: uid,
          text_id: tid,
          net_wpm: netWpm,
          acc: accValue,
          race_id: rid,
          mode: resolvedMode,
        },
        { onConflict: 'user_id,text_id' }
      );
      await supabase
        .from('keystrokes')
        .update({ is_personal_best: true })
        .eq('race_id', rid)
        .eq('user_id', uid);
      isNewPersonalBest = true;
    }

    if (textRow) {
      const nextUpdate = { times_raced: (textRow.times_raced || 0) + 1 };
      if (!textRow.top_run?.wpm || netWpm > textRow.top_run.wpm) {
        nextUpdate.top_run = { userId: uid, wpm: netWpm, raceId: rid };
        isNewTextTopRun = true;
      }
      await supabase.from('texts').update(nextUpdate).eq('id', tid);
    }
  }

  return {
    skipped: false,
    userId: uid,
    statsUpdated: true,
    isNewPersonalBest,
    isNewTextTopRun,
  };
}

/**
 * Returns KPIs, WPM/accuracy trend series, and recent races for a username.
 */
export async function getUserStatsProfile(username, { limit = 20 } = {}) {
  const supabase = getSupabase();
  const { data: userRow } = await supabase
    .from('users')
    .select('id, username, role, is_banned, stats, created_at')
    .eq('username', username)
    .maybeSingle();

  if (!userRow) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const user = mapUser(userRow);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 20));

  const { data: allRaces } = await supabase
    .from('races')
    .select('*')
    .order('start_at', { ascending: false })
    .limit(200);

  const userIdStr = user.id.toString();
  const userRaces = (allRaces || [])
    .filter((r) =>
      (r.participants || []).some((p) => p.userId && String(p.userId) === userIdStr)
    )
    .slice(0, safeLimit);

  const textIds = [...new Set(userRaces.map((r) => r.text_id).filter(Boolean))];
  const textMap = new Map();
  if (textIds.length > 0) {
    const { data: textRows } = await supabase
      .from('texts')
      .select('id, mode, source')
      .in('id', textIds);
    for (const t of textRows || []) {
      textMap.set(t.id, t);
    }
  }

  const recentRaces = userRaces.map((race) => {
    const textMeta = textMap.get(race.text_id);
    const me = (race.participants || []).find(
      (p) => p.userId && String(p.userId) === userIdStr
    );
    return {
      raceId: race.id.toString(),
      textId: race.text_id ? race.text_id.toString() : '',
      mode: race.mode || textMeta?.mode || 'QUOTE',
      source: textMeta?.source || 'Community',
      startAt: race.start_at,
      endedAt: race.ended_at,
      place: me?.place ?? null,
      netWpm: me?.netWpm ?? 0,
      grossWpm: me?.grossWpm ?? 0,
      acc: me?.acc ?? 0,
      timeMs: me?.timeMs ?? 0,
      dnf: Boolean(me?.dnf),
      flagged: Boolean(me?.flagged),
    };
  });

  const trendSeries = [...recentRaces]
    .reverse()
    .filter((r) => !r.dnf && !r.flagged)
    .map((r) => ({
      raceId: r.raceId,
      date: r.startAt,
      netWpm: r.netWpm,
      acc: r.acc,
      mode: r.mode,
    }));

  return {
    user: {
      id: userIdStr,
      username: user.username,
      role: user.role,
      isBanned: Boolean(user.isBanned),
      createdAt: user.createdAt,
    },
    kpis: user.stats || { races: 0, avgWpm: 0, bestWpm: 0, avgAcc: 0 },
    trendSeries,
    recentRaces,
  };
}

/**
 * Returns per-key press counts, error counts, and error rate (%) sorted weakest-first.
 */
export async function getUserWeakKeys(userId) {
  const supabase = getSupabase();
  const { data: rows } = await supabase
    .from('keystats')
    .select('key, presses, errors')
    .eq('user_id', String(userId));

  return (rows || [])
    .map((row) => ({
      key: row.key,
      presses: row.presses || 0,
      errors: row.errors || 0,
      errorRate:
        row.presses > 0 ? Math.round(((row.errors || 0) / row.presses) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.errorRate - a.errorRate || b.errors - a.errors);
}

export async function getRaceById(raceId) {
  if (!isValidUuid(String(raceId))) {
    throw new ApiError(404, 'RACE_NOT_FOUND', 'Race not found');
  }
  const supabase = getSupabase();
  const { data: row } = await supabase
    .from('races')
    .select('*')
    .eq('id', String(raceId))
    .maybeSingle();

  if (!row) {
    throw new ApiError(404, 'RACE_NOT_FOUND', 'Race not found');
  }

  return mapRace(row);
}
