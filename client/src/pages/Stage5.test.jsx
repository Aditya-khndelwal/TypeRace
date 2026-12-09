import React from 'react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App.jsx';
import { loginUser, submitPracticeResult } from '../api/client.js';
import { useAuthStore } from '../store/authStore.js';

vi.mock('../api/client.js', () => ({
  extractErrorMessage: (err, fallback) => err?.message || fallback,
  loginUser: vi.fn(async () => ({
    token: 'tok-racer',
    user: { id: 'u1', username: 'neha', role: 'RACER', isGuest: false },
  })),
  registerUser: vi.fn(async () => ({
    token: 'tok-reg',
    user: { id: 'u2', username: 'newracer', role: 'RACER', isGuest: false },
  })),
  loginGuest: vi.fn(async () => ({
    token: 'tok-guest',
    user: { id: 'guest_1', name: 'Guest_1', role: 'GUEST', isGuest: true },
  })),
  fetchLeaderboard: vi.fn(async () => ({ items: [{ rank: 1, username: 'neha', netWpm: 80 }] })),
  fetchLiveRacers: vi.fn(async () => 3),
  createPrivateRoom: vi.fn(async () => ({ code: 'AB12CD', mode: 'QUOTE', maxPlayers: 4 })),
  fetchTexts: vi.fn(async () => ({
    items: [
      {
        _id: 'txt1',
        body: 'abc',
        mode: 'QUOTE',
      },
    ],
  })),
  submitPracticeResult: vi.fn(async () => ({
    netWpm: 70,
    grossWpm: 72,
    accuracy: 98,
    finishT: 15000,
    flagged: false,
    verified: true,
    isNewPersonalBest: false,
    series: [{ second: 1, wpm: 70 }],
  })),
}));


if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

describe('Stage 5 App Shell, Auth, Home, CreateRoom, Practice', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  it('renders Home with room links, daily standings and the live racer count', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByText(/Multiplayer/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Quick Race/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Room code/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Solo Practice/i })).toBeInTheDocument();
    expect(await screen.findByText('3 racers online')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '#1 neha' })).toHaveAttribute('href', '/u/neha');
  });

  it('allows guest login from Login page and updates authStore', async () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AppRoutes />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Play as Guest/i }));

    await waitFor(() => {
      expect(useAuthStore.getState().token).toBe('tok-guest');
      expect(useAuthStore.getState().user?.isGuest).toBe(true);
    });
  });

  it('allows authenticated racer to create a private room on /create-room', async () => {
    useAuthStore.getState().setAuth({
      token: 'tok-racer',
      user: { id: 'u1', username: 'neha', role: 'RACER', isGuest: false },
    });

    render(
      <MemoryRouter initialEntries={['/create-room']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const writeText = vi.fn(async () => {});
    const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    fireEvent.click(screen.getByRole('button', { name: /Create Room/i }));

    await waitFor(() => {
      expect(screen.getByText('AB12CD')).toBeInTheDocument();
    });
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Copy invite link' }));
      expect(await screen.findByText('Invite link copied.')).toBeInTheDocument();
      expect(writeText).toHaveBeenCalledWith(window.location.origin + '/race/AB12CD');
    } finally {
      if (original) Object.defineProperty(navigator, 'clipboard', original);
      else delete navigator.clipboard;
    }
  });

  it('requires an account for practice and shows inline validation before calling login', () => {
    loginUser.mockClear();
    render(
      <MemoryRouter initialEntries={['/practice']}>
        <AppRoutes />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Play as Guest/i })).not.toBeInTheDocument();
    expect(loginUser).not.toHaveBeenCalled();
  });

  it('submits raw practice keys only and shows the verified server result', async () => {
    useAuthStore.getState().setAuth({
      token: 'tok-racer',
      user: { id: 'u1', username: 'neha', role: 'RACER', isGuest: false },
    });
    render(
      <MemoryRouter initialEntries={['/practice']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const input = await screen.findByLabelText(/Typing area/i);
    for (const key of 'abc') fireEvent.keyDown(input, { key });
    expect(submitPracticeResult).toHaveBeenCalledTimes(1);
    expect(submitPracticeResult).toHaveBeenCalledWith({
      textId: 'txt1',
      keys: [...'abc'].map((k) => ({ k, t: expect.any(Number) })),
    });
    expect(await screen.findByTestId('verified-badge')).toBeInTheDocument();
  });

  it('mounts /typing-lab route from handoffs/REQUESTS.md', () => {
    render(
      <MemoryRouter initialEntries={['/typing-lab']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByText(/Typing Lab/i)).toBeInTheDocument();
  });
});
