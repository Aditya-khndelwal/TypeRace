import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useClockSync } from './useClockSync.js';

function createFakeSocket(serverClockFn, rttMs = 20) {
  const listeners = new Map();
  return {
    emit(event, payload) {
      if (event === 'time:ping') {
        const pongPayload = {
          t0: payload.t0,
          serverNow: serverClockFn() + rttMs / 2,
        };
        setTimeout(() => {
          const handlers = listeners.get('time:pong') || [];
          handlers.forEach((fn) => fn(pongPayload));
        }, rttMs);
      }
    },
    on(event, fn) {
      const list = listeners.get(event) || [];
      listeners.set(event, [...list, fn]);
    },
    off(event, fn) {
      const list = listeners.get(event) || [];
      listeners.set(
        event,
        list.filter((item) => item !== fn)
      );
    },
  };
}

describe('useClockSync (Stage 7.1)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('computes accurate median offset and serverNow() even when client clock is 5 minutes off', () => {
    const FIVE_MIN_MS = 5 * 60 * 1000;
    const BASE_SERVER_TIME = 1_700_000_000_000;
    vi.setSystemTime(BASE_SERVER_TIME);

    // Client clock is 5 minutes behind the server
    const clientNowFn = () => Date.now() - FIVE_MIN_MS;
    const socket = createFakeSocket(() => Date.now(), 20);

    const { result } = renderHook(() =>
      useClockSync(socket, { pingCount: 5, pingIntervalMs: 100, nowFn: clientNowFn })
    );

    // Advance timers enough for 5 pings + 20ms RTT each
    act(() => {
      vi.advanceTimersByTime(600);
    });

    expect(result.current.synced).toBe(true);
    expect(result.current.offset).toBe(FIVE_MIN_MS);
    expect(result.current.rtt).toBe(20);
    expect(result.current.serverNow()).toBe(Date.now());
  });
});
