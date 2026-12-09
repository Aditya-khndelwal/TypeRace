import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { setRealtimeMetricsProvider } from '../src/config/metrics.js';
import { User } from '../src/models/User.model.js';
import { Text } from '../src/models/Text.model.js';
import { Race } from '../src/models/Race.model.js';
import { Flag } from '../src/models/Flag.model.js';
import { verifyToken } from '../src/middlewares/auth.middleware.js';

describe('Admin metrics and user ban/unban (Stage 9.5)', () => {
  let server;
  let baseUrl;
  let adminToken;
  let racerToken;
  let targetUser;

  beforeAll(async () => {
    adminToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439012', name: 'admin', role: 'ADMIN', isGuest: false },
      env.jwtSecret
    );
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
    setRealtimeMetricsProvider(null);
    vi.restoreAllMocks();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    setRealtimeMetricsProvider(null);
    const passwordHash = await bcrypt.hash('Racer@123', 4);
    targetUser = {
      _id: { toString: () => '507f1f77bcf86cd799439011' },
      username: 'racer',
      email: 'racer@demo.com',
      passwordHash,
      role: 'RACER',
      isBanned: false,
      stats: { races: 3, avgWpm: 65, bestWpm: 72, avgAcc: 95 },
    };

    vi.spyOn(User, 'findById').mockImplementation((id) => ({
      select: () => ({
        lean: async () => {
          if (id === '507f1f77bcf86cd799439012') {
            return { _id: id, username: 'admin', role: 'ADMIN', isBanned: false };
          }
          if (id === '507f1f77bcf86cd799439011') {
            return targetUser;
          }
          return null;
        },
      }),
    }));

    vi.spyOn(User, 'findOne').mockImplementation((query) => {
      if (query?.email === 'racer@demo.com') {
        return Promise.resolve(targetUser);
      }
      return Promise.resolve(null);
    });
  });

  it('GET /admin/metrics returns live room/socket metrics and rejects non-admin with 403', async () => {
    setRealtimeMetricsProvider(() => ({
      liveRooms: 3,
      activeSockets: 14,
      avgLatencyMs: 22,
      rooms: [{ code: 'PUB001', racers: 4 }],
    }));

    vi.spyOn(User, 'countDocuments').mockResolvedValue(10);
    vi.spyOn(Text, 'countDocuments').mockResolvedValue(60);
    vi.spyOn(Race, 'countDocuments').mockResolvedValue(150);
    vi.spyOn(Flag, 'countDocuments').mockResolvedValue(2);

    const forbiddenRes = await fetch(`${baseUrl}/api/v1/admin/metrics`, {
      headers: { Authorization: `Bearer ${racerToken}` },
    });
    expect(forbiddenRes.status).toBe(403);

    const okRes = await fetch(`${baseUrl}/api/v1/admin/metrics`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const body = await okRes.json();
    expect(okRes.status).toBe(200);
    expect(body.data.liveRooms).toBe(3);
    expect(body.data.activeSockets).toBe(14);
    expect(body.data.totals).toEqual({ users: 10, texts: 60, races: 150, openFlags: 2 });
  });

  it('PATCH /admin/users/:id bans user and blocks login and socket verifyToken', async () => {
    vi.spyOn(User, 'findByIdAndUpdate').mockImplementation((id, update) => ({
      select: () => ({
        lean: async () => {
          if (id !== '507f1f77bcf86cd799439011') return null;
          targetUser.isBanned = update.$set.isBanned;
          return {
            _id: targetUser._id,
            username: targetUser.username,
            email: targetUser.email,
            role: targetUser.role,
            isBanned: targetUser.isBanned,
          };
        },
      }),
    }));

    const banRes = await fetch(`${baseUrl}/api/v1/admin/users/507f1f77bcf86cd799439011`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isBanned: true }),
    });
    const banBody = await banRes.json();
    expect(banRes.status).toBe(200);
    expect(banBody.data.isBanned).toBe(true);

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'racer@demo.com', password: 'Racer@123' }),
    });
    expect(loginRes.status).toBe(403);

    await expect(verifyToken(racerToken)).rejects.toThrow('banned');
  });
});
