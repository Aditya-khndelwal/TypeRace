import { describe, it, expect } from 'vitest';
import { computeResult } from '../src/services/scoring.service.js';

function buildKeysFromString(str, stepMs = 150, startMs = 150) {
  return [...str].map((k, idx) => ({
    k,
    t: startMs + idx * stepMs,
  }));
}

describe('scoring.service computeResult (Stage 3.1 & 3.2)', () => {
  it('computes a perfect run accurately', () => {
    const text = 'hello world';
    const keys = buildKeysFromString(text, 200, 200);
    // 11 chars, finishT = 2200ms -> minutes = 2200/60000
    const result = computeResult(text, keys);

    expect(result.typedChars).toBe(11);
    expect(result.correctKeystrokes).toBe(11);
    expect(result.totalKeystrokes).toBe(11);
    expect(result.uncorrectedErrors).toBe(0);
    expect(result.finishT).toBe(2200);
    expect(result.grossWpm).toBe(60);
    expect(result.netWpm).toBe(60);
    expect(result.accuracy).toBe(100);
    expect(result.series.length).toBe(3);
    expect(result.keyStats.h).toEqual({ presses: 1, errors: 0 });
  });

  it('handles one corrected error with Backspace', () => {
    const text = 'cat';
    const keys = [
      { k: 'c', t: 200 },
      { k: 'x', t: 400 },
      { k: 'Backspace', t: 600 },
      { k: 'a', t: 800 },
      { k: 't', t: 1000 },
    ];
    const result = computeResult(text, keys);

    expect(result.typedChars).toBe(3);
    expect(result.correctKeystrokes).toBe(3);
    expect(result.totalKeystrokes).toBe(4);
    expect(result.uncorrectedErrors).toBe(0);
    expect(result.accuracy).toBe(75);
    expect(result.keyStats.a).toEqual({ presses: 2, errors: 1 });
  });

  it('penalizes uncorrected errors in netWpm', () => {
    const text = 'abcde';
    const keys = [
      { k: 'a', t: 200 },
      { k: 'b', t: 400 },
      { k: 'x', t: 600 },
      { k: 'd', t: 800 },
      { k: 'e', t: 1000 },
    ];
    const result = computeResult(text, keys);

    expect(result.typedChars).toBe(5);
    expect(result.correctKeystrokes).toBe(4);
    expect(result.totalKeystrokes).toBe(5);
    expect(result.uncorrectedErrors).toBe(1);
    expect(result.accuracy).toBe(80);
    // grossWpm = (5/5) / (1000/60000) = 60, penalty = 1 / (1/60) = 60 -> netWpm = 0
    expect(result.grossWpm).toBe(60);
    expect(result.netWpm).toBe(0);
  });

  it('handles backspace-heavy typing without underflowing buffer', () => {
    const text = 'hi';
    const keys = [
      { k: 'Backspace', t: 100 },
      { k: 'z', t: 200 },
      { k: 'Backspace', t: 300 },
      { k: 'Backspace', t: 400 },
      { k: 'h', t: 500 },
      { k: 'q', t: 600 },
      { k: 'Backspace', t: 700 },
      { k: 'i', t: 1000 },
    ];
    const result = computeResult(text, keys);

    expect(result.typedChars).toBe(2);
    expect(result.correctKeystrokes).toBe(2);
    expect(result.totalKeystrokes).toBe(4);
    expect(result.uncorrectedErrors).toBe(0);
    expect(result.accuracy).toBe(50);
  });

  it('returns zeroed metrics for empty keys', () => {
    const result = computeResult('some text', []);

    expect(result).toEqual({
      typedChars: 0,
      correctKeystrokes: 0,
      totalKeystrokes: 0,
      uncorrectedErrors: 0,
      finishT: 0,
      grossWpm: 0,
      netWpm: 0,
      accuracy: 0,
      series: [],
      keyStats: {},
    });
  });

  it('ignores modifier keys and normalizes NFC characters', () => {
    const text = 'Café';
    const keys = [
      { k: 'Shift', t: 100 },
      { k: 'C', t: 200 },
      { k: 'a', t: 400 },
      { k: 'f', t: 600 },
      { k: 'Control', t: 700 },
      { k: 'e\u0301', t: 1000 }, // NFD é
    ];
    const result = computeResult(text, keys);

    expect(result.typedChars).toBe(4);
    expect(result.correctKeystrokes).toBe(4);
    expect(result.totalKeystrokes).toBe(4);
    expect(result.uncorrectedErrors).toBe(0);
    expect(result.accuracy).toBe(100);
  });

  it('matches the Neha reference case (230 chars, 239 keystrokes, 40.6s -> 68 WPM, 96.2%)', () => {
    const text = 'a'.repeat(230);
    const keys = [];
    const totalEvents = 239 + 9; // 230 correct + 9 wrong + 9 backspaces = 248 events
    const step = 40600 / totalEvents;
    let t = 0;

    // 9 wrong chars immediately corrected
    for (let i = 0; i < 9; i += 1) {
      t += step;
      keys.push({ k: 'x', t: Math.round(t) });
      t += step;
      keys.push({ k: 'Backspace', t: Math.round(t) });
    }

    // 230 correct chars, ending at exactly 40600 ms
    for (let i = 0; i < 230; i += 1) {
      t += step;
      const timestamp = i === 229 ? 40600 : Math.round(t);
      keys.push({ k: 'a', t: timestamp });
    }

    const result = computeResult(text, keys);

    expect(result.typedChars).toBe(230);
    expect(result.correctKeystrokes).toBe(230);
    expect(result.totalKeystrokes).toBe(239);
    expect(result.uncorrectedErrors).toBe(0);
    expect(result.finishT).toBe(40600);
    expect(result.grossWpm).toBe(67.98);
    expect(result.netWpm).toBe(68);
    expect(result.accuracy).toBe(96.2);
  });
});
