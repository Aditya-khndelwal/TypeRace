import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Toast } from '../layout/Feedback.jsx';
import { useAuthStore } from '../store/authStore.js';

function navLinkClass({ isActive }) {
  return `px-2.5 py-1.5 rounded-lg text-sm font-medium transition ${
    isActive ? 'bg-accent/15 text-accent' : 'text-pending hover:text-correct'
  }`;
}

export default function Layout({ children }) {
  const { user, token, logout } = useAuthStore();
  const navigate = useNavigate();

  const isLoggedIn = Boolean(token && user);
  const isGuest = Boolean(user?.isGuest);
  const isAdmin = user?.role === 'ADMIN';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-background text-correct flex flex-col">
      <header className="border-b border-pending/20 bg-surface/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 flex-wrap">
            <Link to="/" className="text-lg font-extrabold tracking-tight text-accent">
              TypeRace
            </Link>
            <nav className="flex items-center gap-1 flex-wrap" aria-label="Primary">
              <NavLink to="/" end className={navLinkClass}>
                Home
              </NavLink>
              <NavLink to="/practice" className={navLinkClass}>
                Practice
              </NavLink>
              <NavLink to="/leaderboard" className={navLinkClass}>
                Leaderboard
              </NavLink>
              {isLoggedIn && !isGuest && (
                <NavLink to="/texts/submit" className={navLinkClass}>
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

          <div className="flex items-center gap-2 text-sm">
            {isLoggedIn ? (
              <>
                {!isGuest ? (
                  <Link
                    to={`/u/${encodeURIComponent(user.username)}`}
                    className="px-2.5 py-1 rounded-lg bg-background border border-pending/20 text-correct hover:border-accent/50 transition"
                  >
                    {user.username || user.name}
                  </Link>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-background border border-pending/20 text-pending">
                    {user.name || 'Guest'} (Guest)
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded-lg border border-pending/30 text-pending hover:text-correct hover:border-pending transition"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-lg border border-pending/30 text-correct hover:border-accent/50 transition"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-3 py-1.5 rounded-lg bg-accent text-background font-semibold hover:opacity-90 transition"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 min-w-0 max-w-6xl w-full mx-auto px-4 py-6">{children}</main>
      <Toast />
    </div>
  );
}
