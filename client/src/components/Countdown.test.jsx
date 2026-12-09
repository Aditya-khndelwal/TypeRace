import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCountdownLabel } from '../hooks/useClockSync.js';
import Countdown from './Countdown.jsx';

describe('Countdown (Stage 7.3)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('derives 3-2-1-GO from serverNow() vs startAt and fires onGo at startAt', () => {
    expect(getCountdownLabel(2500)).toBe('3');
    expect(getCountdownLabel(1200)).toBe('2');
    expect(getCountdownLabel(100)).toBe('1');
    expect(getCountdownLabel(0)).toBe('GO');
    expect(getCountdownLabel(-800)).toBeNull();

    let serverTime = 1_000_000;
    const serverNow = () => serverTime;
    const startAt = serverTime + 2500;
    const onGo = vi.fn();

    render(<Countdown startAt={startAt} serverNow={serverNow} active onGo={onGo} />);
    expect(screen.getByTestId('countdown-label').textContent).toBe('3');
    expect(onGo).not.toHaveBeenCalled();

    act(() => {
      serverTime += 2500;
      vi.advanceTimersByTime(50);
    });

    expect(screen.getByTestId('countdown-label').textContent).toBe('GO');
    expect(onGo).toHaveBeenCalledTimes(1);
  });
});
