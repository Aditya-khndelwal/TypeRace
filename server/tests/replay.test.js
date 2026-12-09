import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Keystroke } from '../src/models/Keystroke.model.js';
import { Race } from '../src/models/Race.model.js';
import { User } from '../src/models/User.model.js';
import replayRoutes from '../src/routes/replay.routes.js';

describe('GET /api/v1/races/:id/replay/:userId (Stage 8.4)', () => {
  let server;
  let baseUrl;

  beforeEach(async () => {
    const app = createApp({
      testRoutes: (expressApp) => {
        expressApp.use('/api/v1/races', replayRoutes);
      },
    });
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      server = null;
    }
  });

  it('returns decompressed keystrokes for a racer', async () => {
    const userId = '507f1f77bcf86cd799439011';
    const raceId = '507f1f77bcf86cd799439033';
    const token = jwt.sign({ sub: userId, role: 'RACER', isGuest: false }, env.jwtSecret, {
      expiresIn: '1h',
    });

    vi.spyOn(User, 'findById').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: userId,
          username: 'neha',
          role: 'RACER',
          isBanned: false,
        }),
      }),
    });

    vi.spyOn(Keystroke, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        raceId,
        userId,
        keys: [
          [104, 150],
          [105, 300],
        ],
        checksum: 'abc123',
      }),
    });

    vi.spyOn(Race, 'findById').mockReturnValue({
      populate: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: raceId,
          mode: 'QUOTE',
          textId: { body: 'hi', mode: 'QUOTE' },
        }),
      }),
    });

    const res = await fetch(`${baseUrl}/api/v1/races/${raceId}/replay/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.keys).toEqual([
      { k: 'h', t: 150 },
      { k: 'i', t: 300 },
    ]);
    expect(json.data.text).toBe('hi');
  });

  it('returns 404 when replay does not exist', async () => {
    const userId = '507f1f77bcf86cd799439011';
    const raceId = '507f1f77bcf86cd799439033';
    const token = jwt.sign({ sub: userId, role: 'RACER', isGuest: false }, env.jwtSecret, {
      expiresIn: '1h',
    });

    vi.spyOn(User, 'findById').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: userId,
          username: 'neha',
          role: 'RACER',
          isBanned: false,
        }),
      }),
    });

    vi.spyOn(Keystroke, 'findOne').mockReturnValue({
      lean: vi.fn().mockResolvedValue(null),
    });

    vi.spyOn(Race, 'findById').mockReturnValue({
      populate: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue(null),
      }),
    });

    const res = await fetch(`${baseUrl}/api/v1/races/${raceId}/replay/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(404);
  });
});
