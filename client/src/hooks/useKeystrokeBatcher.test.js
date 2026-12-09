import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createKeystrokeBatcher, useKeystrokeBatcher } from './useKeystrokeBatcher.js';

describe('Keystroke batcher (Stage 4.4)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('emits {seq, keys[]} every 200 ms, increments seq from 0, and caps at 60 keys', () => {
    const onBatch = vi.fn();
    const batcher = createKeystrokeBatcher({ onBatch });
    batcher.start();

    // No emit when buffer is empty
    vi.advanceTimersByTime(200);
    expect(onBatch).not.toHaveBeenCalled();

    // Push 2 keys -> emitted on next 200ms tick with seq 0
    batcher.push({ k: 'a', t: 10 });
    batcher.push({ k: 'b', t: 50 });
    vi.advanceTimersByTime(200);

    expect(onBatch).toHaveBeenCalledTimes(1);
    expect(onBatch).toHaveBeenLastCalledWith({
      seq: 0,
      keys: [
        { k: 'a', t: 10 },
        { k: 'b', t: 50 },
      ],
    });

    // Push 65 keys -> first 60 flush immediately as seq 1, remaining 5 flush on tick as seq 2
    for (let i = 0; i < 65; i += 1) {
      batcher.push({ k: 'x', t: 100 + i });
    }
    expect(onBatch).toHaveBeenCalledTimes(2);
    expect(onBatch.mock.calls[1][0].seq).toBe(1);
    expect(onBatch.mock.calls[1][0].keys).toHaveLength(60);

    vi.advanceTimersByTime(200);
    expect(onBatch).toHaveBeenCalledTimes(3);
    expect(onBatch.mock.calls[2][0].seq).toBe(2);
    expect(onBatch.mock.calls[2][0].keys).toHaveLength(5);

    batcher.stop();
  });

  it('flushes final batch immediately when done becomes true in useKeystrokeBatcher', () => {
    const onBatch = vi.fn();
    const { result, rerender } = renderHook(
      ({ active, done }) => useKeystrokeBatcher({ onBatch, active, done }),
      { initialProps: { active: true, done: false } }
    );

    act(() => {
      result.current.pushKey({ k: 'h', t: 12 });
      result.current.pushKey({ k: 'i', t: 45 });
    });
    expect(onBatch).not.toHaveBeenCalled();

    // Transition to done=true before 200ms elapses -> flushes final batch
    rerender({ active: true, done: true });
    expect(onBatch).toHaveBeenCalledTimes(1);
    expect(onBatch).toHaveBeenCalledWith({
      seq: 0,
      keys: [
        { k: 'h', t: 12 },
        { k: 'i', t: 45 },
      ],
    });
  });
});
