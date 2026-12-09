import React, { useEffect, useMemo, useRef, useState } from 'react';
import { normalizeReplay, replayAt } from '../api/replay.js';

export default function AdminReplay({ replay, onClose }) {
  const keys = useMemo(() => normalizeReplay(replay.keys), [replay.keys]);
  const duration = keys.at(-1)?.t ?? 0;
  const [elapsed, setElapsed] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const startedAt = useRef(null);
  const frame = replayAt(keys, elapsed);

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      const next = Math.min(duration, performance.now() - startedAt.current);
      setElapsed(next);
      if (next >= duration) setPlaying(false);
    }, 40);
    return () => window.clearInterval(timer);
  }, [playing, duration]);

  return (
    <section aria-label="Keystroke replay" className="space-y-3 rounded-xl border border-accent/40 bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-accent">Keystroke Replay Inspection</h2>
        <button type="button" onClick={onClose} className="rounded border border-pending/30 px-3 py-1">Close replay</button>
      </div>
      {replay.text && <p className="break-words font-mono text-sm text-correct/75">{replay.text}</p>}
      {keys.length ? (
        <>
          <output aria-label="Reconstructed typing"
            className="block min-h-12 whitespace-pre-wrap break-all rounded bg-background p-3 font-mono">
            {frame.typed.length ? frame.typed.join('') : 'Waiting for the first key'}
          </output>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button type="button"
              className="rounded bg-accent px-3 py-1 font-semibold text-background"
              onClick={() => {
                if (playing) setPlaying(false);
                else {
                  const resumeAt = elapsed >= duration ? 0 : Math.max(0, elapsed);
                  if (elapsed >= duration) setElapsed(-1);
                  startedAt.current = performance.now() - resumeAt;
                  setPlaying(true);
                }
              }}>
              {playing ? 'Pause' : elapsed >= duration ? 'Replay' : 'Play'}
            </button>
            <span>{(Math.max(0, elapsed) / 1000).toFixed(1)} / {(duration / 1000).toFixed(1)} s</span>
            <span>{frame.count} / {keys.length} events</span>
          </div>
          <label className="flex items-center gap-3 text-sm">
            Timeline
            <input type="range" className="min-w-0 flex-1 accent-accent" min={0} max={duration} step={1}
              value={Math.max(0, Math.round(elapsed))}
              onChange={(event) => {
                setPlaying(false);
                setElapsed(Number(event.target.value));
              }} />
          </label>
        </>
      ) : <p role="status">This replay has no recorded keystrokes.</p>}
    </section>
  );
}
