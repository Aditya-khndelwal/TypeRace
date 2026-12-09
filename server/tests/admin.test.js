import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signAccessToken, verifyToken } from '../src/services/auth.service.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';

describe('Admin metrics and user ban/unban (Stage 9.5)', () => {
  let server;
  let baseUrl;
  let adminToken;
  let racerToken;
  let racerId;

  beforeAll(async () => {
    const app = createApp();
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
    const supabase = getSupabase();
    const adminId = generateUuid();
    racerId = generateUuid();

    await supabase.from('users').insert([
      { id: adminId, username: 'admin', email: 'admin@demo.com', password_hash: 'x', role: 'ADMIN' },
      { id: racerId, username: 'racer', email: 'racer@demo.com', password_hash: 'x', role: 'RACER' },
    ]);

    adminToken = signAccessToken({ _id: adminId, username: 'admin', role: 'ADMIN' });
    racerToken = signAccessToken({ _id: racerId, username: 'racer', role: 'RACER' });
  });

  afterAll(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('GET /admin/metrics returns live room/socket metrics and rejects non-admin with 403', async () => {
    const forbidden = await fetch(`${baseUrl}/api/v1/admin/metrics`, {
      headers: { Authorization: `Bearer ${racerToken}` },
    });
    expect(forbidden.status).toBe(403);

    const ok = await fetch(`${baseUrl}/api/v1/admin/metrics`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(ok.status).toBe(200);
    const body = await ok.json();
    expect(body.data).toHaveProperty('liveRooms');
    expect(body.data.totals.users).toBe(2);
  });

  it('PATCH /admin/users/:id bans user and blocks verifyToken', async () => {
    const banRes = await fetch(`${baseUrl}/api/v1/admin/users/${racerId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isBanned: true }),
    });
    expect(banRes.status).toBe(200);
    const banBody = await banRes.json();
    expect(banBody.data.isBanned).toBe(true);

    await expect(verifyToken(racerToken)).rejects.toThrow(/banned/i);
  });
});
