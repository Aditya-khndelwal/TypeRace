import { describe, expect, it } from 'vitest';
import { buildWeakKeyDrill } from './weakKeyDrill.js';

describe('buildWeakKeyDrill', () => {
  it('generates a targeted drill containing the weakest keys', () => {
    const drill = buildWeakKeyDrill([
      { key: 'q', errorRate: 18 },
      { key: 'z', errorRate: 14 },
    ]);
    expect(drill.targetKeys).toEqual(['q', 'z']);
    expect(drill.text.length).toBeGreaterThanOrEqual(80);
    expect(drill.text).toMatch(/q|z/);
  });

  it('returns a clean fallback passage when no weak keys exist', () => {
    const drill = buildWeakKeyDrill([]);
    expect(drill.targetKeys).toEqual([]);
    expect(drill.text.length).toBeGreaterThanOrEqual(80);
  });
});
