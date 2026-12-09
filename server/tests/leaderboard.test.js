import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/services/auth.service.js';
import { computeLeaderboardRows, runDailyMaintenance } from '../src/services/leaderboard.service.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';

describe('Leaderboard service and GET /leaderboard (Stage 9.4)', () => {
  let server;
  let baseUrl;
  let u1Id;
  let u2Id;
  let u1Token;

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
    u1Id = generateUuid();
    u2Id = generateUuid();
    const textId = generateUuid();

    await supabase.from('users').insert([
      { id: u1Id, username: 'neha', email: 'n@e.com', password_hash: 'x', stats: { races: 12 } },
      { id: u2Id, username: 'cheater', email: 'c@e.com', password_hash: 'x', stats: { races: 15 } },
    ]);
    await supabase.from('texts').insert({
      id: textId,
      body: 'The quick brown fox jumps over the lazy dog while practicing steady typing rhythm and accuracy.',
      mode: 'QUOTE',
      length: 93,
      status: 'ACTIVE',
    });
    await supabase.from('races').insert({
      room_id: 'R1',
      text_id: textId,
      mode: 'QUOTE',
      start_at: new Date().toISOString(),
      participants: [
        { userId: u1Id, netWpm: 72, acc: 97, timeMs: 14000, flagged: false, dnf: false },
        { userId: u2Id, netWpm: 320, acc: 100, timeMs: 3000, flagged: true, dnf: false },
      ],
    });

    u1Token = signAccessToken({ _id: u1Id, username: 'neha', role: 'RACER' });
  });

  afterAll(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('excludes flagged/dnf/guests and enforces min 10 races for alltime', () => {
    const rows = computeLeaderboardRows({
      period: 'alltime',
      mode: 'QUOTE',
      users: [
        { id: u1Id, username: 'neha', stats: { races: 12 } },
        { id: u2Id, username: 'low', stats: { races: 3 } },
      ],
      races: [
        {
          id: 'r1',
          mode: 'QUOTE',
          start_at: new Date().toISOString(),
          participants: [
            { userId: u1Id, netWpm: 70, acc: 96, timeMs: 12000, flagged: false, dnf: false },
            { userId: u2Id, netWpm: 110, acc: 99, timeMs: 9000, flagged: false, dnf: false },
            { userId: null, guestName: 'Guest', netWpm: 150, acc: 99, flagged: false, dnf: false },
          ],
        },
      ],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].username).toBe('neha');
  });

  it('GET /leaderboard returns ranked list without flagged users and pins viewer myRank', async () => {
    const res = await fetch(`${baseUrl}/api/v1/leaderboard?period=alltime&mode=QUOTE`, {
      headers: { Authorization: `Bearer ${u1Token}` },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.items).toHaveLength(1);
    expect(body.data.items[0].username).toBe('neha');
    expect(body.data.myRank.rank).toBe(1);
  });

  it('runs daily maintenance cleanly', async () => {
    const res = await runDailyMaintenance();
    expect(res.ranAt).toBeInstanceOf(Date);
  });
});
