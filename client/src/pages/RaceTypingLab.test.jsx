import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { computeLocalReadout } from '../hooks/useTyping.js';
import RaceTypingLab from './RaceTypingLab.jsx';

describe('RaceTypingLab (Stage 4.5)', () => {
  it('computes display-only WPM and accuracy without sending network requests', () => {
    const readout = computeLocalReadout({
      cursorIndex: 230,
      correctKeystrokes: 230,
      totalKeystrokes: 239,
      uncorrectedErrors: 0,
      elapsedMs: 40600,
    });

    expect(readout.wpm).toBe(68);
    expect(readout.accuracy).toBe(96.2);
  });

  it('allows typing, handles error-stop + backspace, and restarts cleanly', () => {
    render(<RaceTypingLab />);

    const textbox = screen.getByRole('textbox', { name: /typing area/i });

    fireEvent.keyDown(textbox, { key: 'T' });
    expect(screen.getByTestId('live-progress').textContent).not.toBe('0%');

    // Wrong second char triggers error-stop
    fireEvent.keyDown(textbox, { key: '~' });
    expect(screen.getByTestId('live-accuracy').textContent).toBe('50%');

    // Backspace clears error, Restart resets progress
    fireEvent.keyDown(textbox, { key: 'Backspace' });
    fireEvent.click(screen.getByRole('button', { name: /restart/i }));
    expect(screen.getByTestId('live-progress').textContent).toBe('0%');
    expect(screen.getByTestId('live-accuracy').textContent).toBe('100%');
  });
});
