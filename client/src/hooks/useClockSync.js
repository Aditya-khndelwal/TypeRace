import { useCallback, useEffect, useRef, useState } from 'react';

export const DEFAULT_PING_COUNT = 5;
export const DEFAULT_PING_INTERVAL_MS = 120;

/**
 * Compute the median of a numeric array.
 * For even lengths, averages the two middle values.
 */
export function computeMedian(values) {
  if (!Array.isArray(values) || values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Compute RTT and clock offset from a single time:pong sample.
 * Formula: offset = serverNow - (t0 + rtt / 2)
 */
export function computeClockSample({ t0, t1, serverNow }) {
  const rtt = Math.max(0, t1 - t0);
  const offset = serverNow - (t0 + rtt / 2);
  return { rtt, offset };
}

/**
 * Synchronizes local clock against the Socket.io server using 5 time:ping/time:pong
 * exchanges, keeping the median offset and exposing serverNow().
 *
 * @param {object|null} socket - Socket.io client (or compatible EventEmitter)
 * @param {object} [options]
 * @param {number} [options.pingCount=5]
 * @param {number} [options.pingIntervalMs=120]
 * @param {() => number} [options.nowFn=Date.now]
 */
export function useClockSync(socket, options = {}) {
  const {
    pingCount = DEFAULT_PING_COUNT,
    pingIntervalMs = DEFAULT_PING_INTERVAL_MS,
    nowFn = Date.now,
  } = options;

  const [offset, setOffset] = useState(0);
  const [rtt, setRtt] = useState(0);
  const [synced, setSynced] = useState(false);

  const offsetRef = useRef(0);
  const samplesRef = useRef([]);
  const nowFnRef = useRef(nowFn);
  nowFnRef.current = nowFn;

  const sync = useCallback(() => {
    if (!socket || typeof socket.emit !== 'function') {
      return undefined;
    }

    samplesRef.current = [];
    setSynced(false);

    let sent = 0;
    let timerId = null;

    const sendPing = () => {
      if (sent >= pingCount) {
        if (timerId) {
          clearInterval(timerId);
          timerId = null;
        }
        return;
      }
      sent += 1;
      socket.emit('time:ping', { t0: nowFnRef.current() });
    };

    sendPing();
    if (pingCount > 1) {
      timerId = setInterval(sendPing, pingIntervalMs);
    }

    return () => {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    };
  }, [socket, pingCount, pingIntervalMs]);

  useEffect(() => {
    if (!socket || typeof socket.on !== 'function') {
      return undefined;
    }

    const handlePong = (payload) => {
      if (!payload || typeof payload.t0 !== 'number' || typeof payload.serverNow !== 'number') {
        return;
      }

      const t1 = nowFnRef.current();
      const sample = computeClockSample({
        t0: payload.t0,
        t1,
        serverNow: payload.serverNow,
      });

      samplesRef.current = [...samplesRef.current, sample];
      const medianOffset = computeMedian(samplesRef.current.map((s) => s.offset));
      const medianRtt = computeMedian(samplesRef.current.map((s) => s.rtt));

      offsetRef.current = medianOffset;
      setOffset(medianOffset);
      setRtt(medianRtt);

      if (samplesRef.current.length >= pingCount) {
        setSynced(true);
      }
    };

    socket.on('time:pong', handlePong);
    const stopPings = sync();

    return () => {
      socket.off?.('time:pong', handlePong);
      stopPings?.();
    };
  }, [socket, pingCount, sync]);

  const serverNow = useCallback(() => {
    return nowFnRef.current() + offsetRef.current;
  }, []);

  return {
    offset,
    rtt,
    synced,
    serverNow,
    resync: sync,
  };
}

export function getCountdownLabel(remainingMs, goDisplayMs = 650) {
  if (typeof remainingMs !== 'number' || Number.isNaN(remainingMs)) {
    return null;
  }
  if (remainingMs > 0) {
    const sec = Math.ceil(remainingMs / 1000);
    return String(Math.min(5, Math.max(1, sec)));
  }
  if (remainingMs > -goDisplayMs) {
    return 'GO';
  }
  return null;
}

export default useClockSync;
