import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRace } from './useRace.js';

function createMockSocket() {
  const listeners = new Map();
  const emitted = [];
  return {
    emitted,
    emit(event, payload) {
      emitted.push({ event, payload });
      if (event === 'time:ping') {
        const handlers = listeners.get('time:pong') || [];
        handlers.forEach((fn) => fn({ t0: payload.t0, serverNow: Date.now() }));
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
    trigger(event, payload) {
      const list = listeners.get(event) || [];
      list.forEach((fn) => fn(payload));
    },
  };
}

describe('useRace (Stage 7.2)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('tracks room:state, delays text reveal until startAt, merges progress, and sends batches/meta', () => {
    const socket = createMockSocket();
    const { result } = renderHook(() => useRace(socket));

    act(() => {
      socket.trigger('room:state', {
        code: 'ABC123',
        status: 'COUNTDOWN',
        startAt: Date.now() + 400,
        hostId: 'u1',
        racers: [
          { userId: 'u1', name: 'Neha', pos: 0, wpm: 0, done: false },
          { userId: 'u2', name: 'Arjun', pos: 0, wpm: 0, done: false },
        ],
      });
    });

    expect(result.current.code).toBe('ABC123');
    expect(result.current.status).toBe('COUNTDOWN');
    expect(result.current.racers).toHaveLength(2);

    // race:start arrives 400ms early -> text must stay hidden until startAt
    act(() => {
      socket.trigger('race:start', {
        raceId: 'r1',
        text: 'Hello world',
        startAt: Date.now() + 400,
      });
    });
    expect(result.current.raceId).toBe('r1');
    expect(result.current.text).toBe('');

    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(result.current.text).toBe('Hello world');

    // Progress updates merge cleanly
    act(() => {
      socket.trigger('race:progress', [{ userId: 'u1', pos: 0.5, wpm: 72, done: false }]);
    });
    expect(result.current.racers[0].wpm).toBe(72);
    expect(result.current.racers[0].pos).toBe(0.5);

    // Key batches and meta events emit with raceId
    act(() => {
      result.current.sendKeys({ seq: 0, keys: [{ k: 'H', t: 150 }] });
      result.current.sendMeta({ type: 'blur', t: 200 });
    });
    expect(socket.emitted).toContainEqual({
      event: 'race:keys',
      payload: { raceId: 'r1', seq: 0, keys: [{ k: 'H', t: 150 }] },
    });
    expect(socket.emitted).toContainEqual({
      event: 'race:meta',
      payload: { raceId: 'r1', type: 'blur', t: 200 },
    });

    // Result updates state
    act(() => {
      socket.trigger('race:result', {
        userId: 'u1',
        place: 1,
        netWpm: 68,
        acc: 96.2,
        timeMs: 40600,
        flagged: false,
        reasons: [],
        verified: true,
        series: [{ second: 1, wpm: 60 }],
      });
    });
    expect(result.current.result.netWpm).toBe(68);
    expect(result.current.result.verified).toBe(true);
  });
});
