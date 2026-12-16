import React, { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import { CarRearSvg } from './CarSvg.jsx';

const MotionDiv = motion.div;

const CAR_COLORS = ['#FACC15', '#38BDF8', '#F43F5E', '#A78BFA', '#34D399', '#FB923C', '#E879F9', '#94A3B8'];

const RacerLane = memo(function RacerLane({ racer, isOwn }) {
  const pct = Math.min(100, Math.max(0, Math.round((Number(racer.pos) || 0) * 1000) / 10));
  const isGhost = Boolean(racer.isGhost);
  const initials = (racer.name || 'R').slice(0, 2).toUpperCase();

  return (
    <div
      data-testid={`track-lane-${racer.userId || racer.name}`}
      data-own={isOwn ? 'true' : undefined}
      data-ghost={isGhost ? 'true' : undefined}
      className={`relative rounded-xl px-3 py-2 border transition-colors ${
        isOwn
          ? 'bg-accent/10 border-accent/60'
          : isGhost
            ? 'bg-surface/60 border-pending/20 opacity-65'
            : 'bg-surface/70 border-pending/20'
      }`}
    >
      <div className="flex items-center justify-between text-xs mb-1 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
              isOwn
                ? 'bg-accent text-background'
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

      <div className="relative h-6 rounded-lg bg-background/70 border border-pending/15 overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-dashed border-pending/30"
        />
        <div
          aria-label="Finish line"
          className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-mono text-accent/80 select-none"
        >
          🏁
        </div>
        <div className="absolute inset-y-0 left-1 right-10 flex items-center">
          <MotionDiv
            initial={false}
            animate={{ x: `${pct}%` }}
            transition={{ type: 'tween', duration: 0.1, ease: 'linear' }}
            className="w-full will-change-transform"
          >
            <div
              data-testid={`track-car-${racer.userId || racer.name}`}
              className={`inline-flex h-4 w-7 items-center justify-center rounded text-[10px] font-bold shadow ${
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
 * Night-highway perspective race arena + compact lane telemetry for up to 8 racers.
 */
export default function Track({
  racers = [],
  currentUserId = null,
  ghost = null,
  reducedMotion = false,
  status = 'RUNNING',
}) {
  const allRacers = useMemo(() => {
    const base = Array.isArray(racers) ? racers.slice(0, 8) : [];
    if (ghost && !base.some((r) => r.isGhost)) {
      return [
        ...base.slice(0, 7),
        {
          userId: ghost.userId || 'ghost',
          name: ghost.name || 'Ghost',
          pos: ghost.pos || 0,
          wpm: ghost.wpm || 0,
          done: Boolean(ghost.done),
          isGhost: true,
        },
      ];
    }
    return base;
  }, [racers, ghost]);

  const sortedStandings = useMemo(() => {
    return [...allRacers].sort((a, b) => (Number(b.pos) || 0) - (Number(a.pos) || 0));
  }, [allRacers]);

  const myIndex = sortedStandings.findIndex(
    (r) => currentUserId && (r.userId === currentUserId || r.id === currentUserId)
  );
  const myPosition = myIndex >= 0 ? myIndex + 1 : 1;
  const myRacer = myIndex >= 0 ? sortedStandings[myIndex] : null;

  if (allRacers.length === 0) {
    return (
      <section
        aria-label="Race track"
        className="rounded-xl bg-surface border border-pending/20 p-4 text-xs text-pending"
      >
        Waiting for racers to join the track...
      </section>
    );
  }

  return (
    <section aria-label="Race track" className="space-y-3">
      {!reducedMotion && (
        <div className="relative h-60 sm:h-72 w-full overflow-hidden rounded-2xl border border-pending/25 bg-[#0A0D18]">
          {/* Starry night sky + horizon */}
          <svg
            viewBox="0 0 1000 320"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#090C1A" />
                <stop offset="100%" stopColor="#1B1F36" />
              </linearGradient>
              <linearGradient id="roadGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1F2433" />
                <stop offset="100%" stopColor="#141822" />
              </linearGradient>
            </defs>
            <rect width="1000" height="125" fill="url(#skyGrad)" />
            {/* Stars */}
            <circle cx="95" cy="34" r="1.5" fill="#E2E8F0" opacity="0.7" />
            <circle cx="180" cy="60" r="1" fill="#E2E8F0" opacity="0.5" />
            <circle cx="290" cy="24" r="1.5" fill="#FACC15" opacity="0.7" />
            <circle cx="420" cy="45" r="1" fill="#E2E8F0" opacity="0.6" />
            <circle cx="620" cy="28" r="1.5" fill="#E2E8F0" opacity="0.7" />
            <circle cx="770" cy="52" r="1" fill="#E2E8F0" opacity="0.6" />
            <circle cx="885" cy="30" r="1.5" fill="#FACC15" opacity="0.6" />
            {/* Distant hills */}
            <path d="M0 125 Q180 95 360 122 T720 118 T1000 125 V128 H0 Z" fill="#121826" />
            {/* Grass shoulders */}
            <rect y="125" width="1000" height="195" fill="#0F201D" />
            {/* Perspective highway */}
            <polygon points="445,125 555,125 910,320 90,320" fill="url(#roadGrad)" />
            {/* Red/white curbs */}
            <polygon points="440,125 447,125 102,320 82,320" fill="#E11D48" opacity="0.85" />
            <polygon points="553,125 560,125 918,320 898,320" fill="#E11D48" opacity="0.85" />
            {/* Dashed center lane dividers */}
            <line x1="482" y1="125" x2="365" y2="320" stroke="#E2E8F0" strokeWidth="3" strokeDasharray="16 14" opacity="0.7" />
            <line x1="518" y1="125" x2="635" y2="320" stroke="#E2E8F0" strokeWidth="3" strokeDasharray="16 14" opacity="0.7" />
          </svg>

          {/* Status lights */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-md bg-background/85 px-2.5 py-1 border border-pending/20">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`h-2.5 w-3.5 rounded-sm ${
                  status === 'RUNNING' ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-accent'
                }`}
              />
            ))}
          </div>

          {/* Top-left Position HUD */}
          <div className="absolute top-3 left-4 font-mono">
            <div className="flex items-baseline gap-0.5">
              <span className="text-3xl font-black italic text-accent leading-none">
                {myPosition}
              </span>
              <span className="text-sm text-pending">/{allRacers.length}</span>
            </div>
            <div className="text-[10px] uppercase tracking-wider text-pending mt-0.5">Position</div>
            <div className="text-xs font-bold text-correct mt-1">
              {Math.round(myRacer?.wpm || 0)} <span className="text-pending font-normal">WPM</span>
            </div>
          </div>

          {/* Top-right Standings HUD */}
          <div className="absolute top-3 right-3 w-44 rounded-lg bg-background/80 border border-pending/20 backdrop-blur-sm p-2 space-y-1 text-[11px] font-mono">
            {sortedStandings.slice(0, 4).map((r, idx) => {
              const isOwn = currentUserId && (r.userId === currentUserId || r.id === currentUserId);
              const pct = Math.min(100, Math.max(0, Math.round((Number(r.pos) || 0) * 100)));
              return (
                <div
                  key={r.userId || r.name}
                  className={`flex items-center justify-between px-1.5 py-0.5 rounded ${
                    isOwn ? 'bg-accent/15 text-accent font-bold' : 'text-correct/85'
                  }`}
                >
                  <span className="truncate">
                    {idx + 1} {isOwn ? 'You' : r.name}
                  </span>
                  <span>{pct}%</span>
                </div>
              );
            })}
          </div>

          {/* Rear-view perspective cars */}
          <div className="absolute inset-0 pointer-events-none">
            {allRacers.map((r, idx) => {
              const isOwn = currentUserId && (r.userId === currentUserId || r.id === currentUserId);
              const progress = Math.min(1, Math.max(0, Number(r.pos) || 0));
              const laneOffsets = [-18, 18, -34, 34, -8, 8, -26, 26];
              const leftPct = 50 + laneOffsets[idx % laneOffsets.length] * (1 - progress * 0.45);
              const bottomPct = 8 + progress * 44;
              const scale = 1.05 - progress * 0.45;
              const color = isOwn ? '#FACC15' : CAR_COLORS[(idx + 1) % CAR_COLORS.length];

              return (
                <div
                  key={r.userId || r.name}
                  style={{
                    left: `${leftPct}%`,
                    bottom: `${bottomPct}%`,
                    transform: `translateX(-50%) scale(${scale})`,
                    transition: 'left 100ms linear, bottom 100ms linear, transform 100ms linear',
                  }}
                  className="absolute flex flex-col items-center"
                >
                  <CarRearSvg color={color} isGhost={Boolean(r.isGhost)} className="w-24 h-14 drop-shadow-xl" />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact accessible lanes (always rendered for screen readers & tests) */}
      <div className="space-y-2">
        {allRacers.map((racer) => {
          const isOwn =
            currentUserId && (racer.userId === currentUserId || racer.id === currentUserId);
          return <RacerLane key={racer.userId || racer.name} racer={racer} isOwn={Boolean(isOwn)} />;
        })}
      </div>
    </section>
  );
}
