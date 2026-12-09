import React, { memo, useMemo } from 'react';
import { motion } from 'framer-motion';

const MotionDiv = motion.div;

const RacerLane = memo(function RacerLane({ racer, isOwn }) {
  const pct = Math.min(100, Math.max(0, Math.round((Number(racer.pos) || 0) * 1000) / 10));
  const isGhost = Boolean(racer.isGhost);
  const initials = (racer.name || 'R').slice(0, 2).toUpperCase();

  return (
    <div
      data-testid={`track-lane-${racer.userId || racer.name}`}
      data-own={isOwn ? 'true' : undefined}
      data-ghost={isGhost ? 'true' : undefined}
      className={`relative rounded-xl px-3 py-2.5 border transition-colors ${
        isOwn
          ? 'bg-accent/10 border-accent/60'
          : isGhost
            ? 'bg-surface/60 border-pending/20 opacity-65'
            : 'bg-surface border-pending/20'
      }`}
    >
      <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
              isOwn
                ? 'bg-accent text-background'
                : isGhost
                  ? 'bg-pending/40 text-correct'
                  : 'bg-pending/25 text-correct'
            }`}
          >
            {isGhost ? 'G' : initials}
          </span>
          <span className={`truncate font-medium ${isOwn ? 'text-accent' : 'text-correct'}`}>
            {racer.name || 'Racer'}
            {isOwn ? ' (You)' : ''}
            {isGhost ? ' (Ghost)' : ''}
          </span>
          {racer.disconnected && (
            <span className="rounded bg-error/20 px-1.5 py-0.5 text-[10px] text-error">
              disconnected
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0 font-mono">
          <span className="text-pending">{Math.round(racer.wpm || 0)} WPM</span>
          {racer.done && racer.place && (
            <span className="rounded bg-accent/20 px-1.5 py-0.5 text-[10px] font-bold text-accent">
              #{racer.place}
            </span>
          )}
        </div>
      </div>

      {/* Road + Finish Flag + GPU transform car */}
      <div className="relative h-7 rounded-lg bg-background/70 border border-pending/15 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-dashed border-pending/30"
        />

        {/* Finish flag at the right edge */}
        <div
          aria-label="Finish line"
          className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-mono text-accent/80 select-none"
        >
          🏁
        </div>

        {/* Full-width track minus car width so percentage x transform moves across the lane */}
        <div className="absolute inset-y-0 left-1 right-10 flex items-center">
          <MotionDiv
            initial={false}
            animate={{ x: `${pct}%` }}
            transition={{ type: 'tween', duration: 0.1, ease: 'linear' }}
            className="w-full will-change-transform"
          >
            <div
              data-testid={`track-car-${racer.userId || racer.name}`}
              className={`inline-flex h-5 w-8 items-center justify-center rounded-md text-[11px] font-bold shadow ${
                isGhost
                  ? 'bg-correct/20 text-correct border border-correct/40 opacity-60'
                  : isOwn
                    ? 'bg-accent text-background'
                    : 'bg-correct text-background'
              }`}
            >
              🏎
            </div>
          </MotionDiv>
        </div>
      </div>
    </div>
  );
});

/**
 * Live race track displaying up to 8 racer lanes + optional ghost lane.
 * Animates cars with CSS transforms via Framer Motion.
 */
export default function Track({ racers = [], currentUserId = null, ghost = null }) {
  const lanes = useMemo(() => {
    const list = Array.isArray(racers) ? [...racers] : [];
    if (ghost && !list.some((r) => r.isGhost)) {
      list.push({
        userId: ghost.userId || 'ghost',
        name: ghost.name || 'Top Ghost',
        pos: ghost.pos || 0,
        wpm: ghost.wpm || 0,
        done: Boolean(ghost.done),
        isGhost: true,
      });
    }
    return list;
  }, [racers, ghost]);

  if (lanes.length === 0) {
    return (
      <div className="rounded-xl bg-surface p-4 border border-pending/20 text-sm text-pending">
        Waiting for racers to join the track...
      </div>
    );
  }

  return (
    <section aria-label="Race track" className="space-y-2">
      {lanes.map((racer) => {
        const id = racer.userId || racer.id || racer.name;
        const isOwn = Boolean(currentUserId && (racer.userId === currentUserId || racer.id === currentUserId));
        return <RacerLane key={id} racer={racer} isOwn={isOwn} />;
      })}
    </section>
  );
}
