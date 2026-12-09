import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createPrivateRoom, extractErrorMessage } from '../api/client.js';
import { useAuthStore } from '../store/authStore.js';

const MODES = ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'];

export default function CreateRoom() {
  const navigate = useNavigate();
  const { token, user } = useAuthStore();
  const isGuest = Boolean(user?.isGuest);

  const [mode, setMode] = useState('QUOTE');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [createdRoom, setCreatedRoom] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!token || !user || isGuest) {
    return (
      <div className="max-w-md mx-auto py-8">
        <div className="rounded-xl bg-surface border border-pending/20 p-6 space-y-4">
          <h1 className="text-xl font-bold text-accent">Racer Account Required</h1>
          <p className="text-sm text-pending">
            Guests can join private rooms with a code, but creating a private room requires a
            registered racer account.
          </p>
          <div className="flex gap-2">
            <Link
              to="/login"
              className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-background"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="rounded-lg border border-pending/30 px-4 py-2 text-sm text-correct"
            >
              Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const room = await createPrivateRoom({ mode, maxPlayers: Number(maxPlayers) });
      setCreatedRoom(room);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create room'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto py-6">
      <div className="rounded-xl bg-surface border border-pending/20 p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-accent">Create Private Room</h1>
          <p className="text-sm text-pending mt-1">
            Configure your room and share the 6-character code with friends.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-error/50 bg-error/10 px-3 py-2 text-sm text-error">
            {error}
          </div>
        )}

        {!createdRoom ? (
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label htmlFor="room-mode" className="block text-xs uppercase text-pending mb-1">
                Text Mode
              </label>
              <select
                id="room-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct"
              >
                {MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="room-max" className="block text-xs uppercase text-pending mb-1">
                Max Racers (2–8)
              </label>
              <input
                id="room-max"
                type="number"
                min={2}
                max={8}
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(e.target.value)}
                className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-background hover:opacity-90 disabled:opacity-50 transition"
            >
              {loading ? 'Creating...' : 'Create Room'}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg bg-background border border-accent/40 p-4 text-center space-y-1">
              <div className="text-xs uppercase text-pending">Room Code</div>
              <div className="text-3xl font-mono font-extrabold tracking-widest text-accent">
                {createdRoom.code}
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/race/${createdRoom.code}`)}
              className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-background hover:opacity-90 transition"
            >
              Enter Waiting Room
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
