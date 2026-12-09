import cron from 'node-cron';
import { Race } from '../models/Race.model.js';
import { PersonalBest } from '../models/PersonalBest.model.js';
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

export function buildLeaderboardPipeline({ period = 'daily', mode, now = new Date() }) {
  const since = getPeriodStartDate(period, now);
  const raceMatch = {};
  if (mode && TEXT_MODES.includes(mode)) {
    raceMatch.mode = mode;
  }
  if (since) {
    raceMatch.startAt = { $gte: since };
  }

  const postUserMatch = {
    'user.isBanned': { $ne: true },
  };
  if (period === 'alltime') {
    postUserMatch['user.stats.races'] = { $gte: ALLTIME_MIN_RACES };
  }

  return [
    { $match: raceMatch },
    { $unwind: '$participants' },
    {
      $match: {
        'participants.userId': { $ne: null },
        'participants.flagged': { $ne: true },
        'participants.dnf': { $ne: true },
      },
    },
    {
      $sort: {
        'participants.netWpm': -1,
        'participants.acc': -1,
        'participants.timeMs': 1,
      },
    },
    {
      $group: {
        _id: '$participants.userId',
        netWpm: { $max: '$participants.netWpm' },
        acc: { $first: '$participants.acc' },
        raceId: { $first: '$_id' },
        mode: { $first: '$mode' },
        achievedAt: { $first: '$startAt' },
        racesInPeriod: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'user',
      },
    },
    { $unwind: '$user' },
    { $match: postUserMatch },
    {
      $sort: {
        netWpm: -1,
        acc: -1,
      },
    },
    {
      $project: {
        _id: 0,
        userId: { $toString: '$_id' },
        username: '$user.username',
        totalRaces: '$user.stats.races',
        netWpm: 1,
        acc: 1,
        raceId: { $toString: '$raceId' },
        mode: 1,
        achievedAt: 1,
        racesInPeriod: 1,
      },
    },
  ];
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

  const pipeline = buildLeaderboardPipeline({ period: safePeriod, mode: safeMode });
  const rawRows = await Race.aggregate(pipeline);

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

  return {
    items,
    page: safePage,
    limit: safeLimit,
    total,
    totalPages,
    period: safePeriod,
    mode: safeMode || 'ALL',
    myRank,
  };
}

export async function runDailyMaintenance() {
  lastMaintenanceAt = new Date();
  await PersonalBest.ensureIndexes().catch(() => {});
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
