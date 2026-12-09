import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  createTracker,
  createSocketRateLimiter,
  MAX_BATCH_SIZE,
} from '../src/services/batch.service.js';

describe('batch.service createTracker & rate limiter (Stage 3.3 & 3.4)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reorders out-of-order batches by seq and derives position/isDone', () => {
    const tracker = createTracker('hello');

    const res2 = tracker.ingest({
      seq: 1,
      keys: [
        { k: 'l', t: 300 },
        { k: 'l', t: 400 },
        { k: 'o', t: 500 },
      ],
    });
    expect(res2).toEqual({ accepted: true, rejected: false });
    expect(tracker.seqGaps).toEqual([0]);
    expect(tracker.isDone()).toBe(false);

    const res1 = tracker.ingest({
      seq: 0,
      keys: [
        { k: 'h', t: 100 },
        { k: 'e', t: 200 },
      ],
    });
    expect(res1).toEqual({ accepted: true, rejected: false });
    expect(tracker.seqGaps).toEqual([]);
    expect(tracker.reorderedCount).toBe(1);
    expect(tracker.position()).toBe(5);
    expect(tracker.isDone()).toBe(true);
    expect(tracker.allKeys().map((x) => x.k)).toEqual(['h', 'e', 'l', 'l', 'o']);
  });

  it('rejects duplicate sequence numbers', () => {
    const tracker = createTracker('abc');
    expect(tracker.ingest({ seq: 0, keys: [{ k: 'a', t: 100 }] }).accepted).toBe(true);

    const dup = tracker.ingest({ seq: 0, keys: [{ k: 'b', t: 200 }] });
    expect(dup).toEqual({ accepted: false, rejected: true, reason: 'DUPLICATE_SEQ' });
    expect(tracker.allKeys()).toHaveLength(1);
  });

  it('rejects oversize batches (> 60 keys) and non-whitelisted key names', () => {
    const tracker = createTracker('abc');
    const tooMany = Array.from({ length: MAX_BATCH_SIZE + 1 }, (_, i) => ({
      k: 'a',
      t: i * 10,
    }));
    const oversizeRes = tracker.ingest({ seq: 0, keys: tooMany });
    expect(oversizeRes).toEqual({ accepted: false, rejected: true, reason: 'OVERSIZE_BATCH' });

    const invalidKeyRes = tracker.ingest({ seq: 0, keys: [{ k: 'F12', t: 100 }] });
    expect(invalidKeyRes).toEqual({ accepted: false, rejected: true, reason: 'INVALID_KEY' });
  });

  it('flushPending resolves after timeout if gaps remain, or early when filled', async () => {
    vi.useFakeTimers();
    const tracker = createTracker('hi');
    tracker.ingest({ seq: 1, keys: [{ k: 'i', t: 200 }] });

    let resolved = false;
    const promise = tracker.flushPending(2000).then((keys) => {
      resolved = true;
      return keys;
    });

    await vi.advanceTimersByTimeAsync(1999);
    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    const keys = await promise;
    expect(resolved).toBe(true);
    expect(keys).toEqual([{ k: 'i', t: 200 }]);
  });

  it('enforces max 10 batches/s per socket in createSocketRateLimiter', () => {
    const limiter = createSocketRateLimiter({ maxPerSecond: 10, windowMs: 1000 });
    const base = 10000;

    for (let i = 0; i < 10; i += 1) {
      expect(limiter.allow('sock-1', base + i * 50)).toBe(true);
    }
    expect(limiter.allow('sock-1', base + 600)).toBe(false);
    expect(limiter.allow('sock-2', base + 600)).toBe(true);
    expect(limiter.allow('sock-1', base + 1001)).toBe(true);
  });
});
