import React, { forwardRef, memo, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';

const STATUS_CLASS = {
  correct: 'text-correct',
  pending: 'text-pending',
  error: 'text-error underline decoration-error decoration-2 underline-offset-4',
};

const CharSpan = memo(function CharSpan({ char, status, isCurrent, registerRef }) {
  const refCallback = useCallback(
    (node) => {
      registerRef(node);
    },
    [registerRef]
  );

  return (
    <span
      ref={refCallback}
      data-status={status}
      data-current={isCurrent ? 'true' : undefined}
      className={STATUS_CLASS[status] || STATUS_CLASS.pending}
    >
      {char}
    </span>
  );
});

const LINE_HEIGHT_RATIO = 1.6;
const VISIBLE_LINES = 3;

export const TypingArea = forwardRef(function TypingArea(
  {
    text = '',
    charStates = [],
    cursorIndex = 0,
    disabled = false,
    fontSize = 24,
    onKeyDown,
    onPaste,
    onCompositionStart,
    onCompositionEnd,
    onFocus,
    onBlur,
    className = '',
  },
  ref
) {
  const containerRef = useRef(null);
  const contentRef = useRef(null);
  const charNodesRef = useRef(new Map());
  const [isFocused, setIsFocused] = useState(false);
  const [caretPos, setCaretPos] = useState({ x: 0, y: 0, height: fontSize * LINE_HEIGHT_RATIO });
  const [scrollOffset, setScrollOffset] = useState(0);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        containerRef.current?.focus();
      },
      blur: () => {
        containerRef.current?.blur();
      },
    }),
    []
  );

  const clampedFontSize = Math.min(30, Math.max(20, Number(fontSize) || 24));
  const lineHeightPx = Math.round(clampedFontSize * LINE_HEIGHT_RATIO);
  const viewportHeightPx = lineHeightPx * VISIBLE_LINES;

  const chars = useMemo(() => Array.from(text), [text]);

  const registerCallbacks = useMemo(() => {
    return chars.map((_, idx) => (node) => {
      if (node) {
        charNodesRef.current.set(idx, node);
      } else {
        charNodesRef.current.delete(idx);
      }
    });
  }, [chars]);

  useLayoutEffect(() => {
    const safeIdx = Math.min(Math.max(0, cursorIndex), Math.max(0, chars.length - 1));
    const targetNode = charNodesRef.current.get(safeIdx);
    if (!targetNode) {
      setCaretPos({ x: 0, y: 0, height: lineHeightPx });
      setScrollOffset(0);
      return;
    }

    const isAtEnd = cursorIndex >= chars.length && chars.length > 0;
    const x = isAtEnd ? targetNode.offsetLeft + targetNode.offsetWidth : targetNode.offsetLeft;
    const y = targetNode.offsetTop;
    const height = targetNode.offsetHeight || lineHeightPx;

    setCaretPos({ x, y, height });

    // Keep the active line in the middle of the 3-line viewport once past line 1
    const nextScroll = Math.max(0, y - lineHeightPx);
    setScrollOffset(nextScroll);
  }, [cursorIndex, chars.length, clampedFontSize, lineHeightPx]);

  const handleFocus = (e) => {
    setIsFocused(true);
    onFocus?.(e);
  };

  const handleBlur = (e) => {
    setIsFocused(false);
    onBlur?.(e);
  };

  return (
    <div
      ref={containerRef}
      role="textbox"
      aria-label="Typing area"
      aria-multiline="true"
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={disabled ? undefined : onKeyDown}
      onPaste={disabled ? undefined : onPaste}
      onCompositionStart={disabled ? undefined : onCompositionStart}
      onCompositionEnd={disabled ? undefined : onCompositionEnd}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onClick={() => !disabled && containerRef.current?.focus()}
      className={`relative select-none rounded-xl bg-surface p-6 border transition-colors outline-none ${
        isFocused ? 'border-accent/60' : 'border-pending/20'
      } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-text'} ${className}`}
    >
      <div
        className="relative overflow-hidden font-mono break-words"
        style={{
          fontSize: `${clampedFontSize}px`,
          lineHeight: `${lineHeightPx}px`,
          height: `${viewportHeightPx}px`,
        }}
      >
        <div
          ref={contentRef}
          className="relative transition-transform duration-150 ease-out will-change-transform"
          style={{
            transform: `translate3d(0, -${scrollOffset}px, 0)`,
          }}
        >
          <span
            aria-hidden="true"
            data-testid="typing-caret"
            className={`pointer-events-none absolute left-0 top-0 w-[2px] rounded-full bg-accent transition-transform duration-75 ease-out will-change-transform ${
              isFocused && !disabled ? 'opacity-100' : 'opacity-40'
            }`}
            style={{
              height: `${caretPos.height}px`,
              transform: `translate3d(${caretPos.x}px, ${caretPos.y}px, 0)`,
            }}
          />

          {chars.map((char, idx) => (
            <CharSpan
              key={idx}
              char={char}
              status={charStates[idx] || 'pending'}
              isCurrent={idx === cursorIndex}
              registerRef={registerCallbacks[idx]}
            />
          ))}
        </div>
      </div>

      {!isFocused && !disabled && (
        <div className="mt-3 flex items-center justify-between text-xs text-pending">
          <span>Click here or focus to start typing</span>
        </div>
      )}
    </div>
  );
});

export default TypingArea;
