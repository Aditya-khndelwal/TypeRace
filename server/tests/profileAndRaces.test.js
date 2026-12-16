import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/services/auth.service.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';

describe('User profile stats, weak-keys, and race lookup (Stage 9.3)', () => {
  let server;
  let baseUrl;
  let token;
  let userId;
  let textId;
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
    textId = generateUuid();
    raceId = generateUuid();

    await supabase.from('users').insert({
      id: userId,
      username: 'neha',
      email: 'neha@example.com',
      password_hash: 'x',
      role: 'RACER',
      stats: { races: 3, avgWpm: 68, bestWpm: 75, avgAcc: 96.5 },
    });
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
      participants: [{ userId, place: 1, netWpm: 75, grossWpm: 77, acc: 97, timeMs: 12000 }],
    });
    await supabase.from('keystats').insert([
      { user_id: userId, key: 'q', presses: 20, errors: 4 },
      { user_id: userId, key: 'e', presses: 50, errors: 1 },
    ]);
    await supabase.from('personalbests').insert({
      user_id: userId,
      text_id: textId,
      mode: 'QUOTE',
      net_wpm: 75,
      acc: 97,
      race_id: raceId,
    });

    token = signAccessToken({ _id: userId, username: 'neha', role: 'RACER' });
  });

  afterAll(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('GET /users/:username/stats returns KPIs, trendSeries, and recentRaces', async () => {
    const res = await fetch(`${baseUrl}/api/v1/users/neha/stats`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.kpis.bestWpm).toBe(75);
    expect(body.data.recentRaces).toHaveLength(1);
    expect(body.data.trendSeries).toHaveLength(1);
  });

  it('GET /users/me/weak-keys returns keys sorted by errorRate descending', async () => {
    const res = await fetch(`${baseUrl}/api/v1/users/me/weak-keys`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.keys[0].key).toBe('q');
    expect(body.data.keys[0].errorRate).toBe(20);
  });

  it('GET /races/:id returns race metadata and participant table', async () => {
    const res = await fetch(`${baseUrl}/api/v1/races/${raceId}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.id).toBe(raceId);
    expect(body.data.participants[0].username).toBe('neha');
  });

  it('GET /users/me/personal-bests/:textId returns stored PB or 404', async () => {
    const res = await fetch(`${baseUrl}/api/v1/users/me/personal-bests/${textId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toEqual({ raceId, userId, wpm: 75 });

    const missing = await fetch(`${baseUrl}/api/v1/users/me/personal-bests/${generateUuid()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(missing.status).toBe(404);
  });
});
