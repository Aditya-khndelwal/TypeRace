import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractErrorMessage, registerUser } from '../api/client.js';
import { useAuthStore } from '../store/authStore.js';

export default function Register() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await registerUser({ username, email, password });
      setAuth({ token: data.accessToken, user: data.user });
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <div className="rounded-xl bg-surface border border-pending/20 p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-accent">Create Account</h1>
          <p className="text-sm text-pending mt-1">
            Save personal bests, practice key heatmaps, and compete on leaderboards.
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-username" className="block text-xs uppercase text-pending mb-1">
              Username
            </label>
            <input
              id="reg-username"
              type="text"
              required
              minLength={3}
              maxLength={24}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="neha_types"
              className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs uppercase text-pending mb-1">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="neha@example.com"
              className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs uppercase text-pending mb-1">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct focus:outline-none focus:border-accent"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50 transition"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-xs text-pending text-center">
          Already have an account?{' '}
          <Link to="/login" className="text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
