import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/services/auth.service.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';

describe('GET /api/v1/races/:id/replay/:userId (Stage 8.4)', () => {
  let server;
  let baseUrl;
  let token;
  let userId;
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
    userId = generateUuid();
    const textId = generateUuid();
    raceId = generateUuid();

    await supabase.from('users').insert({
      id: userId,
      username: 'neha',
      email: 'neha@example.com',
      password_hash: 'x',
      role: 'RACER',
    });
    await supabase.from('texts').insert({
      id: textId,
      body: 'hello world',
      mode: 'QUOTE',
      length: 11,
      status: 'ACTIVE',
    });
    await supabase.from('races').insert({
      id: raceId,
      room_id: 'R1',
      text_id: textId,
      mode: 'QUOTE',
      start_at: new Date().toISOString(),
    });
    await supabase.from('keystrokes').insert({
      race_id: raceId,
      user_id: userId,
      keys: [[104, 100], [105, 220]],
      checksum: 'sum123',
    });

    token = signAccessToken({ _id: userId, username: 'neha', role: 'RACER' });
  });

  afterAll(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('returns decompressed keystrokes for a racer', async () => {
    const res = await fetch(`${baseUrl}/api/v1/races/${raceId}/replay/${userId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.keys).toEqual([
      { k: 'h', t: 100 },
      { k: 'i', t: 220 },
    ]);
    expect(body.data.checksum).toBe('sum123');
  });

  it('returns 404 when replay does not exist', async () => {
    const res = await fetch(`${baseUrl}/api/v1/races/${raceId}/replay/${generateUuid()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(404);
  });
});
