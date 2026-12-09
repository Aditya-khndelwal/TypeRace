import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';
import practiceRoutes from '../src/routes/practice.routes.js';

describe('POST /api/v1/practice/result (Stage 3.5)', () => {
  let server;
  let baseUrl;

  beforeEach(async () => {
    await resetTestDB();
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
    if (server) {
      await new Promise((resolve) => server.close(resolve));
      server = null;
    }
  });

  function makeToken(payload) {
    return jwt.sign(payload, env.jwtSecret, { expiresIn: '1h' });
  }

  it('computes and returns server-verified netWpm for a valid racer request', async () => {
    const racerId = generateUuid();
    const textId = generateUuid();
    const supabase = getSupabase();

    await supabase.from('users').insert({
      id: racerId,
      username: 'neha',
      email: 'neha@example.com',
      password_hash: 'x',
      role: 'RACER',
      is_banned: false,
    });
    await supabase.from('texts').insert({
      id: textId,
      body: 'hello',
      mode: 'QUOTE',
      length: 5,
      status: 'ACTIVE',
    });

    const token = makeToken({ sub: racerId, role: 'RACER', isGuest: false });
    const res = await fetch(`${baseUrl}/api/v1/practice/result`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        textId,
        keys: [
          { k: 'h', t: 1000 },
          { k: 'e', t: 2000 },
          { k: 'l', t: 3000 },
          { k: 'l', t: 4000 },
          { k: 'o', t: 6000 },
        ],
      }),
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.verified).toBe(true);
    expect(body.data.netWpm).toBe(10);
    expect(body.data.accuracy).toBe(100);
  });

  it('returns 400 VALIDATION_ERROR on invalid body', async () => {
    const racerId = generateUuid();
    await getSupabase().from('users').insert({
      id: racerId,
      username: 'neha2',
      email: 'neha2@example.com',
      password_hash: 'x',
      role: 'RACER',
    });

    const token = makeToken({ sub: racerId, role: 'RACER', isGuest: false });
    const res = await fetch(`${baseUrl}/api/v1/practice/result`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ textId: '', keys: [] }),
    });

    expect(res.status).toBe(400);
  });

  it('returns 403 FORBIDDEN for guest users', async () => {
    const token = makeToken({ sub: 'guest_1', role: 'GUEST', isGuest: true });
    const res = await fetch(`${baseUrl}/api/v1/practice/result`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ textId: generateUuid(), keys: [{ k: 'a', t: 100 }] }),
    });

    expect(res.status).toBe(403);
  });
});
