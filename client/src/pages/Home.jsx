import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractErrorMessage, fetchLeaderboard, fetchLiveRacers, loginGuest } from '../api/client.js';
import RoomCodeForm from '../layout/RoomCodeForm.jsx';
import { Feedback } from '../layout/Feedback.jsx';
import { useAuthStore } from '../store/authStore.js';

const MODES = [
  { id: 'QUOTE', label: 'Quotes', desc: 'Classic prose and inspiring quotes' },
  { id: 'CODE', label: 'Code', desc: 'JavaScript, Python, and syntax drills' },
  { id: 'HINGLISH', label: 'Hinglish', desc: 'Everyday conversational Hinglish' },
  { id: 'NUMBERS', label: 'Numbers', desc: 'Digits, dates, and symbols' },
];

export default function Home() {
  const navigate = useNavigate();
  const { token, user, setAuth } = useAuthStore();

  const [mode, setMode] = useState('QUOTE');
  const [loadingGuest, setLoadingGuest] = useState(false);
  const [error, setError] = useState('');
  const [standings, setStandings] = useState({ state: 'loading' });
  const [live, setLive] = useState({ state: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setStandings({ state: 'loading' });
    fetchLeaderboard({ period: 'daily', mode, limit: 5 })
      .then((data) => { if (!cancelled) setStandings({ state: 'ready', items: data.items ?? [] }); })
      .catch(() => { if (!cancelled) setStandings({ state: 'error' }); });
    return () => { cancelled = true; };
  }, [mode]);

  useEffect(() => {
    let cancelled = false;
    function refresh() {
      fetchLiveRacers()
        .then((count) => {
          if (!cancelled) setLive(Number.isFinite(count) ? { state: 'ready', count } : { state: 'error' });
        })
        .catch(() => { if (!cancelled) setLive({ state: 'error' }); });
    }
    refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);

  const ensureAuth = async () => {
    if (token && user) return true;
    setLoadingGuest(true);
    setError('');
    try {
      const data = await loginGuest();
      setAuth({ token: data.token, user: data.user });
      return true;
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not start guest session'));
      return false;
    } finally {
      setLoadingGuest(false);
    }
  };

  const handleQuickRace = async () => {
    const ok = await ensureAuth();
    if (ok) {
      navigate(`/race/quick?mode=${mode}`);
    }
  };

  const handleJoinPrivate = async (code) => {
    if (await ensureAuth()) navigate('/race/' + code);
  };

  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-surface border border-pending/20 p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-correct">
            Multiplayer <span className="text-accent">Typing Arena</span>
          </h1>
          <p className="text-sm sm:text-base text-pending max-w-2xl">
            Race up to 8 players on a synced server countdown, watch live progress cars, and get
            server-verified WPM with anti-cheat protection.
          </p>
          <p role="status" className="text-sm text-correct/80">
            {live.state === 'loading' && 'Checking racers online…'}
            {live.state === 'error' && 'Racers online unavailable'}
            {live.state === 'ready' && `${live.count} racers online`}
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-error/50 bg-error/10 px-3 py-2 text-sm text-error">
            {error}
          </div>
        )}

        <div className="space-y-2">
          <div className="text-xs uppercase text-pending">Select Race Mode</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                aria-pressed={mode === m.id}
                className={`rounded-xl border p-3 text-left transition ${
                  mode === m.id
                    ? 'border-accent bg-accent/10 text-correct'
                    : 'border-pending/20 bg-background/50 text-pending hover:border-pending/40'
                }`}
              >
                <div className={`text-sm font-bold ${mode === m.id ? 'text-accent' : 'text-correct'}`}>
                  {m.label}
                </div>
                <div className="text-xs text-pending mt-0.5">{m.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={loadingGuest}
            onClick={handleQuickRace}
            className="rounded-xl bg-accent px-6 py-3 text-sm font-bold text-background hover:opacity-90 disabled:opacity-50 transition"
          >
            {loadingGuest ? 'Connecting...' : `Quick Race (${mode})`}
          </button>

          <Link
            to="/room/new"
            className="rounded-xl border border-pending/30 bg-background px-5 py-3 text-sm font-semibold text-correct hover:border-accent/50 transition"
          >
            Create Private Room
          </Link>

          <Link
            to="/practice"
            className="rounded-xl border border-pending/30 bg-background px-5 py-3 text-sm font-semibold text-pending hover:text-correct transition"
          >
            Solo Practice
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="space-y-3 rounded-xl border border-pending/20 bg-surface p-5">
          <h2 className="text-base font-bold text-correct">Join Private Room</h2>
          <p className="text-xs text-correct/75">Enter the invite code shared by the room host.</p>
          <RoomCodeForm busy={loadingGuest} onJoin={handleJoinPrivate} />
        </section>

        <div className="rounded-xl bg-surface border border-pending/20 p-5 space-y-3">
          <h2 className="text-base font-bold text-correct">Today’s Top 5</h2>
          {standings.state === 'loading' && <Feedback state="loading">Loading rankings…</Feedback>}
          {standings.state === 'error' && <Feedback state="error">Today’s rankings are unavailable.</Feedback>}
          {standings.state === 'ready' && (standings.items.length ? (
            <ol className="divide-y divide-pending/20 text-sm">
              {standings.items.slice(0, 5).map((racer) => (
                <li key={racer.userId ?? racer.username} className="flex items-center justify-between gap-2 py-1.5">
                  <Link className="min-w-0 break-words hover:text-accent" to={`/u/${encodeURIComponent(racer.username)}`}>
                    #{racer.rank} {racer.username}
                  </Link>
                  <span className="shrink-0 font-mono text-accent">{racer.netWpm} WPM</span>
                </li>
              ))}
            </ol>
          ) : <Feedback state="empty">No verified runs in this mode today.</Feedback>)}
          <div className="flex flex-wrap gap-2">
            <Link
              to="/leaderboard"
              className="rounded-lg border border-accent/50 px-4 py-2 text-xs font-semibold text-accent hover:bg-accent/10 transition"
            >
              View Leaderboards
            </Link>
            {user && !user.isGuest && (
              <Link
                to="/profile"
                className="rounded-lg border border-pending/30 px-4 py-2 text-xs font-semibold text-correct hover:border-pending transition"
              >
                My Profile &amp; Heatmap
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
