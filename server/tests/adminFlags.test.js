import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/services/auth.service.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';

describe('Admin Flags API /api/v1/admin/flags (Stage 8.4)', () => {
  let server;
  let baseUrl;
  let adminToken;
  let racerToken;
  let racerId;
  let flagId;
  let raceId;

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
    const textId = generateUuid();
    raceId = generateUuid();
    flagId = generateUuid();

    await supabase.from('users').insert([
      { id: adminId, username: 'admin', email: 'a@demo.com', password_hash: 'x', role: 'ADMIN' },
      { id: racerId, username: 'cheater', email: 'c@demo.com', password_hash: 'x', role: 'RACER' },
    ]);
    await supabase.from('texts').insert({
      id: textId,
      body: 'The quick brown fox jumps over the lazy dog while practicing steady typing rhythm and accuracy.',
      mode: 'QUOTE',
      length: 93,
      status: 'ACTIVE',
    });
    await supabase.from('races').insert({
      id: raceId,
      room_id: 'R1',
      text_id: textId,
      mode: 'QUOTE',
      start_at: new Date().toISOString(),
      participants: [{ userId: racerId, netWpm: 300, flagged: true, reasons: ['SPEED_CEILING'] }],
    });
    await supabase.from('flags').insert({
      id: flagId,
      race_id: raceId,
      user_id: racerId,
      reasons: ['SPEED_CEILING'],
      scores: { total: 1 },
      status: 'OPEN',
    });

    adminToken = signAccessToken({ _id: adminId, username: 'admin', role: 'ADMIN' });
    racerToken = signAccessToken({ _id: racerId, username: 'cheater', role: 'RACER' });
  });

  afterAll(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('returns 403 FORBIDDEN for non-admin racer', async () => {
    const res = await fetch(`${baseUrl}/api/v1/admin/flags`, {
      headers: { Authorization: `Bearer ${racerToken}` },
    });
    expect(res.status).toBe(403);
  });

  it('lists flags for admin with pagination shape', async () => {
    const res = await fetch(`${baseUrl}/api/v1/admin/flags`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.items).toHaveLength(1);
    expect(body.data.items[0].reasons).toContain('SPEED_CEILING');
  });

  it('PATCH /admin/flags/:id dismisses flag and clears participant.flagged', async () => {
    const res = await fetch(`${baseUrl}/api/v1/admin/flags/${flagId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ action: 'DISMISS' }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.status).toBe('DISMISSED');

    const { data: raceRow } = await getSupabase().from('races').select('participants').eq('id', raceId).single();
    expect(raceRow.participants[0].flagged).toBe(false);
  });

  it('PATCH /admin/flags/:id confirms flag and bans user when banUser=true', async () => {
    const res = await fetch(`${baseUrl}/api/v1/admin/flags/${flagId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ action: 'CONFIRM', banUser: true }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.status).toBe('CONFIRMED');

    const { data: userRow } = await getSupabase().from('users').select('is_banned').eq('id', racerId).single();
    expect(userRow.is_banned).toBe(true);
  });
});
