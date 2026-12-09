import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { extractErrorMessage, loginGuest, loginUser } from '../api/client.js';
import { useAuthStore } from '../store/authStore.js';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((s) => s.setAuth);
  const redirectTo = location.state?.from || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [guestName, setGuestName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await loginUser({ email, password });
      setAuth({ token: data.accessToken, user: data.user });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password'));
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await loginGuest(guestName.trim() || undefined);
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
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not start guest session'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <div className="rounded-xl bg-surface border border-pending/20 p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-accent">Sign in to TypeRace</h1>
          <p className="text-sm text-pending mt-1">
            Track your WPM, unlock ghost replays, and climb the leaderboards.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-error/50 bg-error/10 px-3 py-2 text-sm text-error"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs uppercase text-pending mb-1">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="racer@demo.com"
              className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs uppercase text-pending mb-1">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct focus:outline-none focus:border-accent"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50 transition"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="border-t border-pending/20 pt-4 space-y-3">
          <div className="text-xs uppercase text-pending">Or race immediately as a guest</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Guest nickname (optional)"
              aria-label="Guest nickname"
              className="flex-1 rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct focus:outline-none focus:border-accent"
            />
            <button
              type="button"
              disabled={loading}
              onClick={handleGuest}
              className="rounded-lg border border-accent/60 px-4 py-2 text-sm font-semibold text-accent hover:bg-accent/10 disabled:opacity-50 transition"
            >
              Play as Guest
            </button>
          </div>
        </div>

        <p className="text-xs text-pending text-center">
          New to TypeRace?{' '}
          <Link to="/register" className="text-accent hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
