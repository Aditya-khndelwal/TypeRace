import { describe, it, expect } from 'vitest';
import {
  analyse,
  compressKeystrokes,
  decompressKeystrokes,
  computeKeystrokeChecksum,
} from '../src/services/anticheat.service.js';

function makeHumanKeys(count, baseIntervalMs = 175) {
  const keys = [];
  let t = 320; // realistic first key > 120ms
  for (let i = 0; i < count; i += 1) {
    const jitter = ((i * 37) % 60) - 25; // -25ms..+34ms natural human jitter
    if (i > 0) {
      t += Math.max(45, baseIntervalMs + jitter);
    }
    keys.push({ k: String.fromCharCode(97 + (i % 26)), t });
  }
  return keys;
}

describe('anticheat.service analyse (Stage 8.1 & 8.2)', () => {
  it('does not flag a normal human typing sample', () => {
    const keys = makeHumanKeys(80, 180);
    const verdict = analyse(keys, { netWpm: 68 });

    expect(verdict.flagged).toBe(false);
    expect(verdict.reasons).toEqual([]);
    expect(verdict.score).toBe(0);
  });

  it('flags a bot with constant 30ms gaps at 380 WPM (SPEED_CEILING + LOW_VARIANCE)', () => {
    const keys = Array.from({ length: 100 }, (_, i) => ({
      k: 'a',
      t: 200 + i * 30,
    }));
    const verdict = analyse(keys, { netWpm: 380 });

    expect(verdict.flagged).toBe(true);
    expect(verdict.reasons).toContain('SPEED_CEILING');
    expect(verdict.reasons).toContain('LOW_VARIANCE');
  });

  it('flags paste via meta event or >20 identical timestamps', () => {
    const keys = makeHumanKeys(30, 150);
    const metaPaste = analyse(keys, { netWpm: 90 }, { events: [{ type: 'paste', t: 1000 }] });
    expect(metaPaste.flagged).toBe(true);
    expect(metaPaste.reasons).toContain('PASTE');

    const identicalTsKeys = Array.from({ length: 25 }, () => ({ k: 'a', t: 1500 }));
    const burstPaste = analyse(identicalTsKeys, { netWpm: 110 });
    expect(burstPaste.flagged).toBe(true);
    expect(burstPaste.reasons).toContain('PASTE');
  });

  it('does not flag a fast honest typist (~150 WPM with natural jitter)', () => {
    // 150 WPM = 750 chars/min = 12.5 chars/s = 80ms avg interval with realistic variance
    const keys = makeHumanKeys(120, 80);
    const verdict = analyse(keys, { netWpm: 150 });

    expect(verdict.flagged).toBe(false);
    expect(verdict.reasons).toEqual([]);
  });

  it('combines weak signals (BLUR + IMPOSSIBLE_FIRST_KEY + SEQ_GAP >= 0.8)', () => {
    const keys = makeHumanKeys(40, 160);
    keys[0].t = 50; // < 120ms -> IMPOSSIBLE_FIRST_KEY (0.3)

    const verdict = analyse(
      keys,
      { netWpm: 80 },
      {
        events: [
          { type: 'blur', t: 400 },
          { type: 'focus', t: 2000 },
        ],
        seqGaps: [2],
      }
    );

    expect(verdict.reasons).toContain('IMPOSSIBLE_FIRST_KEY');
    expect(verdict.reasons).toContain('BLUR');
    expect(verdict.reasons).toContain('SEQ_GAP');
    expect(verdict.score).toBe(1.2);
    expect(verdict.flagged).toBe(true);
  });

  it('compresses, decompresses, and checksums keystrokes deterministically', () => {
    const keys = [
      { k: 'h', t: 210 },
      { k: 'x', t: 350 },
      { k: 'Backspace', t: 480 },
      { k: 'i', t: 620 },
    ];
    const compressed = compressKeystrokes(keys);
    expect(compressed).toEqual([
      [104, 210],
      [120, 350],
      ['Backspace', 480],
      [105, 620],
    ]);
    expect(decompressKeystrokes(compressed)).toEqual(keys);
    expect(computeKeystrokeChecksum(compressed)).toHaveLength(64);
  });
});
