import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import Track from './Track.jsx';

describe('Track (Stage 7.4)', () => {
  it('renders up to 8 lanes, highlights own lane, and renders translucent ghost car', () => {
    const racers = Array.from({ length: 8 }, (_, idx) => ({
      userId: `u${idx + 1}`,
      name: `Racer ${idx + 1}`,
      pos: (idx + 1) * 0.1,
      wpm: 50 + idx * 5,
      done: idx === 0,
      place: idx === 0 ? 1 : undefined,
    }));

    render(
      <Track
        racers={racers}
        currentUserId="u2"
        ghost={{ userId: 'ghost-1', name: 'Best Run', pos: 0.5, wpm: 80 }}
      />
    );

    const ownLane = screen.getByTestId('track-lane-u2');
    expect(ownLane.dataset.own).toBe('true');
    expect(ownLane.className).toContain('border-accent');

    const ghostLane = screen.getByTestId('track-lane-ghost-1');
    expect(ghostLane.dataset.ghost).toBe('true');
    expect(ghostLane.className).toContain('opacity-65');

    const ghostCar = screen.getByTestId('track-car-ghost-1');
    expect(ghostCar.className).toContain('opacity-60');
  });
});
