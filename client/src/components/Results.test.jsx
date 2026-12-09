import React from 'react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Results from './Results.jsx';

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

describe('Results (Stage 7.5)', () => {
  it('renders results table with medals, verified/flagged badges, PB confetti, guest prompt, and chart', () => {
    const myResult = {
      userId: 'u1',
      name: 'Neha',
      place: 1,
      netWpm: 68,
      acc: 96.2,
      timeMs: 40600,
      flagged: false,
      reasons: [],
      verified: true,
      series: [
        { second: 1, wpm: 55 },
        { second: 2, wpm: 68 },
      ],
    };

    const botResult = {
      userId: 'u2',
      name: 'Arjun',
      place: 2,
      netWpm: 380,
      acc: 100,
      timeMs: 7200,
      flagged: true,
      reasons: ['SPEED_CEILING'],
      verified: true,
    };

    render(
      <Results
        result={myResult}
        results={[myResult, botResult]}
        isGuest
        isPersonalBest
        nextRaceInSec={6}
      />
    );

    expect(screen.getByText('🥇')).toBeInTheDocument();
    expect(screen.getByText('68 WPM')).toBeInTheDocument();
    expect(screen.getByText('96.2%')).toBeInTheDocument();
    expect(screen.getByTestId('verified-badge')).toBeInTheDocument();
    expect(screen.getByTestId('flagged-badge').textContent).toContain('SPEED_CEILING');
    expect(screen.getByTestId('pb-confetti')).toBeInTheDocument();
    expect(screen.getByTestId('guest-signup-prompt')).toBeInTheDocument();
    expect(screen.getByTestId('next-race-timer').textContent).toContain('6s');
    expect(screen.getByTestId('wpm-series-chart')).toBeInTheDocument();
  });
});
