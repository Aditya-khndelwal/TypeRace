import React from 'react';
import '@testing-library/jest-dom';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ReplayPlayer, { reconstructReplayAt } from './ReplayPlayer.jsx';

describe('ReplayPlayer', () => {
  const sampleReplay = {
    text: 'ab',
    keys: [
      { k: 'a', t: 100 },
      { k: 'x', t: 200 },
      { k: 'Backspace', t: 300 },
      { k: 'b', t: 400 },
    ],
  };

  it('reconstructs typed text at any timestamp including backspaces', () => {
    expect(reconstructReplayAt(sampleReplay.keys, 250).typed).toBe('ax');
    expect(reconstructReplayAt(sampleReplay.keys, 350).typed).toBe('a');
    expect(reconstructReplayAt(sampleReplay.keys, 400).typed).toBe('ab');
  });

  it('renders Play, speed controls, and interactive timeline scrubber', () => {
    render(<ReplayPlayer replay={sampleReplay} />);
    const slider = screen.getByRole('slider', { name: 'Timeline' });
    const output = screen.getByLabelText('Reconstructed typing');

    fireEvent.change(slider, { target: { value: '250' } });
    expect(output).toHaveTextContent('ax');

    fireEvent.change(slider, { target: { value: '400' } });
    expect(output).toHaveTextContent('ab');

    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2x' })).toBeInTheDocument();
  });
});
