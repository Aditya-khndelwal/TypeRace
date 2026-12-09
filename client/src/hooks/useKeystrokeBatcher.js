import { useCallback, useEffect, useRef } from 'react';

export const BATCH_INTERVAL_MS = 200;
export const MAX_BATCH_SIZE = 60;

/**
 * Pure keystroke batcher that buffers {k, t} events and emits {seq, keys[]}
 * every 200 ms (max 60 keys per batch, 0-indexed seq) or on flush().
 *
 * @param {object} options
 * @param {(batch: {seq: number, keys: Array<{k: string, t: number}>}) => void} options.onBatch
 * @param {number} [options.intervalMs=200]
 * @param {number} [options.maxBatchSize=60]
 */
export function createKeystrokeBatcher({
  onBatch,
  intervalMs = BATCH_INTERVAL_MS,
  maxBatchSize = MAX_BATCH_SIZE,
} = {}) {
  let buffer = [];
  let seq = 0;
  let timerId = null;

  function flushChunk() {
    if (buffer.length === 0) {
      return false;
    }
    const chunk = buffer.slice(0, maxBatchSize);
    buffer = buffer.slice(maxBatchSize);
    const currentSeq = seq;
    seq += 1;
    onBatch?.({ seq: currentSeq, keys: chunk });
    return true;
  }

  function flushAll() {
    while (buffer.length > 0) {
      flushChunk();
    }
  }

  function push(keyEvent) {
    if (!keyEvent || typeof keyEvent.k !== 'string') {
      return;
    }
    buffer.push(keyEvent);
    if (buffer.length >= maxBatchSize) {
      flushChunk();
    }
  }

  function start() {
    if (timerId !== null) {
      return;
    }
    timerId = setInterval(() => {
      flushChunk();
    }, intervalMs);
  }

  function stop({ flush = false } = {}) {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    if (flush) {
      flushAll();
    }
  }

  function reset() {
    stop({ flush: false });
    buffer = [];
    seq = 0;
  }

  return {
    push,
    flush: flushAll,
    start,
    stop,
    reset,
    pendingCount: () => buffer.length,
    nextSeq: () => seq,
  };
}

/**
 * React hook wrapping createKeystrokeBatcher.
 * Automatically starts the 200 ms interval while active and flushes final batch when done becomes true.
 *
 * @param {object} options
 * @param {(batch: {seq: number, keys: Array<{k: string, t: number}>}) => void} options.onBatch
 * @param {boolean} [options.active=true]
 * @param {boolean} [options.done=false]
 * @param {number} [options.intervalMs=200]
 * @param {number} [options.maxBatchSize=60]
 */
export function useKeystrokeBatcher({
  onBatch,
  active = true,
  done = false,
  intervalMs = BATCH_INTERVAL_MS,
  maxBatchSize = MAX_BATCH_SIZE,
} = {}) {
  const onBatchRef = useRef(onBatch);
  onBatchRef.current = onBatch;

  const batcherRef = useRef(null);
  if (!batcherRef.current) {
    batcherRef.current = createKeystrokeBatcher({
      onBatch: (batch) => onBatchRef.current?.(batch),
      intervalMs,
      maxBatchSize,
    });
  }

  useEffect(() => {
    const batcher = batcherRef.current;
    if (active && !done) {
      batcher.start();
      return () => batcher.stop({ flush: false });
    }
    if (done) {
      batcher.stop({ flush: true });
    } else {
      batcher.stop({ flush: false });
    }
    return undefined;
  }, [active, done]);

  useEffect(() => {
    return () => {
      batcherRef.current?.stop({ flush: false });
    };
  }, []);

  const pushKey = useCallback((keyEvent) => {
    batcherRef.current?.push(keyEvent);
  }, []);

  const flush = useCallback(() => {
    batcherRef.current?.flush();
  }, []);

  const reset = useCallback(() => {
    batcherRef.current?.reset();
  }, []);

  return { pushKey, flush, reset };
}

export default useKeystrokeBatcher;
