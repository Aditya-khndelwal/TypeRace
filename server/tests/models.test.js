import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getSupabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';

describe('Supabase SQL schema and tables (Stage 1.3)', () => {
  const schemaPath = path.resolve(process.cwd(), 'supabase/schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');

  it('defines all 8 required tables in server/supabase/schema.sql', () => {
    const tables = [
      'public.users',
      'public.texts',
      'public.rooms',
      'public.races',
      'public.keystrokes',
      'public.personalbests',
      'public.keystats',
      'public.flags',
    ];
    for (const table of tables) {
      expect(sql).toContain(`create table if not exists ${table}`);
    }
  });

  it('defines race history and GIN participants indexes on races', () => {
    expect(sql).toContain('idx_races_start_at');
    expect(sql).toContain('idx_races_participants_gin');
  });

  it('defines unique (user_id, text_id) constraint on personalbests', () => {
    expect(sql).toContain('unique (user_id, text_id)');
  });

  it('defines unique (race_id, user_id) and (user_id, key) constraints', () => {
    expect(sql).toContain('unique (race_id, user_id)');
    expect(sql).toContain('unique (user_id, key)');
  });

  it('uses in-memory Supabase adapter in NODE_ENV=test even when SUPABASE_URL is configured', () => {
    expect(env.nodeEnv).toBe('test');
    const client = getSupabase();
    expect(client.__isMemory).toBe(true);
  });
});
