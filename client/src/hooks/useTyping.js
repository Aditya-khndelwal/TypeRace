import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const IGNORED_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'Tab',
  'Escape',
  'Enter',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Insert',
  'Delete',
  'Dead',
  'Unidentified',
  'Process',
]);

/**
 * High-precision typing hook with error-stop mode, Backspace, IME composition safety,
 * and performance.now() timestamps. Never awaits network.
 *
 * @param {string} text - Target paragraph to type
 * @param {object} [options]
 * @param {boolean} [options.disabled=false] - Disable input (e.g. during countdown)
 * @param {number|null} [options.startTimestamp=null] - Optional performance.now() baseline for race start
 * @param {(event: {k: string, t: number}) => void} [options.onKeyEvent] - Optional callback for each accepted key event
 * @param {(keys: Array<{k: string, t: number}>) => void} [options.onFinish] - Optional callback when text is completed
 */
export function useTyping(text = '', options = {}) {
  const { disabled = false, startTimestamp = null, onKeyEvent, onFinish, onIntegrityEvent } = options;

  const targetChars = useMemo(() => Array.from((text || '').normalize('NFC')), [text]);

  const [cursorIndex, setCursorIndex] = useState(0);
  const [hasError, setHasError] = useState(false);
  const [charStates, setCharStates] = useState(() => targetChars.map(() => 'pending'));
  const [keys, setKeys] = useState([]);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [startedAt, setStartedAt] = useState(null);
  const [finishedAt, setFinishedAt] = useState(null);
  const [done, setDone] = useState(false);
  const [integrityEvents, setIntegrityEvents] = useState([]);

  const isComposingRef = useRef(false);
  const startPerfRef = useRef(startTimestamp);
  const cursorRef = useRef(0);
  const hasErrorRef = useRef(false);
  const doneRef = useRef(false);
  const keysRef = useRef([]);

  useEffect(() => {
    startPerfRef.current = startTimestamp;
  }, [startTimestamp]);

  const reset = useCallback(
    (newStartTimestamp = startTimestamp) => {
      cursorRef.current = 0;
      hasErrorRef.current = false;
      doneRef.current = false;
      keysRef.current = [];
      startPerfRef.current = newStartTimestamp;
      isComposingRef.current = false;

      setCursorIndex(0);
      setHasError(false);
      setCharStates(targetChars.map(() => 'pending'));
      setKeys([]);
      setCorrectKeystrokes(0);
      setTotalKeystrokes(0);
      setStartedAt(null);
      setFinishedAt(null);
      setDone(false);
      setIntegrityEvents([]);
    },
    [startTimestamp, targetChars]
  );

  // Reset when target text changes
  useEffect(() => {
    reset(startTimestamp);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const getOffsetMs = useCallback(() => {
    const now = performance.now();
    if (startPerfRef.current === null || startPerfRef.current === undefined) {
      startPerfRef.current = now;
      setStartedAt(now);
      return 0;
    }
    return Math.max(0, Math.round(now - startPerfRef.current));
  }, []);

  const recordKeyEvent = useCallback(
    (k, t) => {
      const ev = { k, t };
      keysRef.current = [...keysRef.current, ev];
      setKeys(keysRef.current);
      onKeyEvent?.(ev);
    },
    [onKeyEvent]
  );

  const processCharacter = useCallback(
    (rawChar) => {
      if (disabled || doneRef.current || targetChars.length === 0) {
        return;
      }

      const normalized = rawChar.normalize('NFC');
      if (Array.from(normalized).length !== 1) {
        return;
      }

      // Error-stop mode: caret stays on the wrong char until Backspace fixes it
      if (hasErrorRef.current) {
        return;
      }

      const idx = cursorRef.current;
      if (idx >= targetChars.length) {
        return;
      }

      const t = getOffsetMs();
      const expected = targetChars[idx];
      const isCorrect = normalized === expected;

      recordKeyEvent(normalized, t);
      setTotalKeystrokes((prev) => prev + 1);

      if (isCorrect) {
        setCorrectKeystrokes((prev) => prev + 1);
        setCharStates((prev) => {
          const next = [...prev];
          next[idx] = 'correct';
          return next;
        });

        const nextCursor = idx + 1;
        cursorRef.current = nextCursor;
        setCursorIndex(nextCursor);

        if (nextCursor === targetChars.length) {
          doneRef.current = true;
          setDone(true);
          setFinishedAt(t);
          onFinish?.(keysRef.current);
        }
      } else {
        hasErrorRef.current = true;
        setHasError(true);
        setCharStates((prev) => {
          const next = [...prev];
          next[idx] = 'error';
          return next;
        });
      }
    },
    [disabled, targetChars, getOffsetMs, recordKeyEvent, onFinish]
  );

  const handleBackspace = useCallback(() => {
    if (disabled || doneRef.current) {
      return;
    }

    if (hasErrorRef.current) {
      const t = getOffsetMs();
      const idx = cursorRef.current;
      hasErrorRef.current = false;
      setHasError(false);
      setCharStates((prev) => {
        const next = [...prev];
        next[idx] = 'pending';
        return next;
      });
      recordKeyEvent('Backspace', t);
      return;
    }

    if (cursorRef.current > 0) {
      const t = getOffsetMs();
      const prevIdx = cursorRef.current - 1;
      cursorRef.current = prevIdx;
      setCursorIndex(prevIdx);
      setCharStates((prev) => {
        const next = [...prev];
        next[prevIdx] = 'pending';
        return next;
      });
      recordKeyEvent('Backspace', t);
    }
  }, [disabled, getOffsetMs, recordKeyEvent]);

  const handleKeyDown = useCallback(
    (e) => {
      if (disabled || doneRef.current) {
        return;
      }

      // IME composition safety
      if (e.isComposing || e.nativeEvent?.isComposing || isComposingRef.current || e.keyCode === 229) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault?.();
        handleBackspace();
        return;
      }

      if (IGNORED_KEYS.has(e.key)) {
        return;
      }

      const chars = Array.from((e.key || '').normalize('NFC'));
      if (chars.length === 1) {
        e.preventDefault?.();
        processCharacter(chars[0]);
      }
    },
    [disabled, handleBackspace, processCharacter]
  );

  const recordIntegrity = useCallback(
    (type) => {
      if (disabled || doneRef.current) {
        return;
      }
      const t =
        startPerfRef.current !== null && startPerfRef.current !== undefined
          ? Math.max(0, Math.round(performance.now() - startPerfRef.current))
          : 0;
      const ev = { type, t };
      setIntegrityEvents((prev) => [...prev, ev]);
      onIntegrityEvent?.(ev);
    },
    [disabled, onIntegrityEvent]
  );

  const handlePaste = useCallback(
    (e) => {
      e?.preventDefault?.();
      recordIntegrity('paste');
    },
    [recordIntegrity]
  );

  useEffect(() => {
    if (disabled || done) {
      return undefined;
    }

    const onWindowBlur = () => recordIntegrity('blur');
    const onWindowFocus = () => recordIntegrity('focus');

    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    return () => {
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [disabled, done, recordIntegrity]);

  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true;
  }, []);

  const handleCompositionEnd = useCallback(
    (e) => {
      isComposingRef.current = false;
      const composed = (e?.data || '').normalize('NFC');
      for (const ch of Array.from(composed)) {
        processCharacter(ch);
      }
    },
    [processCharacter]
  );

  const state = useMemo(
    () => ({
      text,
      charStates,
      cursorIndex,
      hasError,
      correctKeystrokes,
      totalKeystrokes,
      uncorrectedErrors: hasError ? 1 : 0,
      startedAt,
      finishedAt,
    }),
    [text, charStates, cursorIndex, hasError, correctKeystrokes, totalKeystrokes, startedAt, finishedAt]
  );

  return {
    state,
    keys,
    done,
    integrityEvents,
    handleKeyDown,
    handlePaste,
    handleCompositionStart,
    handleCompositionEnd,
    reset,
  };
}

/**
 * Display-only local WPM and accuracy readout.
 * Never sent to the server as an authoritative score.
 */
export function computeLocalReadout({
  cursorIndex = 0,
  correctKeystrokes = 0,
  totalKeystrokes = 0,
  uncorrectedErrors = 0,
  elapsedMs = 0,
}) {
  const minutes = elapsedMs > 0 ? elapsedMs / 60000 : 0;
  const grossWpm = minutes > 0 ? cursorIndex / 5 / minutes : 0;
  const netWpm = minutes > 0 ? Math.max(0, grossWpm - uncorrectedErrors / minutes) : 0;
  const accuracy = totalKeystrokes > 0 ? (correctKeystrokes / totalKeystrokes) * 100 : 100;

  return {
    wpm: Math.round(netWpm),
    accuracy: Math.round(accuracy * 10) / 10,
  };
}

export default useTyping;
