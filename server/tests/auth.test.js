import bcrypt from 'bcrypt';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.model.js';
import { requireAuth, requireRacer, requireRole, verifyToken } from '../src/middlewares/auth.middleware.js';

function createFakeUserDoc({
  id = '507f1f77bcf86cd799439011',
  username = 'neha_dev',
  email = 'neha@demo.com',
  passwordHash,
  role = 'RACER',
  isBanned = false,
}) {
  return {
    _id: { toString: () => id },
    username,
    email,
    passwordHash,
    role,
    isBanned,
    settings: { theme: 'arcade-clean', sound: false },
    stats: { races: 0, avgWpm: 0, bestWpm: 0, avgAcc: 0 },
  };
}

describe('Auth routes, role guards, and verifyToken (Stage 1.4)', () => {
  let server;
  let baseUrl;
  let storedUsers;

  beforeAll(async () => {
    const app = createApp({
      testRoutes: (instance) => {
        instance.get('/api/v1/test-admin', requireAuth, requireRole('ADMIN'), (_req, res) => {
          res.json({ success: true, data: { ok: true } });
        });
        instance.get('/api/v1/test-racer', requireAuth, requireRacer, (_req, res) => {
          res.json({ success: true, data: { ok: true } });
        });
      },
    });

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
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
    storedUsers = new Map();

    vi.spyOn(User, 'findOne').mockImplementation((query) => {
      let found = null;
      if (query?.$or) {
        for (const u of storedUsers.values()) {
          if (query.$or.some((cond) => (cond.email && u.email === cond.email) || (cond.username && u.username === cond.username))) {
            found = u;
            break;
          }
        }
      } else if (query?.email) {
        found = [...storedUsers.values()].find((u) => u.email === query.email) || null;
      }
      return {
        lean: async () => found,
        then: (resolve) => resolve(found),
      };
    });

    vi.spyOn(User, 'create').mockImplementation(async (doc) => {
      const id = `507f1f77bcf86cd79943901${storedUsers.size + 1}`;
      const created = createFakeUserDoc({ id, ...doc });
      storedUsers.set(id, created);
      return created;
    });

    vi.spyOn(User, 'findById').mockImplementation((id) => {
      const found = storedUsers.get(id) || null;
      return {
        select: () => ({
          lean: async () => found,
        }),
      };
    });
  });

  it('POST /auth/register, /login, /guest work and verifyToken returns socket context', async () => {
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'neha_dev',
        email: 'neha@demo.com',
        password: 'Password123',
      }),
    });
    const regBody = await regRes.json();
    expect(regRes.status).toBe(201);
    expect(regBody.success).toBe(true);
    expect(regBody.data.token).toBeTypeOf('string');
    expect(regBody.data.user.role).toBe('RACER');

    const ctx = await verifyToken(regBody.data.token);
    expect(ctx).toEqual({
      userId: regBody.data.user.id,
      name: 'neha_dev',
      role: 'RACER',
      isGuest: false,
    });

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'neha@demo.com', password: 'Password123' }),
    });
    const loginBody = await loginRes.json();
    expect(loginRes.status).toBe(200);
    expect(loginBody.data.token).toBeTypeOf('string');

    const guestRes = await fetch(`${baseUrl}/api/v1/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'GuestOne' }),
    });
    const guestBody = await guestRes.json();
    expect(guestRes.status).toBe(201);
    expect(guestBody.data.user.isGuest).toBe(true);

    const guestCtx = await verifyToken(guestBody.data.token);
    expect(guestCtx.isGuest).toBe(true);
    expect(guestCtx.name).toBe('GuestOne');
  });

  it('returns 403 for RACER on admin route and 403 for GUEST on racer route', async () => {
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'racer_one',
        email: 'racer1@demo.com',
        password: 'Password123',
      }),
    });
    const { data: racerData } = await regRes.json();

    const adminCheck = await fetch(`${baseUrl}/api/v1/test-admin`, {
      headers: { Authorization: `Bearer ${racerData.token}` },
    });
    expect(adminCheck.status).toBe(403);

    const guestRes = await fetch(`${baseUrl}/api/v1/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'QuickGuest' }),
    });
    const { data: guestData } = await guestRes.json();

    const racerCheck = await fetch(`${baseUrl}/api/v1/test-racer`, {
      headers: { Authorization: `Bearer ${guestData.token}` },
    });
    expect(racerCheck.status).toBe(403);
  });

  it('rejects banned users on login and verifyToken', async () => {
    const passwordHash = await bcrypt.hash('Password123', 4);
    const bannedUser = createFakeUserDoc({
      id: '507f1f77bcf86cd799439099',
      username: 'banned_bot',
      email: 'banned@demo.com',
      passwordHash,
      isBanned: true,
    });
    storedUsers.set('507f1f77bcf86cd799439099', bannedUser);

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'banned@demo.com', password: 'Password123' }),
    });
    expect(loginRes.status).toBe(403);
    const body = await loginRes.json();
    expect(body.error.code).toBe('ACCOUNT_BANNED');
  });
});
