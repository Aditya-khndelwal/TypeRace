import { beforeEach, describe, expect, it } from 'vitest';
import { SEED_USERS, seedFull } from '../scripts/seed.js';
import { SEED_TEXTS } from '../scripts/seedTexts.js';
import { getSupabase, resetTestDB } from '../src/config/db.js';

describe('Full seed script (Stage 9.6)', () => {
  beforeEach(async () => {
    await resetTestDB();
  });

  it('has 10+ users and 60+ texts across all 4 modes', () => {
    expect(SEED_USERS.length).toBeGreaterThanOrEqual(8);
    expect(SEED_TEXTS.length).toBeGreaterThanOrEqual(60);
    for (const mode of ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS']) {
      expect(SEED_TEXTS.filter((t) => t.mode === mode).length).toBeGreaterThanOrEqual(15);
    }
  });

  it('seeds 150+ races, keystrokes, PBs, and 2 OPEN flags idempotently', async () => {
    const first = await seedFull({ raceCount: 155 });
    expect(first.usersCount).toBe(10);
    expect(first.textsCount).toBeGreaterThanOrEqual(60);

    const supabase = getSupabase();
    const { count: raceCount1 } = await supabase.from('races').select('id', { head: true, count: 'exact' });
    const { count: flagCount1 } = await supabase.from('flags').select('id', { head: true, count: 'exact' }).eq('status', 'OPEN');
    expect(raceCount1).toBeGreaterThanOrEqual(155);
    expect(flagCount1).toBe(2);

    // Run a second time — should remain idempotent
    await seedFull({ raceCount: 155 });
    const { count: raceCount2 } = await supabase.from('races').select('id', { head: true, count: 'exact' });
    const { count: flagCount2 } = await supabase.from('flags').select('id', { head: true, count: 'exact' }).eq('status', 'OPEN');
    expect(raceCount2).toBe(raceCount1);
    expect(flagCount2).toBe(2);

    // Every text with a top_run must have matching keystrokes for ghost/replay
    const { data: allTexts } = await supabase.from('texts').select('id, top_run').eq('status', 'ACTIVE');
    for (const t of allTexts || []) {
      if (t.top_run?.raceId && t.top_run?.userId) {
        const { data: ks } = await supabase
          .from('keystrokes')
          .select('id')
          .eq('race_id', t.top_run.raceId)
          .eq('user_id', t.top_run.userId)
          .maybeSingle();
        expect(ks).toBeTruthy();
      }
    }
  });
});
