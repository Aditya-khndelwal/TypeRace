import React, { useState } from 'react';

const MODES = ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'];

/**
 * Waiting room panel for /race/:roomId: room code, invite copy, racers list,
 * and host controls (mode selector, Start Race, Kick).
 */
export default function WaitingRoom({
  code = '',
  racers = [],
  hostId = null,
  currentUserId = null,
  mode = 'QUOTE',
  maxPlayers = 8,
  tournament = null,
  onStart,
  onKick,
  onChangeMode,
  onToggleTournament,
  onLeave,
}) {
  const [copied, setCopied] = useState(false);
  const isHost = Boolean(currentUserId && hostId && currentUserId === hostId);

  const inviteUrl =
    typeof window !== 'undefined' && code
      ? `${window.location.origin}/race/${code}`
      : `/race/${code}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-label="Waiting room"
      className="rounded-xl bg-surface border border-pending/20 p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-wider text-pending">Room Code</div>
          <div className="flex items-center gap-2 mt-0.5">
            <span data-testid="room-code" className="font-mono text-xl font-bold text-accent">
              {code || 'PUBLIC'}
            </span>
            <span className="text-xs text-pending">
              ({racers.length}/{maxPlayers} racers · {mode})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {code && (
            <button
              type="button"
              onClick={handleCopy}
              className="rounded-lg border border-pending/30 px-3 py-1.5 text-xs font-medium text-correct hover:border-accent/60 transition"
            >
              {copied ? 'Copied!' : 'Copy Invite Link'}
            </button>
          )}
          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              className="rounded-lg border border-error/40 px-3 py-1.5 text-xs font-medium text-error hover:bg-error/10 transition"
            >
              Leave
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-pending">
          Racers in Lobby
        </div>
        {racers.length === 0 ? (
          <p className="text-sm text-pending">Waiting for racers to connect...</p>
        ) : (
          <ul className="divide-y divide-pending/10 rounded-lg border border-pending/15 bg-background/40">
            {racers.map((racer) => {
              const id = racer.userId || racer.id;
              const isRacerHost = id && id === hostId;
              const isSelf = id && id === currentUserId;
              return (
                <li key={id || racer.name} className="flex items-center justify-between px-3 py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-correct">
                      {racer.name || 'Racer'}
                      {isSelf ? ' (You)' : ''}
                    </span>
                    {isRacerHost && (
                      <span className="rounded bg-accent/20 px-1.5 py-0.5 text-[10px] font-bold text-accent">
                        HOST
                      </span>
                    )}
                  </div>
                  {isHost && !isSelf && id && (
                    <button
                      type="button"
                      onClick={() => onKick?.(id)}
                      className="rounded border border-error/40 px-2 py-0.5 text-xs text-error hover:bg-error/10 transition"
                    >
                      Kick
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {isHost && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-pending/15">
          <label className="flex items-center gap-2 text-xs text-pending">
            <span>Mode</span>
            <select
              aria-label="Room mode"
              value={mode}
              onChange={(e) => onChangeMode?.(e.target.value)}
              className="rounded-lg bg-background border border-pending/30 px-2.5 py-1.5 text-xs text-correct outline-none focus:border-accent"
            >
              {MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            {onToggleTournament && (
              <button
                type="button"
                onClick={() => onToggleTournament(!tournament?.enabled)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  tournament?.enabled
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-pending/30 text-pending hover:text-correct'
                }`}
              >
                {tournament?.enabled
                  ? `Tournament (${tournament.currentRound || 0}/${tournament.totalRounds})`
                  : '3-Round Tournament: Off'}
              </button>
            )}
            <button
              type="button"
              onClick={onStart}
              className="rounded-lg bg-accent px-5 py-2 text-sm font-bold text-background hover:opacity-90 transition"
            >
              Start Race
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
