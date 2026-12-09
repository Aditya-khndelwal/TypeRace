import React from 'react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RaceRoom from './RaceRoom.jsx';

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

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

describe('RaceRoom (Stage 7.6)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('walks WAITING -> COUNTDOWN -> RUNNING -> FINISHED with host controls and server results', () => {
    const socket = createMockSocket();
    render(
      <MemoryRouter initialEntries={['/race/ROOM42']}>
        <RaceRoom
          roomId="ROOM42"
          socket={socket}
          currentUser={{ id: 'u1', name: 'Neha', isGuest: false }}
        />
      </MemoryRouter>
    );

    expect(socket.emitted).toContainEqual({
      event: 'room:join',
      payload: { code: 'ROOM42' },
    });

    // WAITING with host controls
    act(() => {
      socket.trigger('room:state', {
        code: 'ROOM42',
        status: 'WAITING',
        hostId: 'u1',
        mode: 'QUOTE',
        maxPlayers: 8,
        racers: [
          { userId: 'u1', name: 'Neha', pos: 0, wpm: 0, done: false },
          { userId: 'u2', name: 'Arjun', pos: 0, wpm: 0, done: false },
        ],
      });
    });
    expect(screen.getByTestId('room-code').textContent).toBe('ROOM42');
    expect(screen.getByRole('button', { name: /start race/i })).toBeInTheDocument();

    // Host clicks Start Race
    fireEvent.click(screen.getByRole('button', { name: /start race/i }));
    expect(socket.emitted).toContainEqual({ event: 'room:start', payload: undefined });

    // COUNTDOWN -> RUNNING
    const startAt = Date.now() + 400;
    act(() => {
      socket.trigger('room:state', {
        code: 'ROOM42',
        status: 'COUNTDOWN',
        startAt,
        hostId: 'u1',
        racers: [
          { userId: 'u1', name: 'Neha', pos: 0, wpm: 0, done: false },
          { userId: 'u2', name: 'Arjun', pos: 0, wpm: 0, done: false },
        ],
      });
      socket.trigger('race:start', {
        raceId: 'race-1',
        text: 'go',
        startAt,
      });
    });

    act(() => {
      vi.advanceTimersByTime(450);
      socket.trigger('room:state', {
        code: 'ROOM42',
        status: 'RUNNING',
        startAt,
        hostId: 'u1',
        racers: [
          { userId: 'u1', name: 'Neha', pos: 0, wpm: 0, done: false },
          { userId: 'u2', name: 'Arjun', pos: 0, wpm: 0, done: false },
        ],
      });
    });

    const textbox = screen.getByRole('textbox', { name: /typing area/i });
    fireEvent.keyDown(textbox, { key: 'g' });
    fireEvent.keyDown(textbox, { key: 'o' });

    // FINISHED renders Results
    act(() => {
      socket.trigger('room:state', {
        code: 'ROOM42',
        status: 'FINISHED',
        hostId: 'u1',
        racers: [
          { userId: 'u1', name: 'Neha', pos: 1, wpm: 70, done: true, place: 1 },
          { userId: 'u2', name: 'Arjun', pos: 0.8, wpm: 55, done: false },
        ],
      });
      socket.trigger('race:result', {
        userId: 'u1',
        name: 'Neha',
        place: 1,
        netWpm: 70,
        acc: 100,
        timeMs: 1700,
        flagged: false,
        reasons: [],
        verified: true,
        series: [{ second: 1, wpm: 70 }],
      });
    });

    expect(screen.getAllByText('70 WPM').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('verified-badge')).toBeInTheDocument();
    expect(screen.getByTestId('next-race-timer').textContent).toContain('8s');
  });

  it.each([
    ['?mode=CODE', 'CODE'],
    ['?mode=Hinglish', 'HINGLISH'],
    ['?mode=invalid', 'QUOTE'],
    ['', 'QUOTE'],
  ])('joins quick race with validated mode for query %s', (query, expectedMode) => {
    const socket = createMockSocket();
    render(
      <MemoryRouter initialEntries={[`/race/quick${query}`]}>
        <RaceRoom roomId="quick" socket={socket} />
      </MemoryRouter>
    );

    expect(socket.emitted).toContainEqual({
      event: 'room:quick',
      payload: { mode: expectedMode },
    });
  });
});
