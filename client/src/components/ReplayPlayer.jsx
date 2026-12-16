import React, { useEffect, useMemo, useState } from 'react';

/**
 * Reconstructs typed characters up to `timeMs`, applying Backspace events.
 */
export function reconstructReplayAt(keys = [], timeMs = 0) {
  const chars = [];
  let keystrokes = 0;
  for (const ev of keys) {
    if (!ev || typeof ev.k !== 'string') continue;
    const t = Number(ev.t) || 0;
    if (t > timeMs) break;
    keystrokes += 1;
    if (ev.k === 'Backspace') {
      chars.pop();
    } else if ([...ev.k.normalize('NFC')].length === 1) {
      chars.push(ev.k);
    }
  }
  const minutes = Math.max(timeMs, 1000) / 60000;
  const wpm = timeMs > 0 ? Math.round((chars.length / 5) / minutes) : 0;
  return {
    typed: chars.join(''),
    keystrokes,
    wpm,
  };
}

export default function ReplayPlayer({
  replay,
  title = 'Keystroke Replay',
  onClose,
}) {
  const keys = useMemo(() => (Array.isArray(replay?.keys) ? replay.keys : []), [replay]);
  const maxTimeMs = useMemo(() => {
    if (keys.length === 0) return 0;
    return Math.max(0, Number(keys[keys.length - 1]?.t) || 0);
  }, [keys]);

  const [currentMs, setCurrentMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    setCurrentMs(0);
    setPlaying(false);
  }, [replay]);

  useEffect(() => {
    if (!playing || maxTimeMs <= 0) return undefined;
    const interval = setInterval(() => {
      setCurrentMs((prev) => {
        const next = prev + 50 * speed;
        if (next >= maxTimeMs) {
          setPlaying(false);
          return maxTimeMs;
        }
        return next;
      });
    }, 50);
    return () => clearInterval(interval);
  }, [playing, speed, maxTimeMs]);

  const snapshot = useMemo(() => reconstructReplayAt(keys, currentMs), [keys, currentMs]);

  return (
    <section
      aria-label="Keystroke replay player"
      className="rounded-xl bg-surface border border-accent/40 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-accent">{title}</h2>
          <p className="text-xs font-mono text-pending">
            {(currentMs / 1000).toFixed(1)}s / {(maxTimeMs / 1000).toFixed(1)}s · {snapshot.wpm} WPM
            · {snapshot.keystrokes}/{keys.length} events
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-pending/30 px-2.5 py-1 text-xs text-pending hover:text-correct"
          >
            Close
          </button>
        )}
      </div>

      <div
        aria-label="Reconstructed typing"
        className="min-h-[4rem] rounded-lg bg-background border border-pending/20 p-3 font-mono text-sm text-correct whitespace-pre-wrap break-words"
      >
        {snapshot.typed || <span className="text-pending italic">Press Play or scrub timeline...</span>}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (currentMs >= maxTimeMs) setCurrentMs(0);
            setPlaying((p) => !p);
          }}
          className="rounded-lg bg-accent px-3.5 py-1.5 text-xs font-bold text-background hover:opacity-90 transition"
        >
          {playing ? 'Pause' : 'Play'}
        </button>

        <div className="flex items-center gap-1">
          {[1, 2, 4].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={`rounded px-2 py-1 text-xs font-mono transition ${
                speed === s
                  ? 'bg-accent/20 text-accent border border-accent/50'
                  : 'border border-pending/25 text-pending hover:text-correct'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>

        <input
          type="range"
          aria-label="Timeline"
          min={0}
          max={Math.max(1, maxTimeMs)}
          value={currentMs}
          onChange={(e) => {
            setPlaying(false);
            setCurrentMs(Number(e.target.value));
          }}
          className="flex-1 min-w-[140px] accent-accent"
        />
      </div>
    </section>
  );
}
