import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const MEDALS = {
  1: '🥇',
  2: '🥈',
  3: '🥉',
};

function formatPlace(row) {
  if (row.dnf) return 'DNF';
  return MEDALS[row.place] || `#${row.place || '-'}`;
}

/**
 * Post-race results table, server-verified/flagged badges, WPM-per-second Recharts line,
 * personal-best confetti banner, next-race timer, and guest sign-up prompt.
 */
export default function Results({
  result = null,
  results = [],
  isGuest = false,
  isPersonalBest = false,
  nextRaceInSec = null,
  onSignUpClick,
}) {
  const rows = results.length > 0 ? results : result ? [result] : [];
  const series = Array.isArray(result?.series) ? result.series : [];

  return (
    <section aria-label="Race results" className="space-y-5">
      {isPersonalBest && (
        <div
          data-testid="pb-confetti"
          className="relative overflow-hidden rounded-xl border border-accent/60 bg-accent/15 px-4 py-3 text-sm font-semibold text-accent flex items-center justify-between"
        >
          <span>🎉 New Personal Best! Your ghost replay has been saved.</span>
          <span aria-hidden="true" className="text-lg">
            ✨🏆✨
          </span>
        </div>
      )}

      {isGuest && (
        <div
          data-testid="guest-signup-prompt"
          className="rounded-xl border border-accent/40 bg-surface p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-sm">
            <span className="font-semibold text-accent">Nice run!</span>{' '}
            <span className="text-pending">
              Guest results are not saved to leaderboards. Create an account to track your stats.
            </span>
          </div>
          {onSignUpClick ? (
            <button
              type="button"
              onClick={onSignUpClick}
              className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-background hover:opacity-90 transition"
            >
              Sign up &amp; claim
            </button>
          ) : (
            <a
              href="/register"
              className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-background hover:opacity-90 transition"
            >
              Sign up &amp; claim
            </a>
          )}
        </div>
      )}

      <div className="rounded-xl bg-surface border border-pending/20 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-pending/15">
          <h2 className="text-base font-bold text-correct">Race Results</h2>
          {typeof nextRaceInSec === 'number' && nextRaceInSec >= 0 && (
            <span data-testid="next-race-timer" className="text-xs font-mono text-accent">
              Next race in {nextRaceInSec}s
            </span>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="p-6 text-sm text-pending">Waiting for final server results...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-background/40 text-xs uppercase text-pending">
                <tr>
                  <th className="px-4 py-2.5">Place</th>
                  <th className="px-4 py-2.5">Racer</th>
                  <th className="px-4 py-2.5">Net WPM</th>
                  <th className="px-4 py-2.5">Accuracy</th>
                  <th className="px-4 py-2.5">Time</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pending/10">
                {rows.map((row, idx) => (
                  <tr key={row.userId || row.name || idx} className="hover:bg-background/30">
                    <td className="px-4 py-3 font-bold text-accent">{formatPlace(row)}</td>
                    <td className="px-4 py-3 font-medium text-correct">
                      {row.name || row.guestName || `Racer ${idx + 1}`}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-correct">
                      {row.dnf ? '—' : `${Math.round(row.netWpm || 0)} WPM`}
                    </td>
                    <td className="px-4 py-3 font-mono text-correct">
                      {row.dnf ? '—' : `${Number(row.acc || 0).toFixed(1)}%`}
                    </td>
                    <td className="px-4 py-3 font-mono text-pending">
                      {row.dnf ? 'DNF' : `${((row.timeMs || 0) / 1000).toFixed(1)}s`}
                    </td>
                    <td className="px-4 py-3">
                      {row.flagged ? (
                        <span
                          data-testid="flagged-badge"
                          title={(row.reasons || []).join(', ')}
                          className="inline-flex items-center gap-1 rounded-full bg-error/20 px-2.5 py-0.5 text-xs font-semibold text-error"
                        >
                          Flagged{row.reasons?.length ? ` (${row.reasons[0]})` : ''}
                        </span>
                      ) : row.verified !== false ? (
                        <span
                          data-testid="verified-badge"
                          className="inline-flex items-center rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent"
                        >
                          ✓ Verified
                        </span>
                      ) : (
                        <span className="text-xs text-pending">Completed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {series.length > 0 && (
        <div
          data-testid="wpm-series-chart"
          className="rounded-xl bg-surface border border-pending/20 p-4 space-y-3"
        >
          <h3 className="text-sm font-semibold text-correct">WPM per Second</h3>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <CartesianGrid stroke="#5B6170" strokeOpacity={0.2} strokeDasharray="3 3" />
                <XAxis
                  dataKey="second"
                  stroke="#5B6170"
                  tick={{ fill: '#5B6170', fontSize: 12 }}
                  tickFormatter={(v) => `${v}s`}
                />
                <YAxis stroke="#5B6170" tick={{ fill: '#5B6170', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1A1D24',
                    borderColor: '#5B6170',
                    color: '#E8EAF0',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="wpm"
                  stroke="#FACC15"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}
