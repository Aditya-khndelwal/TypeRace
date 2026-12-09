import React, { useCallback, useEffect, useRef, useState } from 'react';
import TypingArea from '../components/TypingArea.jsx';
import { useKeystrokeBatcher } from '../hooks/useKeystrokeBatcher.js';
import { computeLocalReadout, useTyping } from '../hooks/useTyping.js';

const LAB_TEXT =
  'The quick brown fox jumps over the lazy dog while servers verify every keystroke batch for honest speed and accuracy.';

export default function RaceTypingLab() {
  const typingRef = useRef(null);
  const [batches, setBatches] = useState([]);
  const [elapsedMs, setElapsedMs] = useState(0);

  const handleBatch = useCallback((batch) => {
    setBatches((prev) => [...prev, batch]);
  }, []);

  const { pushKey, flush: flushBatcher, reset: resetBatcher } = useKeystrokeBatcher({
    onBatch: handleBatch,
    active: true,
    done: false,
  });

  const {
    state,
    keys,
    done,
    integrityEvents,
    handleKeyDown,
    handlePaste,
    handleCompositionStart,
    handleCompositionEnd,
    reset: resetTyping,
  } = useTyping(LAB_TEXT, {
    onKeyEvent: pushKey,
    onFinish: flushBatcher,
  });

  // Update local display timer while typing
  useEffect(() => {
    if (state.startedAt === null || done) {
      if (done && state.finishedAt !== null) {
        setElapsedMs(state.finishedAt);
      }
      return undefined;
    }

    const id = setInterval(() => {
      setElapsedMs(Math.max(0, Math.round(performance.now() - state.startedAt)));
    }, 200);

    return () => clearInterval(id);
  }, [state.startedAt, state.finishedAt, done]);

  const handleRestart = useCallback(() => {
    resetTyping();
    resetBatcher();
    setBatches([]);
    setElapsedMs(0);
    typingRef.current?.focus();
  }, [resetTyping, resetBatcher]);

  const readout = computeLocalReadout({
    cursorIndex: state.cursorIndex,
    correctKeystrokes: state.correctKeystrokes,
    totalKeystrokes: state.totalKeystrokes,
    uncorrectedErrors: state.uncorrectedErrors,
    elapsedMs,
  });

  const progressPct = LAB_TEXT.length > 0 ? Math.round((state.cursorIndex / LAB_TEXT.length) * 100) : 0;

  return (
    <main className="min-h-screen bg-background text-correct p-4 sm:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-accent">Typing Lab</h1>
            <p className="text-xs text-pending">
              Dev sandbox for Stage 4 — live readout is display-only; server computes official WPM.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRestart}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-background hover:opacity-90 transition"
          >
            Restart
          </button>
        </header>

        <section
          aria-label="Live local readout"
          className="grid grid-cols-3 gap-3 rounded-xl bg-surface p-4 border border-pending/20"
        >
          <div>
            <div className="text-xs uppercase tracking-wide text-pending">Live WPM (display)</div>
            <div data-testid="live-wpm" className="text-2xl font-bold text-accent">
              {readout.wpm}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-pending">Accuracy</div>
            <div data-testid="live-accuracy" className="text-2xl font-bold text-correct">
              {readout.accuracy}%
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-pending">Progress</div>
            <div data-testid="live-progress" className="text-2xl font-bold text-correct">
              {progressPct}%
            </div>
          </div>
        </section>

        <TypingArea
          ref={typingRef}
          text={LAB_TEXT}
          charStates={state.charStates}
          cursorIndex={state.cursorIndex}
          disabled={done}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
        />

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl bg-surface p-4 border border-pending/20 space-y-1">
            <div className="font-semibold text-correct">Keystroke Telemetry</div>
            <div className="text-pending">Recorded keys: {keys.length}</div>
            <div className="text-pending">Emitted batches: {batches.length}</div>
            <div className="text-pending">Status: {done ? 'Finished' : 'Typing'}</div>
          </div>
          <div className="rounded-xl bg-surface p-4 border border-pending/20 space-y-1">
            <div className="font-semibold text-correct">Integrity Events</div>
            <div className="text-pending">Events captured: {integrityEvents.length}</div>
            <div className="text-pending">
              Last event: {integrityEvents.length > 0 ? integrityEvents[integrityEvents.length - 1].type : 'none'}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
