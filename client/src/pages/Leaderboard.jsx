import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { extractErrorMessage, fetchLeaderboard } from '../api/client.js';
import { useAuthStore } from '../store/authStore.js';

const PERIODS = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'alltime', label: 'All-Time' },
];

const MODES = ['', 'QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'];

export default function Leaderboard() {
  const token = useAuthStore((state) => state.token);
  const [period, setPeriod] = useState('alltime');
  const [mode, setMode] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setData(null);

    fetchLeaderboard({ period, mode, page })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(extractErrorMessage(err, 'Failed to load leaderboard'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [period, mode, page, token]);

  const items = Array.isArray(data?.items) ? data.items : [];
  const myRank = data?.myRank || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-accent">Leaderboard</h1>
          <p className="text-xs text-pending">
            Server-verified, unflagged runs only. All-time requires at least 10 races.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => { setPage(1); setPeriod(p.id); }}
              aria-pressed={period === p.id}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                period === p.id
                  ? 'bg-accent text-background'
                  : 'bg-surface border border-pending/20 text-pending hover:text-correct'
              }`}
            >
              {p.label}
            </button>
          ))}

          <select
            aria-label="Filter by mode"
            value={mode}
            onChange={(e) => { setPage(1); setMode(e.target.value); }}
            className="rounded-lg bg-surface border border-pending/20 px-3 py-1.5 text-xs text-correct"
          >
            {MODES.map((m) => (
              <option key={m || 'ALL'} value={m}>
                {m || 'ALL MODES'}
              </option>
            ))}
          </select>
        </div>
      </div>

      {myRank && (
        <div
          data-testid="my-rank-banner"
          className="rounded-xl border border-accent/50 bg-accent/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
        >
          <span className="font-semibold text-accent">
            Your Rank: #{myRank.rank} ({myRank.username})
          </span>
          <span className="font-mono text-correct">
            {myRank.netWpm} WPM · {myRank.acc ?? myRank.avgAcc ?? 0}% acc
          </span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-error/50 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </div>
      )}

      <div className="rounded-xl bg-surface border border-pending/20 overflow-hidden">
        {loading ? (
          <div className="p-6 text-sm text-pending">Loading rankings...</div>
        ) : error ? null : items.length === 0 ? (
          <div className="p-6 text-sm text-pending">No qualifying runs for this filter yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-background/40 text-xs uppercase text-pending">
                <tr>
                  <th className="px-4 py-2.5">Rank</th>
                  <th className="px-4 py-2.5">Racer</th>
                  <th className="px-4 py-2.5">WPM</th>
                  <th className="px-4 py-2.5">Accuracy</th>
                  <th className="px-4 py-2.5">Races</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pending/15">
                {items.map((row) => (
                  <tr key={row.userId || row.username}>
                    <td className="px-4 py-2.5 font-mono font-bold text-accent">#{row.rank}</td>
                    <td className="px-4 py-2.5">
                      <Link to={`/u/${encodeURIComponent(row.username)}`} className="text-correct hover:text-accent">
                        {row.username}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 font-bold text-accent">{row.netWpm ?? row.bestWpm ?? 0}</td>
                    <td className="px-4 py-2.5">{row.acc ?? row.avgAcc ?? 0}%</td>
                    <td className="px-4 py-2.5 text-pending">{row.racesInPeriod ?? row.totalRaces ?? row.races ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {!loading && data?.totalPages > 1 && (
        <nav aria-label="Leaderboard pages" className="flex flex-wrap items-center gap-3 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
            className="rounded border border-pending/30 px-3 py-1">Previous</button>
          <span>Page {page} of {data.totalPages}</span>
          <button type="button" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}
            className="rounded border border-pending/30 px-3 py-1">Next</button>
        </nav>
      )}
    </div>
  );
}
