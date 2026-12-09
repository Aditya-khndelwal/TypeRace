import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { Text } from '../src/models/Text.model.js';
import { User } from '../src/models/User.model.js';
import practiceRoutes from '../src/routes/practice.routes.js';

describe('POST /api/v1/practice/result (Stage 3.5)', () => {
  let server;
  let baseUrl;

  beforeEach(async () => {
    const app = createApp({
      testRoutes: (expressApp) => {
        expressApp.use('/api/v1/practice', practiceRoutes);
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

  function makeToken(payload) {
    return jwt.sign(payload, env.jwtSecret, { expiresIn: '1h' });
  }

  it('computes and returns server-verified netWpm for a valid racer request', async () => {
    const racerId = '507f1f77bcf86cd799439011';
    const textId = '507f1f77bcf86cd799439022';
    const token = makeToken({ sub: racerId, role: 'RACER', isGuest: false });

    vi.spyOn(User, 'findById').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: racerId,
          username: 'neha',
          role: 'RACER',
          isBanned: false,
        }),
      }),
    });

    vi.spyOn(Text, 'findById').mockReturnValue({
      lean: vi.fn().mockResolvedValue({
        _id: textId,
        body: 'hello',
        status: 'ACTIVE',
      }),
    });

    const keys = [
      { k: 'h', t: 200 },
      { k: 'e', t: 400 },
      { k: 'l', t: 600 },
      { k: 'l', t: 800 },
      { k: 'o', t: 1000 },
    ];

    const res = await fetch(`${baseUrl}/api/v1/practice/result`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ textId, keys }),
    });

    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.netWpm).toBe(60);
    expect(json.data.accuracy).toBe(100);
    expect(json.data.verified).toBe(true);
  });

  it('returns 400 VALIDATION_ERROR on invalid body', async () => {
    const racerId = '507f1f77bcf86cd799439011';
    const token = makeToken({ sub: racerId, role: 'RACER', isGuest: false });

    vi.spyOn(User, 'findById').mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue({
          _id: racerId,
          username: 'neha',
          role: 'RACER',
          isBanned: false,
        }),
      }),
    });

    const res = await fetch(`${baseUrl}/api/v1/practice/result`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ textId: '', keys: [] }),
    });

    const json = await res.json();
    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 403 FORBIDDEN for guest users', async () => {
    const guestToken = makeToken({
      sub: 'guest_123',
      username: 'Guest_123',
      role: 'RACER',
      isGuest: true,
    });

    const res = await fetch(`${baseUrl}/api/v1/practice/result`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${guestToken}`,
      },
      body: JSON.stringify({
        textId: '507f1f77bcf86cd799439022',
        keys: [{ k: 'a', t: 100 }],
      }),
    });

    const json = await res.json();
    expect(res.status).toBe(403);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('FORBIDDEN');
  });
});
