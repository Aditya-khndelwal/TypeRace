/**
 * Server-side keystroke batch ingestion, validation, reordering, and rate limiting.
 */

export const MAX_BATCH_SIZE = 60;
export const DEFAULT_FLUSH_TIMEOUT_MS = 2000;
export const DEFAULT_MAX_BATCHES_PER_SEC = 10;

const ALLOWED_SPECIAL_KEYS = new Set([
  'Backspace',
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

export function isAllowedKeyName(key) {
  if (typeof key !== 'string' || key.length === 0) {
    return false;
  }
  if (ALLOWED_SPECIAL_KEYS.has(key)) {
    return true;
  }
  const normalized = key.normalize('NFC');
  return [...normalized].length === 1;
}

/**
 * Per-socket sliding-window rate limiter for race:keys batches (max 10 batches/s).
 *
 * @param {object} [options]
 * @param {number} [options.maxPerSecond=10]
 * @param {number} [options.windowMs=1000]
 * @returns {{ allow(socketId: string, now?: number): boolean, reset(socketId: string): void }}
 */
export function createSocketRateLimiter({
  maxPerSecond = DEFAULT_MAX_BATCHES_PER_SEC,
  windowMs = 1000,
} = {}) {
  const buckets = new Map();

  return {
    allow(socketId, now = Date.now()) {
      const timestamps = buckets.get(socketId) || [];
      const cutoff = now - windowMs;
      const recent = timestamps.filter((ts) => ts > cutoff);

      if (recent.length >= maxPerSecond) {
        buckets.set(socketId, recent);
        return false;
      }

      recent.push(now);
      buckets.set(socketId, recent);
      return true;
    },
    reset(socketId) {
      buckets.delete(socketId);
    },
  };
}

/**
 * Create a keystroke batch tracker for a single racer in a race.
 *
 * @param {string} text - Target paragraph
 * @returns {{
 *   ingest(batch: {seq: number, keys: Array<{k: string, t: number}>}): {accepted: boolean, rejected: boolean, reason?: string},
 *   position(): number,
 *   isDone(): boolean,
 *   allKeys(): Array<{k: string, t: number}>,
 *   seqGaps: number[],
 *   reorderedCount: number,
 *   flushPending(timeoutMs?: number): Promise<Array<{k: string, t: number}>>
 * }}
 */
export function createTracker(text) {
  const targetText = typeof text === 'string' ? text.normalize('NFC') : '';
  const batches = new Map();
  let maxSeqSeen = -1;
  let reorderedCount = 0;
  let pendingWaiter = null;

  function computeSeqGaps() {
    if (maxSeqSeen < 0) {
      return [];
    }
    const gaps = [];
    for (let seq = 0; seq <= maxSeqSeen; seq += 1) {
      if (!batches.has(seq)) {
        gaps.push(seq);
      }
    }
    return gaps;
  }

  function allKeys() {
    const orderedSeqs = [...batches.keys()].sort((a, b) => a - b);
    const merged = [];
    for (const seq of orderedSeqs) {
      merged.push(...batches.get(seq));
    }
    return merged;
  }

  function rebuildTypedBuffer() {
    const typed = [];
    for (const event of allKeys()) {
      if (event.k === 'Backspace') {
        if (typed.length > 0) {
          typed.pop();
        }
        continue;
      }
      if (ALLOWED_SPECIAL_KEYS.has(event.k)) {
        continue;
      }
      const normalized = event.k.normalize('NFC');
      if ([...normalized].length === 1) {
        typed.push(normalized);
      }
    }
    return typed;
  }

  function resolveWaiterIfComplete() {
    if (pendingWaiter && computeSeqGaps().length === 0) {
      clearTimeout(pendingWaiter.timer);
      const resolve = pendingWaiter.resolve;
      pendingWaiter = null;
      resolve(allKeys());
    }
  }

  return {
    ingest(batch) {
      if (!batch || typeof batch !== 'object') {
        return { accepted: false, rejected: true, reason: 'INVALID_BATCH' };
      }

      const { seq, keys } = batch;
      if (!Number.isInteger(seq) || seq < 0) {
        return { accepted: false, rejected: true, reason: 'INVALID_SEQ' };
      }

      if (!Array.isArray(keys) || keys.length > MAX_BATCH_SIZE) {
        return { accepted: false, rejected: true, reason: 'OVERSIZE_BATCH' };
      }

      if (batches.has(seq)) {
        return { accepted: false, rejected: true, reason: 'DUPLICATE_SEQ' };
      }

      const sanitizedKeys = [];
      for (const item of keys) {
        if (
          !item ||
          typeof item !== 'object' ||
          !isAllowedKeyName(item.k) ||
          typeof item.t !== 'number' ||
          !Number.isFinite(item.t) ||
          item.t < 0
        ) {
          return { accepted: false, rejected: true, reason: 'INVALID_KEY' };
        }
        sanitizedKeys.push({ k: item.k, t: item.t });
      }

      if (seq < maxSeqSeen) {
        reorderedCount += 1;
      } else {
        maxSeqSeen = seq;
      }

      batches.set(seq, sanitizedKeys);
      resolveWaiterIfComplete();

      return { accepted: true, rejected: false };
    },

    position() {
      return rebuildTypedBuffer().length;
    },

    isDone() {
      if (targetText.length === 0) {
        return false;
      }
      const typed = rebuildTypedBuffer();
      return typed.length === targetText.length && typed.join('') === targetText;
    },

    allKeys,

    get seqGaps() {
      return computeSeqGaps();
    },

    get reorderedCount() {
      return reorderedCount;
    },

    flushPending(timeoutMs = DEFAULT_FLUSH_TIMEOUT_MS) {
      if (computeSeqGaps().length === 0) {
        return Promise.resolve(allKeys());
      }

      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          pendingWaiter = null;
          resolve(allKeys());
        }, timeoutMs);

        pendingWaiter = { resolve, timer };
      });
    },
  };
}
