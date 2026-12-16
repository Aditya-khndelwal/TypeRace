import React from 'react';
import '@testing-library/jest-dom';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from '../pages/Home.jsx';
import Layout from './Layout.jsx';
import Track from './Track.jsx';

vi.mock('../api/client.js', () => ({
  extractErrorMessage: (err, fallback) => err?.message || fallback,
  fetchLeaderboard: vi.fn(async () => ({ items: [] })),
  fetchLiveRacers: vi.fn(async () => 2),
  loginGuest: vi.fn(async () => ({})),
}));

describe('Motorsport Garage, ShortcutsModal, Mobile Nav, and Highway Track', () => {
  it('cycles through the 3 cars in the Home garage preview', () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    );

    expect(screen.getAllByLabelText('01 APEX GT').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    expect(screen.getAllByLabelText('02 VECTOR R').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Next car' }));
    expect(screen.getAllByLabelText('03 RALLY X').length).toBeGreaterThanOrEqual(1);
  });

  it('opens Keyboard Shortcuts modal and toggles mobile navigation drawer in Layout', () => {
    render(
      <MemoryRouter>
        <Layout>
          <div>Content</div>
        </Layout>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close shortcuts' }));
    expect(screen.queryByRole('dialog', { name: 'Keyboard shortcuts' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Toggle navigation menu' }));
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeInTheDocument();
  });

  it('renders Track night-highway HUD and hides perspective arena when reducedMotion is true', () => {
    const racers = [
      { userId: 'u1', name: 'Neha', pos: 0.5, wpm: 72, done: false },
      { userId: 'u2', name: 'Arjun', pos: 0.25, wpm: 60, done: false },
    ];
    const { rerender } = render(
      <Track racers={racers} currentUserId="u1" reducedMotion={false} />
    );
    expect(screen.getByText('Position')).toBeInTheDocument();

    rerender(<Track racers={racers} currentUserId="u1" reducedMotion />);
    expect(screen.queryByText('Position')).not.toBeInTheDocument();
    expect(screen.getByTestId('track-lane-u1')).toBeInTheDocument();
  });
});
