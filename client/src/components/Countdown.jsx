import React, { useEffect, useRef, useState } from 'react';
import { getCountdownLabel } from '../hooks/useClockSync.js';

const GO_DISPLAY_MS = 650;

/**
 * Full-screen 3-2-1-GO overlay synchronized to serverNow() vs startAt.
 * Invokes onGo() exactly once when serverNow() reaches startAt.
 */
export default function Countdown({ startAt, serverNow, active = true, onGo }) {
  const [label, setLabel] = useState(() =>
    active && startAt ? getCountdownLabel(startAt - (serverNow ? serverNow() : Date.now())) : null
  );
  const goFiredRef = useRef(false);
  const onGoRef = useRef(onGo);
  onGoRef.current = onGo;

  useEffect(() => {
    goFiredRef.current = false;
  }, [startAt]);

  useEffect(() => {
    if (!active || !startAt) {
      setLabel(null);
      return undefined;
    }

    let rafId = null;
    let timerId = null;

    const tick = () => {
      const now = serverNow ? serverNow() : Date.now();
      const remaining = startAt - now;
      const nextLabel = getCountdownLabel(remaining);
      setLabel(nextLabel);

      if (remaining <= 0 && !goFiredRef.current) {
        goFiredRef.current = true;
        onGoRef.current?.();
      }

      if (remaining > -GO_DISPLAY_MS) {
        if (typeof requestAnimationFrame === 'function') {
          rafId = requestAnimationFrame(tick);
        } else {
          timerId = setTimeout(tick, 32);
        }
      }
    };

    tick();

    return () => {
      if (rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };
  }, [active, startAt, serverNow]);

  if (!label) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="assertive"
      data-testid="countdown-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm pointer-events-none"
    >
      <div className="rounded-2xl bg-surface/95 border border-accent/40 px-12 py-8 text-center shadow-2xl">
        <div className="text-xs uppercase tracking-widest text-pending mb-2">
          {label === 'GO' ? 'Type now' : 'Get ready'}
        </div>
        <div
          data-testid="countdown-label"
          className={`font-mono font-extrabold tracking-tight ${
            label === 'GO' ? 'text-6xl text-accent' : 'text-7xl text-correct'
          }`}
        >
          {label}
        </div>
      </div>
    </div>
  );
}
