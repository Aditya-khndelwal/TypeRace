import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractErrorMessage, loginGuest } from '../api/client.js';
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
  const [joinCode, setJoinCode] = useState('');
  const [loadingGuest, setLoadingGuest] = useState(false);
  const [error, setError] = useState('');

  const ensureAuth = async () => {
    if (token && user) return true;
    setLoadingGuest(true);
    setError('');
    try {
      const data = await loginGuest();
      setAuth({
        token: data.accessToken,
        user: {
          id: data.guest.userId,
          userId: data.guest.userId,
          name: data.guest.name,
          role: 'GUEST',
          isGuest: true,
        },
      });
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

  const handleJoinPrivate = async (e) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    const ok = await ensureAuth();
    if (ok) {
      navigate(`/race/${cleaned}`);
    }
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
            to="/create-room"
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
        <form
          onSubmit={handleJoinPrivate}
          className="rounded-xl bg-surface border border-pending/20 p-5 space-y-3"
        >
          <h2 className="text-base font-bold text-correct">Join Private Room</h2>
          <p className="text-xs text-pending">
            Have a 6-character invite code from a friend? Enter it below.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={8}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="e.g. A7K9P2"
              aria-label="Room code"
              className="flex-1 rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm font-mono uppercase text-correct focus:outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={!joinCode.trim() || loadingGuest}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50 transition"
            >
              Join
            </button>
          </div>
        </form>

        <div className="rounded-xl bg-surface border border-pending/20 p-5 space-y-3">
          <h2 className="text-base font-bold text-correct">Leaderboards &amp; Stats</h2>
          <p className="text-xs text-pending">
            Compare your net WPM across daily, weekly, and all-time rankings, or inspect your key
            accuracy heatmap.
          </p>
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
