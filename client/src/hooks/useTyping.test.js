import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useTyping } from './useTyping.js';

function keyEvent(key, extra = {}) {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    isComposing: false,
    preventDefault: vi.fn(),
    ...extra,
  };
}

describe('useTyping (Stage 4.2)', () => {
  it('handles normal typing, error-stop mode, backspace, and completion', () => {
    const onFinish = vi.fn();
    const { result } = renderHook(() => useTyping('ab', { startTimestamp: 100, onFinish }));

    // Type 'a' (correct)
    act(() => {
      result.current.handleKeyDown(keyEvent('a'));
    });
    expect(result.current.state.cursorIndex).toBe(1);
    expect(result.current.state.charStates).toEqual(['correct', 'pending']);
    expect(result.current.done).toBe(false);

    // Type 'x' (wrong, expected 'b') -> error-stop mode
    act(() => {
      result.current.handleKeyDown(keyEvent('x'));
    });
    expect(result.current.state.cursorIndex).toBe(1);
    expect(result.current.state.hasError).toBe(true);
    expect(result.current.state.charStates).toEqual(['correct', 'error']);

    // Pressing another character while in error-stop mode is ignored
    act(() => {
      result.current.handleKeyDown(keyEvent('b'));
    });
    expect(result.current.state.cursorIndex).toBe(1);
    expect(result.current.keys).toHaveLength(2);

    // Backspace clears the error
    act(() => {
      result.current.handleKeyDown(keyEvent('Backspace'));
    });
    expect(result.current.state.hasError).toBe(false);
    expect(result.current.state.charStates).toEqual(['correct', 'pending']);

    // Now type 'b' -> completes
    act(() => {
      result.current.handleKeyDown(keyEvent('b'));
    });
    expect(result.current.done).toBe(true);
    expect(result.current.state.cursorIndex).toBe(2);
    expect(result.current.state.correctKeystrokes).toBe(2);
    expect(result.current.state.totalKeystrokes).toBe(3);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(result.current.keys.map((ev) => ev.k)).toEqual(['a', 'x', 'Backspace', 'b']);
  });

  it('ignores modifier keys and handles IME composition safely', () => {
    const { result } = renderHook(() => useTyping('hi', { startTimestamp: 0 }));

    act(() => {
      result.current.handleKeyDown(keyEvent('Shift'));
      result.current.handleKeyDown(keyEvent('a', { ctrlKey: true }));
    });
    expect(result.current.keys).toHaveLength(0);

    // During IME composition, keydown is ignored
    act(() => {
      result.current.handleCompositionStart();
      result.current.handleKeyDown(keyEvent('h'));
    });
    expect(result.current.keys).toHaveLength(0);

    // Composition end processes composed text
    act(() => {
      result.current.handleCompositionEnd({ data: 'hi' });
    });
    expect(result.current.done).toBe(true);
    expect(result.current.keys.map((ev) => ev.k)).toEqual(['h', 'i']);
  });

  it('blocks paste and reports paste, blur, and focus integrity events (Stage 4.3)', () => {
    const onIntegrityEvent = vi.fn();
    const { result } = renderHook(() =>
      useTyping('hello', { startTimestamp: 100, onIntegrityEvent })
    );

    const pasteEv = { preventDefault: vi.fn() };
    act(() => {
      result.current.handlePaste(pasteEv);
    });
    expect(pasteEv.preventDefault).toHaveBeenCalledTimes(1);
    expect(onIntegrityEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'paste', t: expect.any(Number) })
    );

    act(() => {
      window.dispatchEvent(new Event('blur'));
      window.dispatchEvent(new Event('focus'));
    });

    expect(onIntegrityEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'blur', t: expect.any(Number) })
    );
    expect(onIntegrityEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'focus', t: expect.any(Number) })
    );
    expect(result.current.integrityEvents.map((e) => e.type)).toEqual(['paste', 'blur', 'focus']);
  });
});
