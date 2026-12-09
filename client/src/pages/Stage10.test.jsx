import React from 'react';
import '@testing-library/jest-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App.jsx';
import { fetchReplay, submitText } from '../api/client.js';
import { useAuthStore } from '../store/authStore.js';

vi.mock('../api/client.js', () => ({
  fetchLiveRacers: vi.fn(async () => 0),
  extractErrorMessage: (err, fallback) => err?.message || fallback,
  fetchUserStats: vi.fn(async () => ({
    user: { id: 'u1', username: 'neha', role: 'RACER', createdAt: '2026-01-01T00:00:00Z' },
    kpis: { races: 12, avgWpm: 68, bestWpm: 82, avgAcc: 96.2 },
    trendSeries: [{ raceId: 'r1', date: '2026-01-02T00:00:00Z', netWpm: 68, acc: 96.2 }],
    recentRaces: [
      { raceId: 'r1', mode: 'QUOTE', place: 1, netWpm: 68, acc: 96.2, dnf: false, flagged: false },
    ],
  })),
  fetchWeakKeys: vi.fn(async () => ({
    keys: [{ key: 'q', presses: 50, errors: 6, errorRate: 12 }],
  })),
  fetchLeaderboard: vi.fn(async () => ({
    items: [{ rank: 1, userId: 'u1', username: 'neha', netWpm: 82, acc: 97.5, races: 12 }],
    myRank: { rank: 1, username: 'neha', netWpm: 82, acc: 97.5 },
  })),
  submitText: vi.fn(async () => ({ _id: 't1', status: 'PENDING' })),
  fetchAdminMetrics: vi.fn(async () => ({ liveRooms: 2, activeRaces: 1, totalRacers: 5 })),
  fetchAdminFlags: vi.fn(async () => ({
    items: [{ _id: 'f1', userId: { _id: 'u2', username: 'bot' }, raceId: { _id: 'r2' }, reasons: ['SPEED_CEILING'], status: 'OPEN' }],
  })),
  fetchAdminTexts: vi.fn(async () => ({ items: [] })),
  fetchAdminUsers: vi.fn(async () => ({ items: [] })),
  updateAdminFlag: vi.fn(async () => ({})),
  updateAdminText: vi.fn(async () => ({})),
  updateAdminUser: vi.fn(async () => ({})),
  fetchReplay: vi.fn(async () => ({ text: 'ab', keys: [{ k: 'a', t: 100 }, { k: 'x', t: 200 }, { k: 'Backspace', t: 300 }, { k: 'b', t: 400 }] })),
  fetchTexts: vi.fn(async () => ({
    items: [
      {
        _id: 'txt1',
        body: 'ab',
        mode: 'QUOTE',
        topRun: { raceId: 'r2', userId: 'u2', wpm: 75 },
      },
    ],
  })),
  submitPracticeResult: vi.fn(async () => ({})),
}));

describe('Stage 10 Profile, KeyHeatmap, Leaderboard, SubmitText, Admin, Ghost Practice', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  it('renders Profile with KPIs and KeyHeatmap', async () => {
    useAuthStore.getState().setAuth({
      token: 'tok',
      user: { id: 'u1', username: 'neha', role: 'RACER', isGuest: false },
    });

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('82')).toBeInTheDocument();
      expect(screen.getByText('Key Accuracy Heatmap')).toBeInTheDocument();
      expect(screen.getByTestId('heatmap-key-q')).toBeInTheDocument();
    });
  });

  it('renders Leaderboard with ranked list and pinned myRank banner', async () => {
    render(
      <MemoryRouter initialEntries={['/leaderboard']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId('my-rank-banner')).toBeInTheDocument();
      expect(screen.getByText(/82 WPM/i)).toBeInTheDocument();
    });
  });

  it('renders SubmitText and submits a valid paragraph', async () => {
    useAuthStore.getState().setAuth({
      token: 'tok',
      user: { id: 'u1', username: 'neha', role: 'RACER', isGuest: false },
    });

    render(
      <MemoryRouter initialEntries={['/submit-text']}>
        <AppRoutes />
      </MemoryRouter>
    );

    const textarea = screen.getByLabelText(/Paragraph Text/i);
    submitText.mockClear();
    fireEvent.change(textarea, { target: { value: 'Too short.' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Text/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('between 80 and 400');
    expect(submitText).not.toHaveBeenCalled();

    fireEvent.change(textarea, {
      target: {
        value:
          'Consistent practice at a steady rhythm always beats frantic bursts of speed followed by mistakes.',
      },
    });
    expect(screen.getByRole('region', { name: 'Text preview' })).toHaveTextContent('Consistent practice');
    fireEvent.click(screen.getByRole('button', { name: /Submit Text/i }));

    await waitFor(() => {
      expect(screen.getByText(/PENDING admin approval/i)).toBeInTheDocument();
    });
  });

  it('renders Admin console with metrics and OPEN flags', async () => {
    useAuthStore.getState().setAuth({
      token: 'tok-admin',
      user: { id: 'a1', username: 'admin', role: 'ADMIN', isGuest: false },
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Admin Console')).toBeInTheDocument();
      expect(screen.getByText('SPEED_CEILING')).toBeInTheDocument();
    });
  });

  it('redirects non-admin racers away from admin', async () => {
    useAuthStore.getState().setAuth({
      token: 'tok', user: { id: 'u1', username: 'neha', role: 'RACER' },
    });
    render(<MemoryRouter initialEntries={['/admin']}><AppRoutes /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: /Multiplayer Typing Arena/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Admin Console/i })).not.toBeInTheDocument();
  });

  it('scrubs admin playback and applies recorded backspaces', async () => {
    useAuthStore.getState().setAuth({
      token: 'tok-admin', user: { id: 'a1', username: 'admin', role: 'ADMIN' },
    });
    render(<MemoryRouter initialEntries={['/admin']}><AppRoutes /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Replay' }));
    const timeline = await screen.findByRole('slider', { name: 'Timeline' });
    const output = screen.getByLabelText('Reconstructed typing');
    fireEvent.change(timeline, { target: { value: '250' } });
    expect(output).toHaveTextContent('ax');
    fireEvent.change(timeline, { target: { value: '350' } });
    expect(output).toHaveTextContent(/^a$/);
    fireEvent.change(timeline, { target: { value: '400' } });
    expect(output).toHaveTextContent(/^ab$/);
  });

  it('loads the selected ghost from the replay API and advances using its event offsets', async () => {
    useAuthStore.getState().setAuth({
      token: 'tok', user: { id: 'u1', username: 'neha', role: 'RACER' },
    });
    fetchReplay.mockClear();
    render(<MemoryRouter initialEntries={['/practice']}><AppRoutes /></MemoryRouter>);
    const selector = await screen.findByLabelText('Ghost');
    fireEvent.change(selector, { target: { value: 'top' } });
    expect(await screen.findByText(/Top Run \(Ghost\)/i)).toBeInTheDocument();
    expect(fetchReplay).toHaveBeenCalledWith('r2', 'u2');
    const input = screen.getByLabelText(/Typing area/i);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(500);
    try {
      fireEvent.keyDown(input, { key: 'a' });
      clock.mockReturnValue(950);
      await act(async () => new Promise((resolve) => setTimeout(resolve, 80)));
      expect(screen.getByText(/Top Run \(Ghost\)/i).closest('[data-testid^="track-lane-"]')).toHaveTextContent('75 WPM');
    } finally {
      clock.mockRestore();
    }
  });
});
