import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.model.js';
import { Race } from '../src/models/Race.model.js';
import { KeyStat } from '../src/models/KeyStat.model.js';

describe('User profile stats, weak-keys, and race lookup (Stage 9.3)', () => {
  let server;
  let baseUrl;
  let racerToken;

  beforeAll(async () => {
    racerToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', name: 'racer', role: 'RACER', isGuest: false },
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

  it('GET /users/:username/stats returns KPIs, trendSeries, and recentRaces', async () => {
    const userDoc = {
      _id: { toString: () => '507f1f77bcf86cd799439011' },
      username: 'racer',
      role: 'RACER',
      isBanned: false,
      stats: { races: 2, avgWpm: 72.5, bestWpm: 80, avgAcc: 96.4 },
      createdAt: new Date('2026-12-01T00:00:00Z'),
    };

    vi.spyOn(User, 'findOne').mockImplementation(() => ({
      select: () => ({
        lean: async () => userDoc,
      }),
    }));

    const raceDocs = [
      {
        _id: { toString: () => 'race2' },
        mode: 'QUOTE',
        textId: { _id: 'text2', mode: 'QUOTE', source: 'Original' },
        startAt: new Date('2026-12-09T10:00:00Z'),
        endedAt: new Date('2026-12-09T10:01:00Z'),
        participants: [
          {
            userId: { toString: () => '507f1f77bcf86cd799439011' },
            place: 1,
            netWpm: 80,
            grossWpm: 82,
            acc: 97.5,
            timeMs: 32000,
            dnf: false,
            flagged: false,
          },
        ],
      },
      {
        _id: { toString: () => 'race1' },
        mode: 'CODE',
        textId: { _id: 'text1', mode: 'CODE', source: 'Snippets' },
        startAt: new Date('2026-12-08T10:00:00Z'),
        endedAt: new Date('2026-12-08T10:01:00Z'),
        participants: [
          {
            userId: { toString: () => '507f1f77bcf86cd799439011' },
            place: 2,
            netWpm: 65,
            grossWpm: 67,
            acc: 95.3,
            timeMs: 41000,
            dnf: false,
            flagged: false,
          },
        ],
      },
    ];

    vi.spyOn(Race, 'find').mockImplementation(() => {
      const chain = {
        sort: () => chain,
        limit: () => chain,
        populate: () => chain,
        lean: async () => raceDocs,
      };
      return chain;
    });

    const res = await fetch(`${baseUrl}/api/v1/users/racer/stats`);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.kpis.bestWpm).toBe(80);
    expect(body.data.recentRaces).toHaveLength(2);
    expect(body.data.trendSeries.map((p) => p.netWpm)).toEqual([65, 80]);
  });

  it('GET /users/me/weak-keys returns keys sorted by errorRate descending', async () => {
    vi.spyOn(User, 'findById').mockImplementation(() => ({
      select: () => ({
        lean: async () => ({
          _id: '507f1f77bcf86cd799439011',
          username: 'racer',
          role: 'RACER',
          isBanned: false,
        }),
      }),
    }));

    vi.spyOn(KeyStat, 'find').mockImplementation(() => ({
      lean: async () => [
        { key: 'e', presses: 100, errors: 2 },
        { key: 'q', presses: 20, errors: 5 },
      ],
    }));

    const res = await fetch(`${baseUrl}/api/v1/users/me/weak-keys`, {
      headers: { Authorization: `Bearer ${racerToken}` },
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.keys[0]).toEqual({ key: 'q', presses: 20, errors: 5, errorRate: 25 });
    expect(body.data.keys[1]).toEqual({ key: 'e', presses: 100, errors: 2, errorRate: 2 });
  });

  it('GET /races/:id returns race metadata and participant table', async () => {
    vi.spyOn(Race, 'findById').mockImplementation(() => {
      const chain = {
        populate: () => chain,
        lean: async () => ({
          _id: { toString: () => '507f1f77bcf86cd799439333' },
          roomId: 'ROOM01',
          mode: 'QUOTE',
          textId: { _id: 't1', body: 'Hello world', mode: 'QUOTE', source: 'Original' },
          startAt: new Date('2026-12-09T10:00:00Z'),
          endedAt: new Date('2026-12-09T10:01:00Z'),
          participants: [
            {
              userId: { _id: { toString: () => 'u1' }, username: 'neha' },
              place: 1,
              netWpm: 68,
              grossWpm: 68,
              acc: 96.2,
              timeMs: 40600,
              dnf: false,
              flagged: false,
              reasons: [],
            },
          ],
        }),
      };
      return chain;
    });

    const res = await fetch(`${baseUrl}/api/v1/races/507f1f77bcf86cd799439333`);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.data.id).toBe('507f1f77bcf86cd799439333');
    expect(body.data.participants[0].username).toBe('neha');
    expect(body.data.participants[0].netWpm).toBe(68);
  });
});
