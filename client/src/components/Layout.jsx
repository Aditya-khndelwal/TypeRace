import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { fetchLiveRacers } from '../api/client.js';
import ShortcutsModal from './ShortcutsModal.jsx';
import { Toast } from '../layout/Feedback.jsx';
import { useAuthStore } from '../store/authStore.js';

function navLinkClass({ isActive }) {
  return `relative px-2 py-2 text-sm font-medium transition ${
    isActive
      ? 'text-correct after:absolute after:bottom-0 after:left-1 after:right-1 after:h-0.5 after:bg-accent after:rounded-full'
      : 'text-pending hover:text-correct'
  }`;
}

export default function Layout({ children }) {
  const { user, token, logout } = useAuthStore();
  const navigate = useNavigate();

  const [serverOnline, setServerOnline] = useState(true);
  const [liveRacers, setLiveRacers] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      const inInput = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable;
      if (e.key === 'Escape') {
        setShortcutsOpen(false);
        setMobileOpen(false);
      } else if (e.key === '?' && !inInput) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isLoggedIn = Boolean(token && user);
  const isGuest = Boolean(user?.isGuest);
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const count =
          typeof fetchLiveRacers === 'function' ? await fetchLiveRacers() : 0;
        if (!active) return;
        setServerOnline(true);
        setLiveRacers(Number(count) || 0);
      } catch {
        if (active) setServerOnline(false);
      }
    };
    void poll();
    const timer = setInterval(poll, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-background text-correct flex flex-col">
      <header className="border-b border-pending/15 bg-background/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5 group">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-accent text-background shadow-sm">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" strokeLinecap="round" />
                </svg>
              </span>
              <span className="text-lg font-black italic tracking-wider text-correct group-hover:text-accent transition">
                TYPERACE
              </span>
            </Link>

            <nav className="hidden sm:flex items-center gap-4" aria-label="Primary">
              <NavLink to="/" end className={navLinkClass}>
                Arena
              </NavLink>
              <NavLink to="/leaderboard" className={navLinkClass}>
                Leaderboard
              </NavLink>
              <NavLink to="/practice" className={navLinkClass}>
                Practice
              </NavLink>
              {isLoggedIn && !isGuest && (
                <NavLink to="/submit-text" className={navLinkClass}>
                  Submit Text
                </NavLink>
              )}
              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin
                </NavLink>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <div className="hidden md:flex items-center gap-2 rounded-full border border-pending/20 bg-surface/60 px-3 py-1 text-xs font-mono text-pending">
              <span
                className={`h-2 w-2 rounded-full ${serverOnline ? 'bg-accent' : 'bg-error'}`}
                aria-hidden="true"
              />
              <span>{serverOnline ? 'Server online' : 'Offline'}</span>
              <span>·</span>
              <span>
                {liveRacers} {liveRacers === 1 ? 'racer' : 'racers'} online
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-pending/25 text-xs font-mono text-pending hover:text-accent hover:border-accent/50 transition"
            >
              ?
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className="sm:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-pending/25 text-correct hover:border-accent/60"
            >
              ☰
            </button>

            {isLoggedIn ? (
              <>
                {!isGuest ? (
                  <Link
                    to="/profile"
                    className="px-3 py-1.5 rounded-lg bg-surface border border-pending/25 text-xs font-mono text-correct hover:border-accent/60 transition"
                  >
                    {user.username || user.name}
                  </Link>
                ) : (
                  <span className="px-3 py-1.5 rounded-lg bg-surface border border-pending/25 text-xs font-mono text-pending">
                    {user.name || 'Guest'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded-lg border border-pending/25 text-xs font-medium text-pending hover:text-correct hover:border-pending transition"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/register"
                  className="px-3 py-1.5 text-sm font-medium text-pending hover:text-correct transition"
                >
                  Register
                </Link>
                <Link
                  to="/login"
                  className="px-4 py-1.5 rounded-lg bg-accent text-background text-sm font-bold hover:opacity-90 transition"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="sm:hidden border-t border-pending/15 bg-surface px-4 py-3 flex flex-col gap-2"
          >
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Arena
            </NavLink>
            <NavLink to="/leaderboard" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Leaderboard
            </NavLink>
            <NavLink to="/practice" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Practice
            </NavLink>
            {isLoggedIn && !isGuest && (
              <NavLink to="/submit-text" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                Submit Text
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                Admin
              </NavLink>
            )}
          </nav>
        )}
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">{children}</main>
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <Toast />
    </div>
  );
}
