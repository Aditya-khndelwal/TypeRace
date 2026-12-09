import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import TypingArea from './TypingArea.jsx';

describe('TypingArea (Stage 4.1)', () => {
  it('renders per-character spans with correct, pending, and error classes', () => {
    const text = 'abc';
    const charStates = ['correct', 'error', 'pending'];

    render(<TypingArea text={text} charStates={charStates} cursorIndex={1} />);

    const textbox = screen.getByRole('textbox', { name: /typing area/i });
    const spans = textbox.querySelectorAll('span[data-status]');

    expect(spans).toHaveLength(3);
    expect(spans[0].textContent).toBe('a');
    expect(spans[0].dataset.status).toBe('correct');
    expect(spans[0].className).toContain('text-correct');

    expect(spans[1].textContent).toBe('b');
    expect(spans[1].dataset.status).toBe('error');
    expect(spans[1].className).toContain('text-error');
    expect(spans[1].className).toContain('underline');

    expect(spans[2].textContent).toBe('c');
    expect(spans[2].dataset.status).toBe('pending');
    expect(spans[2].className).toContain('text-pending');
  });

  it('renders a CSS-transform caret and 3-line monospace viewport', () => {
    render(<TypingArea text="hello world" charStates={[]} cursorIndex={0} fontSize={24} />);

    const caret = screen.getByTestId('typing-caret');
    expect(caret.style.transform).toContain('translate3d(');
    expect(caret.className).toContain('bg-accent');

    const textbox = screen.getByRole('textbox', { name: /typing area/i });
    const viewport = textbox.querySelector('.font-mono');
    expect(viewport).not.toBeNull();
    expect(viewport.style.fontSize).toBe('24px');
    // 3 visible lines at 1.6x line-height (round(24*1.6)=38 * 3 = 114px)
    expect(viewport.style.height).toBe('114px');
  });
});
