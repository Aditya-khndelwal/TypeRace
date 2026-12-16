import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CarSideSvg } from '../components/CarSvg.jsx';
import { extractErrorMessage, fetchLeaderboard, loginGuest } from '../api/client.js';
import { useCarSelection } from '../hooks/useCarSelection.js';
import { useAuthStore } from '../store/authStore.js';

const MODES = [
  { id: 'QUOTE', label: 'English quotes', desc: 'Natural language', badge: '“”' },
  { id: 'CODE', label: 'Code snippets', desc: 'Syntax and symbols', badge: '{ }' },
  { id: 'HINGLISH', label: 'Hinglish', desc: 'Everyday mix', badge: 'HI' },
  { id: 'NUMBERS', label: 'Numbers', desc: 'Digits & punctuation', badge: '09' },
];

export default function Home() {
  const navigate = useNavigate();
  const { token, user, setAuth } = useAuthStore();
  const { selectedCar, setSelectedCar, cars } = useCarSelection();

  const [mode, setMode] = useState('QUOTE');
  const [joinCode, setJoinCode] = useState('');
  const [loadingGuest, setLoadingGuest] = useState(false);
  const [topFive, setTopFive] = useState([]);
  const [error, setError] = useState('');

  const activeCarIndex = cars.findIndex((c) => c.id === selectedCar);
  const activeCar = cars[activeCarIndex >= 0 ? activeCarIndex : 0];
  const activeModeObj = MODES.find((m) => m.id === mode) || MODES[0];

  useEffect(() => {
    let cancelled = false;
    fetchLeaderboard({ period: 'daily', mode })
      .then((res) => {
        if (!cancelled && Array.isArray(res?.items)) {
          setTopFive(res.items.slice(0, 5));
        }
      })
      .catch(() => {
        if (!cancelled) setTopFive([]);
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const ensureAuth = async () => {
    if (token && user) return true;
    setLoadingGuest(true);
    setError('');
    try {
      const data = await loginGuest();
      setAuth({
        token: data.accessToken || data.token,
        user: data.user || {
          id: data.guest?.userId,
          userId: data.guest?.userId,
          name: data.guest?.name || 'Guest',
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

  const stepCar = (delta) => {
    const nextIdx = (activeCarIndex + delta + cars.length) % cars.length;
    setSelectedCar(cars[nextIdx].id);
  };

  return (
    <div className="space-y-8">
      {/* Decorative top racing ticks */}
      <div className="flex items-center gap-1.5" aria-hidden="true">
        <span className="h-1.5 w-3 -skew-x-12 bg-accent inline-block" />
        <span className="h-1.5 w-3 -skew-x-12 bg-accent inline-block" />
      </div>

      {/* Hero + Interactive Car Garage */}
      <section className="relative overflow-hidden rounded-2xl bg-[#13161D] border border-pending/20 p-6 sm:p-10">
        {/* Subtle grid backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(to right, #334155 1px, transparent 1px), linear-gradient(to bottom, #334155 1px, transparent 1px)',
            backgroundSize: '96px 96px',
          }}
        />
        {/* Diagonal racing stripes + oversized car number watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 top-0 bottom-0 hidden lg:flex items-stretch gap-4 opacity-90"
        >
          <div className="w-14 -skew-x-12 bg-accent" />
          <div className="w-10 -skew-x-12 bg-correct/90" />
          <span className="self-center ml-2 text-[150px] font-black italic leading-none text-transparent select-none [-webkit-text-stroke:1.5px_rgba(148,163,184,0.22)]">
            {activeCar.code}
          </span>
        </div>

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left column */}
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-pending">
              <span className="text-accent">⚑</span>
              <span>Multiplayer Typing Arena</span>
            </div>

            <h1
              aria-label="Multiplayer Typing Arena — Built for Fast Fingers."
              className="text-4xl sm:text-5xl font-black italic tracking-tight leading-[1.02] uppercase"
            >
              <span className="block text-correct">Built for</span>
              <span className="block text-accent">Fast Fingers.</span>
            </h1>

            <p className="text-sm text-pending">One passage. Up to 8 racers.</p>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-error/50 bg-error/10 px-3 py-2 text-xs text-error"
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={loadingGuest}
                onClick={handleQuickRace}
                className="rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-background hover:opacity-90 disabled:opacity-50 transition"
              >
                {loadingGuest ? 'Connecting...' : 'Quick race →'}
              </button>

              <form onSubmit={handleJoinPrivate} className="flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Room code"
                  aria-label="Room code"
                  className="w-28 rounded-lg border border-pending/35 bg-background/60 px-3 py-2.5 text-xs font-mono uppercase text-correct placeholder:text-pending focus:outline-none focus:border-accent"
                />
                <button
                  type="submit"
                  disabled={!joinCode.trim() || loadingGuest}
                  className="rounded-lg border border-pending/35 bg-background/60 px-4 py-2.5 text-sm font-semibold text-correct hover:border-accent/60 disabled:opacity-60 transition"
                >
                  Join with code
                </button>
              </form>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-xs font-medium text-correct/85">
              <Link to="/create-room" className="hover:text-accent transition">
                Create room
              </Link>
              <Link to="/practice" className="hover:text-accent transition">
                Solo practice
              </Link>
              <Link to="/typing-lab" className="hover:text-accent transition">
                Offline typing
              </Link>
            </div>
          </div>

          {/* Right column: Car Preview + Selector */}
          <div className="lg:col-span-6 flex flex-col items-center space-y-5">
            <div className="w-full max-w-md py-2">
              <CarSideSvg carId={activeCar.id} className="w-full h-auto drop-shadow-2xl" />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-[0.18em] text-pending mr-1">
                Car · Preview
              </span>
              <button
                type="button"
                aria-label="Previous car"
                onClick={() => stepCar(-1)}
                className="h-12 w-8 rounded-lg border border-pending/25 bg-background/70 text-pending hover:text-correct hover:border-pending flex items-center justify-center transition"
              >
                ‹
              </button>

              {cars.map((car) => {
                const isSelected = car.id === activeCar.id;
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => setSelectedCar(car.id)}
                    className={`relative rounded-lg border px-2.5 py-1.5 text-left transition min-w-[92px] ${
                      isSelected
                        ? 'border-accent bg-accent/10'
                        : 'border-pending/20 bg-background/50 hover:border-pending/40'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute right-1.5 top-1 text-[10px] font-bold text-accent">
                        ✓
                      </span>
                    )}
                    <div className="w-16 h-6 mx-auto">
                      <CarSideSvg carId={car.id} className="w-full h-full" />
                    </div>
                    <div
                      className={`mt-0.5 text-[9px] font-mono uppercase tracking-wider text-center ${
                        isSelected ? 'text-accent' : 'text-pending'
                      }`}
                    >
                      {car.code} {car.name}
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                aria-label="Next car"
                onClick={() => stepCar(1)}
                className="h-12 w-8 rounded-lg border border-pending/25 bg-background/70 text-pending hover:text-correct hover:border-pending flex items-center justify-center transition"
              >
                ›
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Split: Text mode + Today's top 5 */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <div>
            <h2 className="text-base font-bold text-correct">Text mode</h2>
            <p className="text-xs text-pending">Choose the passage type for your next quick race.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`rounded-xl border p-4 flex items-center justify-between gap-3 text-left transition ${
                    active
                      ? 'border-accent bg-surface'
                      : 'border-pending/20 bg-surface/50 hover:border-pending/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-background border border-pending/20 text-xs font-mono text-pending">
                      {m.badge}
                    </span>
                    <div>
                      <div className="text-sm font-bold text-correct">{m.label}</div>
                      <div className="text-xs text-pending">{m.desc}</div>
                    </div>
                  </div>
                  {active && <span className="h-2.5 w-2.5 rounded-full bg-accent shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-correct">Today&apos;s top 5</h2>
              <p className="text-xs text-pending">
                Daily leaderboard · {activeModeObj.label}
              </p>
            </div>
            <Link to="/leaderboard" className="text-xs font-semibold text-accent hover:underline">
              View all
            </Link>
          </div>

          <div className="rounded-xl bg-surface/60 border border-pending/20 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-pending/15 text-[10px] font-mono uppercase tracking-wider text-pending">
              <span>Racer</span>
              <span>Net WPM</span>
            </div>
            {topFive.length === 0 ? (
              <div className="px-4 py-6 text-xs text-pending text-center">
                No verified daily runs for {activeModeObj.label} yet. Be the first!
              </div>
            ) : (
              <ul className="divide-y divide-pending/10">
                {topFive.map((row) => (
                  <li
                    key={row.userId || row.username}
                    className="flex items-center justify-between px-4 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <Link
                        to={`/u/${row.username}`}
                        className="text-correct hover:text-accent transition font-mono"
                      >
                        #{row.rank} {row.username}
                      </Link>
                    </div>
                    <span className="font-mono font-bold text-accent">{row.netWpm}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
