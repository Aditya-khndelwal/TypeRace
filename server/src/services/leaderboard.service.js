import cron from 'node-cron';
import { getSupabase } from '../config/db.js';
import { appCache } from './cache.service.js';
import { TEXT_MODES } from './text.service.js';

export const LEADERBOARD_PERIODS = ['daily', 'weekly', 'alltime'];
export const ALLTIME_MIN_RACES = 10;

let dailyCronTask = null;
let lastMaintenanceAt = null;

export function getPeriodStartDate(period, now = new Date()) {
  if (period === 'daily') {
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    return start;
  }
  if (period === 'weekly') {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }
  return null;
}

/**
 * Pure ranking helper over race & user rows (excludes flagged, dnf, guests, banned, and alltime < 10 races).
 */
export function computeLeaderboardRows({ races = [], users = [], period = 'daily', mode = null, now = new Date() }) {
  const since = getPeriodStartDate(period, now);
  const sinceMs = since ? since.getTime() : null;
  const userMap = new Map(users.map((u) => [String(u.id || u._id), u]));
  const bestByUser = new Map();

  for (const race of races) {
    if (mode && TEXT_MODES.includes(mode) && race.mode !== mode) continue;
    const startMs = new Date(race.start_at || race.startAt).getTime();
    if (sinceMs !== null && startMs < sinceMs) continue;

    for (const p of race.participants || []) {
      if (!p.userId || p.flagged || p.dnf) continue;
      const uid = String(p.userId);
      const user = userMap.get(uid);
      if (!user || user.is_banned || user.isBanned) continue;

      const totalRaces = user.stats?.races || 0;
      if (period === 'alltime' && totalRaces < ALLTIME_MIN_RACES) continue;

      const prev = bestByUser.get(uid);
      const netWpm = Number(p.netWpm) || 0;
      const acc = Number(p.acc) || 0;
      const timeMs = Number(p.timeMs) || Infinity;

      const isBetter =
        !prev ||
        netWpm > prev.netWpm ||
        (netWpm === prev.netWpm && acc > prev.acc) ||
        (netWpm === prev.netWpm && acc === prev.acc && timeMs < prev.timeMs);

      if (isBetter) {
        bestByUser.set(uid, {
          userId: uid,
          username: user.username,
          totalRaces,
          races: totalRaces,
          netWpm,
          acc,
          timeMs,
          raceId: String(race.id || race._id),
          mode: race.mode,
          achievedAt: race.start_at || race.startAt,
          racesInPeriod: (prev?.racesInPeriod || 0) + 1,
        });
      } else if (prev) {
        prev.racesInPeriod += 1;
      }
    }
  }

  return Array.from(bestByUser.values()).sort(
    (a, b) => b.netWpm - a.netWpm || b.acc - a.acc || a.timeMs - b.timeMs
  );
}

export async function getLeaderboard({
  period = 'daily',
  mode,
  page = 1,
  limit = 20,
  search = '',
  viewerUserId = null,
} = {}) {
  const safePeriod = LEADERBOARD_PERIODS.includes(period) ? period : 'daily';
  const safeMode = mode && TEXT_MODES.includes(mode) ? mode : null;
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const searchLower = typeof search === 'string' ? search.trim().toLowerCase() : '';
  const cacheKey = `lb:${safePeriod}:${safeMode || 'ALL'}:${safePage}:${safeLimit}:${searchLower}:${viewerUserId || 'anon'}`;
  const cached = appCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const supabase = getSupabase();
  const since = getPeriodStartDate(safePeriod);

  let raceQuery = supabase.from('races').select('*');
  if (safeMode) raceQuery = raceQuery.eq('mode', safeMode);
  if (since) raceQuery = raceQuery.gte('start_at', since.toISOString());

  const [{ data: races }, { data: users }] = await Promise.all([
    raceQuery,
    supabase.from('users').select('id, username, is_banned, stats'),
  ]);

  const rawRows = computeLeaderboardRows({
    races: races || [],
    users: users || [],
    period: safePeriod,
    mode: safeMode,
  });

  const ranked = rawRows.map((row, idx) => ({
    rank: idx + 1,
    ...row,
  }));

  const myRank =
    viewerUserId && !String(viewerUserId).startsWith('guest_')
      ? ranked.find((r) => String(r.userId) === String(viewerUserId)) || null
      : null;

  const filtered = searchLower
    ? ranked.filter((r) => String(r.username || '').toLowerCase().includes(searchLower))
    : ranked;

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const start = (safePage - 1) * safeLimit;
  const items = filtered.slice(start, start + safeLimit);

  const payload = {
    items,
    page: safePage,
    limit: safeLimit,
    total,
    totalPages,
    period: safePeriod,
    mode: safeMode || 'ALL',
    myRank,
  };
  appCache.set(cacheKey, payload, 15000);
  return payload;
}

export async function runDailyMaintenance() {
  lastMaintenanceAt = new Date();
  return { ranAt: lastMaintenanceAt };
}

export function startLeaderboardCron() {
  if (dailyCronTask) {
    return dailyCronTask;
  }
  dailyCronTask = cron.schedule('0 0 * * *', () => {
    runDailyMaintenance().catch((err) => {
      console.error('Daily leaderboard maintenance failed:', err);
    });
  });
  return dailyCronTask;
}

export function stopLeaderboardCron() {
  if (dailyCronTask) {
    dailyCronTask.stop();
    dailyCronTask = null;
  }
}

export function getLastMaintenanceAt() {
  return lastMaintenanceAt;
}
