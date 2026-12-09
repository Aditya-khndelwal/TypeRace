import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { requireAuth, requireRacer, requireRole } from '../src/middlewares/auth.middleware.js';
import { verifyToken } from '../src/services/auth.service.js';
import { getSupabase, resetTestDB } from '../src/config/db.js';

describe('Auth routes, role guards, and verifyToken (Stage 1.4)', () => {
  let server;
  let baseUrl;

  beforeAll(async () => {
    const app = createApp({
      testRoutes: (instance) => {
        instance.get('/api/v1/test-admin', requireAuth, requireRole('ADMIN'), (_req, res) => {
          res.json({ success: true, data: { ok: true } });
        });
        instance.get('/api/v1/test-racer', requireAuth, requireRacer, (req, res) => {
          res.json({ success: true, data: { userId: req.user.userId } });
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

  beforeEach(async () => {
    await resetTestDB();
  });

  afterAll(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('POST /auth/register, /login, /guest work and verifyToken returns socket context', async () => {
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'neha_dev',
        email: 'neha@example.com',
        password: 'Password123!',
      }),
    });
    expect(regRes.status).toBe(201);
    const regBody = await regRes.json();
    expect(regBody.success).toBe(true);
    expect(regBody.data.token).toBeTruthy();
    expect(regBody.data.user.username).toBe('neha_dev');

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'neha@example.com',
        password: 'Password123!',
      }),
    });
    expect(loginRes.status).toBe(200);
    const loginBody = await loginRes.json();
    expect(loginBody.data.token).toBeTruthy();

    const verified = await verifyToken(loginBody.data.token);
    expect(verified.name).toBe('neha_dev');
    expect(verified.role).toBe('RACER');
    expect(verified.isGuest).toBe(false);

    const guestRes = await fetch(`${baseUrl}/api/v1/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'Guest42' }),
    });
    expect(guestRes.status).toBe(201);
    const guestBody = await guestRes.json();
    const verifiedGuest = await verifyToken(guestBody.data.token);
    expect(verifiedGuest.isGuest).toBe(true);
    expect(verifiedGuest.role).toBe('GUEST');
  });

  it('returns 403 for RACER on admin route and 403 for GUEST on racer route', async () => {
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'racer_one',
        email: 'r1@example.com',
        password: 'Password123!',
      }),
    });
    const { data: regData } = await regRes.json();

    const adminRes = await fetch(`${baseUrl}/api/v1/test-admin`, {
      headers: { Authorization: `Bearer ${regData.token}` },
    });
    expect(adminRes.status).toBe(403);

    const guestRes = await fetch(`${baseUrl}/api/v1/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'GuestOne' }),
    });
    const { data: guestData } = await guestRes.json();

    const racerRes = await fetch(`${baseUrl}/api/v1/test-racer`, {
      headers: { Authorization: `Bearer ${guestData.token}` },
    });
    expect(racerRes.status).toBe(403);
  });

  it('rejects banned users on login and verifyToken', async () => {
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'banned_user',
        email: 'banned@example.com',
        password: 'Password123!',
      }),
    });
    const { data: regData } = await regRes.json();

    await getSupabase().from('users').update({ is_banned: true }).eq('id', regData.user.id);

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'banned@example.com',
        password: 'Password123!',
      }),
    });
    expect(loginRes.status).toBe(403);

    await expect(verifyToken(regData.token)).rejects.toThrow(/banned/i);
  });
});
