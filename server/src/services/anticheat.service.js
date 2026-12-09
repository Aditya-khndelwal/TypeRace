/**
 * Pure server-side anti-cheat analysis and keystroke compression helpers.
 *
 * Signals & thresholds (documented for README & viva):
 * - SPEED_CEILING (hard flag): netWpm > SPEED_CEILING_WPM (default 220) OR any 2-second window > 300 WPM (> 50 chars in <= 2000 ms).
 * - LOW_VARIANCE (weight 0.6): std-dev of inter-key intervals < 12 ms over 50+ keys.
 * - PASTE (hard flag): client reports paste event OR > 20 chars share an identical timestamp.
 * - BLUR (weight 0.4): tab lost focus during race while character progress kept increasing.
 * - IMPOSSIBLE_FIRST_KEY (weight 0.3): first keystroke < 120 ms after race start.
 * - SEQ_GAP (weight 0.5): missing or reordered batch sequence numbers.
 *
 * A run is flagged if any hard flag fires OR total weighted score >= 0.8.
 */

import crypto from 'node:crypto';

export const ANTICHEAT_THRESHOLDS = {
  speedCeilingWpm: Number(process.env.SPEED_CEILING_WPM) || 220,
  burstWindowMs: 2000,
  burstWindowWpm: 300,
  lowVarianceStdDevMs: 12,
  lowVarianceMinKeys: 50,
  identicalTimestampPasteLimit: 20,
  impossibleFirstKeyMs: 120,
  scoreThreshold: 0.8,
};

export const SIGNAL_WEIGHTS = {
  SPEED_CEILING: 1.0, // hard flag
  LOW_VARIANCE: 0.6,
  PASTE: 1.0, // hard flag
  BLUR: 0.4,
  IMPOSSIBLE_FIRST_KEY: 0.3,
  SEQ_GAP: 0.5,
};

const HARD_FLAGS = new Set(['SPEED_CEILING', 'PASTE']);

function getCharKeystrokes(keys) {
  return keys.filter(
    (ev) => ev && typeof ev.k === 'string' && ev.k !== 'Backspace' && [...ev.k.normalize('NFC')].length === 1
  );
}

function hasBurstAbove300Wpm(charKeys, windowMs, burstWpm) {
  if (charKeys.length === 0) {
    return false;
  }
  // In a 2-second window (1/30 min), WPM = (chars / 5) * 30 = chars * 6
  const maxAllowedChars = Math.floor((burstWpm * (windowMs / 60000)) * 5);
  let left = 0;

  for (let right = 0; right < charKeys.length; right += 1) {
    while (charKeys[right].t - charKeys[left].t > windowMs) {
      left += 1;
    }
    if (right - left + 1 > maxAllowedChars) {
      return true;
    }
  }
  return false;
}

function computeIntervalStdDev(keys) {
  if (keys.length < 2) {
    return Infinity;
  }
  const intervals = [];
  for (let i = 1; i < keys.length; i += 1) {
    intervals.push(Math.max(0, keys[i].t - keys[i - 1].t));
  }
  const mean = intervals.reduce((acc, v) => acc + v, 0) / intervals.length;
  const variance =
    intervals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / intervals.length;
  return Math.sqrt(variance);
}

function hasIdenticalTimestampPaste(charKeys, limit) {
  const counts = new Map();
  for (const ev of charKeys) {
    const next = (counts.get(ev.t) || 0) + 1;
    if (next > limit) {
      return true;
    }
    counts.set(ev.t, next);
  }
  return false;
}

function hasBlurWhileTyping(charKeys, metaEvents) {
  if (!Array.isArray(metaEvents) || metaEvents.length === 0 || charKeys.length === 0) {
    return false;
  }
  const sortedMeta = [...metaEvents]
    .filter((ev) => ev && (ev.type === 'blur' || ev.type === 'focus') && typeof ev.t === 'number')
    .sort((a, b) => a.t - b.t);

  const blurIntervals = [];
  let activeBlurStart = null;
  for (const ev of sortedMeta) {
    if (ev.type === 'blur' && activeBlurStart === null) {
      activeBlurStart = ev.t;
    } else if (ev.type === 'focus' && activeBlurStart !== null) {
      blurIntervals.push([activeBlurStart, ev.t]);
      activeBlurStart = null;
    }
  }
  if (activeBlurStart !== null) {
    blurIntervals.push([activeBlurStart, Infinity]);
  }

  return charKeys.some((ck) =>
    blurIntervals.some(([start, end]) => ck.t > start && ck.t < end)
  );
}

