import { beforeEach, describe, expect, it } from 'vitest';
import { applyRace } from '../src/services/stats.service.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';

describe('stats.service.applyRace (Stage 9.2)', () => {
  beforeEach(async () => {
    await resetTestDB();
  });

  it('updates User.stats, PersonalBest, Text.topRun, and KeyStat on a valid race', async () => {
    const supabase = getSupabase();
    const userId = generateUuid();
    const textId = generateUuid();
    const raceId = generateUuid();

    await supabase.from('users').insert({
      id: userId,
      username: 'neha',
      email: 'neha@example.com',
      password_hash: 'x',
      stats: { races: 1, avgWpm: 60, bestWpm: 60, avgAcc: 95 },
    });
    await supabase.from('texts').insert({
      id: textId,
      body: 'The quick brown fox jumps over the lazy dog while practicing steady typing rhythm and accuracy.',
      mode: 'QUOTE',
      length: 93,
      status: 'ACTIVE',
      top_run: { userId: null, wpm: 50, raceId: null },
    });

    const res = await applyRace({
      userId,
      isGuest: false,
      textId,
      mode: 'QUOTE',
      raceId,
      netWpm: 80,
      accuracy: 97,
      flagged: false,
      dnf: false,
      keyStats: { a: { presses: 10, errors: 1 } },
    });

    expect(res.statsUpdated).toBe(true);
    expect(res.isNewPersonalBest).toBe(true);
    expect(res.isNewTextTopRun).toBe(true);

    const { data: userRow } = await supabase.from('users').select('stats').eq('id', userId).single();
    expect(userRow.stats.races).toBe(2);
    expect(userRow.stats.avgWpm).toBe(70);
    expect(userRow.stats.bestWpm).toBe(80);
    expect(userRow.stats.avgAcc).toBe(96);

    const { data: keyRow } = await supabase
      .from('keystats')
      .select('presses, errors')
      .eq('user_id', userId)
      .eq('key', 'a')
      .single();
    expect(keyRow.presses).toBe(10);
    expect(keyRow.errors).toBe(1);
  });

  it('skips guests without touching DB', async () => {
    const res = await applyRace({
      userId: 'guest_abc',
      isGuest: true,
      netWpm: 90,
      accuracy: 99,
    });
    expect(res.skipped).toBe(true);
    expect(res.reason).toBe('GUEST');
  });

  it('does not update stats or PB when flagged or DNF', async () => {
    const userId = generateUuid();
    await getSupabase().from('users').insert({
      id: userId,
      username: 'flagged_racer',
      email: 'f@example.com',
      password_hash: 'x',
    });

    const res = await applyRace({
      userId,
      isGuest: false,
      textId: generateUuid(),
      raceId: generateUuid(),
      netWpm: 250,
      accuracy: 100,
      flagged: true,
      dnf: false,
      keyStats: {},
    });

    expect(res.statsUpdated).toBe(false);
    expect(res.isNewPersonalBest).toBe(false);
  });
});
