import React from 'react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App.jsx';
import { useAuthStore } from '../store/authStore.js';

vi.mock('../api/client.js', () => ({
  extractErrorMessage: (err, fallback) => err?.message || fallback,
  loginUser: vi.fn(async () => ({
    accessToken: 'tok-racer',
    user: { id: 'u1', username: 'neha', role: 'RACER', isGuest: false },
  })),
  registerUser: vi.fn(async () => ({
    accessToken: 'tok-reg',
    user: { id: 'u2', username: 'newracer', role: 'RACER', isGuest: false },
  })),
  loginGuest: vi.fn(async () => ({
    accessToken: 'tok-guest',
    guest: { userId: 'guest_1', name: 'Guest_1' },
  })),
  createPrivateRoom: vi.fn(async () => ({ code: 'AB12CD', mode: 'QUOTE', maxPlayers: 4 })),
  fetchTexts: vi.fn(async () => ({
    items: [
      {
        _id: 'txt1',
        body: 'Consistent practice at a steady rhythm always beats frantic bursts of speed followed by mistakes.',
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
    isNewPersonalBest: false,
    series: [{ second: 1, wpm: 70 }],
  })),
}));

describe('Stage 5 App Shell, Auth, Home, CreateRoom, Practice', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  it('renders Home with Quick Race, Join Private Room, and Practice links', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByText(/Multiplayer/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Quick Race/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Room code/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Solo Practice/i })).toBeInTheDocument();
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

    fireEvent.click(screen.getByRole('button', { name: /Create Room/i }));

    await waitFor(() => {
      expect(screen.getByText('AB12CD')).toBeInTheDocument();
    });
  });

  it('renders Practice page and loads active text', async () => {
    render(
      <MemoryRouter initialEntries={['/practice']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Solo Practice/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Typing area/i)).toBeInTheDocument();
    });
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
