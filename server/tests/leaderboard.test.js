import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Race } from '../src/models/Race.model.js';
import { User } from '../src/models/User.model.js';
import { PersonalBest } from '../src/models/PersonalBest.model.js';
import {
  ALLTIME_MIN_RACES,
  buildLeaderboardPipeline,
  runDailyMaintenance,
} from '../src/services/leaderboard.service.js';

describe('Leaderboard service and GET /leaderboard (Stage 9.4)', () => {
  let server;
  let baseUrl;
  let racerToken;

  beforeAll(async () => {
    racerToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439022', name: 'neha', role: 'RACER', isGuest: false },
      env.jwtSecret
    );
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('pipeline excludes flagged/dnf/guests and enforces min 10 races for alltime', () => {
    const dailyPipe = buildLeaderboardPipeline({ period: 'daily', mode: 'QUOTE' });
    const participantMatch = dailyPipe.find((s) => s.$match && s.$match['participants.flagged']);
    expect(participantMatch.$match).toEqual({
      'participants.userId': { $ne: null },
      'participants.flagged': { $ne: true },
      'participants.dnf': { $ne: true },
    });

    const alltimePipe = buildLeaderboardPipeline({ period: 'alltime', mode: 'QUOTE' });
    const minRacesStage = alltimePipe.find((s) => s.$match && s.$match['user.stats.races']);
    expect(minRacesStage.$match['user.stats.races']).toEqual({ $gte: ALLTIME_MIN_RACES });
  });

  it('GET /leaderboard returns ranked list without flagged users and pins viewer myRank', async () => {
    vi.spyOn(User, 'findById').mockImplementation(() => ({
      select: () => ({
        lean: async () => ({
          _id: '507f1f77bcf86cd799439022',
          username: 'neha',
          role: 'RACER',
          isBanned: false,
        }),
      }),
    }));

    vi.spyOn(Race, 'aggregate').mockResolvedValue([
      {
        userId: '507f1f77bcf86cd799439011',
        username: 'top_racer',
        totalRaces: 14,
        netWpm: 92,
        acc: 98.1,
        raceId: 'r1',
        mode: 'QUOTE',
      },
      {
        userId: '507f1f77bcf86cd799439022',
        username: 'neha',
        totalRaces: 12,
        netWpm: 68,
        acc: 96.2,
        raceId: 'r2',
        mode: 'QUOTE',
      },
    ]);

    const res = await fetch(`${baseUrl}/api/v1/leaderboard?period=daily&mode=QUOTE`, {
      headers: { Authorization: `Bearer ${racerToken}` },
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.items).toHaveLength(2);
    expect(body.data.items[0].rank).toBe(1);
    expect(body.data.myRank).toMatchObject({ rank: 2, username: 'neha', netWpm: 68 });
  });

  it('has { mode, netWpm: -1 } index on PersonalBest and runs daily maintenance', async () => {
    const indexes = PersonalBest.schema.indexes();
    const hasLeaderboardIdx = indexes.some(
      ([fields]) => fields.mode === 1 && fields.netWpm === -1
    );
    expect(hasLeaderboardIdx).toBe(true);

    vi.spyOn(PersonalBest, 'ensureIndexes').mockResolvedValue();
    const res = await runDailyMaintenance();
    expect(res.ranAt).toBeInstanceOf(Date);
  });
});