/**
 * Pure anti-cheat analysis for a completed race or practice run.
 *
 * @param {Array<{k: string, t: number}>} keys
 * @param {{ netWpm?: number }} [result]
 * @param {object} [meta]
 * @returns {{ flagged: boolean, reasons: string[], score: number }}
 */
export function analyse(keys, result = {}, meta = {}) {
  const keyList = Array.isArray(keys) ? keys : [];
  const charKeys = getCharKeystrokes(keyList);
  const reasons = [];
  let score = 0;

  const speedCeiling =
    typeof meta.speedCeilingWpm === 'number'
      ? meta.speedCeilingWpm
      : ANTICHEAT_THRESHOLDS.speedCeilingWpm;

  const netWpm = typeof result?.netWpm === 'number' ? result.netWpm : 0;

  // 1. SPEED_CEILING (hard flag)
  if (
    netWpm > speedCeiling ||
    hasBurstAbove300Wpm(
      charKeys,
      ANTICHEAT_THRESHOLDS.burstWindowMs,
      ANTICHEAT_THRESHOLDS.burstWindowWpm
    )
  ) {
    reasons.push('SPEED_CEILING');
  }

  // 2. LOW_VARIANCE (0.6)
  if (keyList.length >= ANTICHEAT_THRESHOLDS.lowVarianceMinKeys) {
    const stdDev = computeIntervalStdDev(keyList);
    if (stdDev < ANTICHEAT_THRESHOLDS.lowVarianceStdDevMs) {
      reasons.push('LOW_VARIANCE');
      score += SIGNAL_WEIGHTS.LOW_VARIANCE;
    }
  }

  // 3. PASTE (hard flag)
  const metaEvents = Array.isArray(meta.events) ? meta.events : [];
  const reportedPaste =
    Boolean(meta.hadPaste) ||
    Number(meta.pasteCount) > 0 ||
    metaEvents.some((ev) => ev && ev.type === 'paste');

  if (
    reportedPaste ||
    hasIdenticalTimestampPaste(charKeys, ANTICHEAT_THRESHOLDS.identicalTimestampPasteLimit)
  ) {
    reasons.push('PASTE');
  }

  // 4. BLUR (0.4)
  if (Boolean(meta.blurWhileTyping) || hasBlurWhileTyping(charKeys, metaEvents)) {
    reasons.push('BLUR');
    score += SIGNAL_WEIGHTS.BLUR;
  }

  // 5. IMPOSSIBLE_FIRST_KEY (0.3)
  if (keyList.length > 0 && typeof keyList[0].t === 'number' && keyList[0].t < ANTICHEAT_THRESHOLDS.impossibleFirstKeyMs) {
    reasons.push('IMPOSSIBLE_FIRST_KEY');
    score += SIGNAL_WEIGHTS.IMPOSSIBLE_FIRST_KEY;
  }

  // 6. SEQ_GAP (0.5)
  const gapCount = Array.isArray(meta.seqGaps) ? meta.seqGaps.length : Number(meta.seqGaps) || 0;
  const reorderedCount = Number(meta.reorderedCount) || 0;
  if (gapCount > 0 || reorderedCount > 0) {
    reasons.push('SEQ_GAP');
    score += SIGNAL_WEIGHTS.SEQ_GAP;
  }

  const roundedScore = Math.round(score * 100) / 100;
  const hasHardFlag = reasons.some((r) => HARD_FLAGS.has(r));
  const flagged = hasHardFlag || roundedScore >= ANTICHEAT_THRESHOLDS.scoreThreshold;

  return {
    flagged,
    reasons,
    score: roundedScore,
  };
}

/**
 * Compress [{ k, t }] into compact [[charCodeOrKey, tMs]] tuples for Keystroke collection.
 */
export function compressKeystrokes(keys) {
  if (!Array.isArray(keys)) {
    return [];
  }
  return keys
    .filter((ev) => ev && typeof ev.k === 'string' && typeof ev.t === 'number')
    .map((ev) => {
      const code = ev.k === 'Backspace' ? 'Backspace' : ev.k.codePointAt(0);
      return [code, Math.round(ev.t)];
    });
}

/**
 * Decompress [[charCodeOrKey, tMs]] back into [{ k, t }] for replay.
 */
export function decompressKeystrokes(compressed) {
  if (!Array.isArray(compressed)) {
    return [];
  }
  return compressed.map(([codeOrKey, t]) => ({
    k: typeof codeOrKey === 'number' ? String.fromCodePoint(codeOrKey) : String(codeOrKey),
    t: Number(t) || 0,
  }));
}

/**
 * Compute deterministic SHA-256 checksum for compressed keystroke array.
 */
export function computeKeystrokeChecksum(compressedKeys) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(compressedKeys || []))
    .digest('hex');
}
