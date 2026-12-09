/**
 * Pure server-side typing score computation.
 * Replays keystroke events against the target text to prevent client-side tampering.
 */

const MODIFIER_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'Tab',
  'Escape',
  'Enter',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Insert',
  'Delete',
  'Dead',
  'Unidentified',
]);

function countUncorrectedErrors(typed, targetText) {
  let errors = 0;
  for (let i = 0; i < typed.length; i += 1) {
    if (i >= targetText.length || typed[i] !== targetText[i]) {
      errors += 1;
    }
  }
  return errors;
}

function buildSeries(checkpoints, finishT) {
  if (finishT <= 0 || checkpoints.length === 0) {
    return [];
  }

  const totalSeconds = Math.max(1, Math.ceil(finishT / 1000));
  const series = [];
  let cpIndex = 0;
  let lastState = { typedChars: 0, uncorrectedErrors: 0 };

  for (let sec = 1; sec <= totalSeconds; sec += 1) {
    const cutoffMs = Math.min(sec * 1000, finishT);
    while (cpIndex < checkpoints.length && checkpoints[cpIndex].t <= cutoffMs) {
      lastState = checkpoints[cpIndex];
      cpIndex += 1;
    }

    const minutes = cutoffMs / 60000;
    const gross = minutes > 0 ? lastState.typedChars / 5 / minutes : 0;
    const net = minutes > 0 ? Math.max(0, gross - lastState.uncorrectedErrors / minutes) : 0;

    series.push({
      second: sec,
      wpm: Math.round(net),
    });
  }

  return series;
}

/**
 * Replay keystrokes against target text and compute WPM, accuracy, per-second series, and keyStats.
 *
 * @param {string} text - Target paragraph
 * @param {Array<{k: string, t: number}>} keys - Keystroke events with ms offset since race start
 * @returns {{
 *   typedChars: number,
 *   correctKeystrokes: number,
 *   totalKeystrokes: number,
 *   uncorrectedErrors: number,
 *   finishT: number,
 *   grossWpm: number,
 *   netWpm: number,
 *   accuracy: number,
 *   series: Array<{second: number, wpm: number}>,
 *   keyStats: Record<string, {presses: number, errors: number}>
 * }}
 */
export function computeResult(text, keys) {
  const targetText = typeof text === 'string' ? text.normalize('NFC') : '';
  const keyEvents = Array.isArray(keys) ? keys : [];

  if (keyEvents.length === 0) {
    return {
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
    };
  }

  const typed = [];
  const keyStats = {};
  const checkpoints = [];
  let correctKeystrokes = 0;
  let totalKeystrokes = 0;
  let finishT = 0;

  for (const event of keyEvents) {
    if (!event || typeof event.k !== 'string') {
      continue;
    }

    const t = typeof event.t === 'number' && Number.isFinite(event.t) && event.t >= 0 ? event.t : 0;
    if (t > finishT) {
      finishT = t;
    }

    if (event.k === 'Backspace') {
      if (typed.length > 0) {
        typed.pop();
      }
      checkpoints.push({
        t,
        typedChars: typed.length,
        uncorrectedErrors: countUncorrectedErrors(typed, targetText),
      });
      continue;
    }

    if (MODIFIER_KEYS.has(event.k)) {
      continue;
    }

    const normalizedKey = event.k.normalize('NFC');
    if ([...normalizedKey].length !== 1) {
      continue;
    }

    const idx = typed.length;
    const expected = idx < targetText.length ? targetText[idx] : null;
    const isCorrect = expected !== null && normalizedKey === expected;

    totalKeystrokes += 1;
    if (isCorrect) {
      correctKeystrokes += 1;
    }

    const statKey = expected !== null ? expected : normalizedKey;
    if (!keyStats[statKey]) {
      keyStats[statKey] = { presses: 0, errors: 0 };
    }
    keyStats[statKey].presses += 1;
    if (!isCorrect) {
      keyStats[statKey].errors += 1;
    }

    typed.push(normalizedKey);
    checkpoints.push({
      t,
      typedChars: typed.length,
      uncorrectedErrors: countUncorrectedErrors(typed, targetText),
    });
  }

  const typedChars = typed.length;
  const uncorrectedErrors = countUncorrectedErrors(typed, targetText);
  const minutes = finishT > 0 ? finishT / 60000 : 0;
  const rawGrossWpm = minutes > 0 ? typedChars / 5 / minutes : 0;
  const rawNetWpm = minutes > 0 ? Math.max(0, rawGrossWpm - uncorrectedErrors / minutes) : 0;
  const rawAccuracy = totalKeystrokes > 0 ? (correctKeystrokes / totalKeystrokes) * 100 : 0;

  return {
    typedChars,
    correctKeystrokes,
    totalKeystrokes,
    uncorrectedErrors,
    finishT,
    grossWpm: Math.round(rawGrossWpm * 100) / 100,
    netWpm: Math.round(rawNetWpm),
    accuracy: Math.round(rawAccuracy * 10) / 10,
    series: buildSeries(checkpoints, finishT),
    keyStats,
  };
}
