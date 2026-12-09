import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPrivateRoom, extractErrorMessage } from '../api/client.js';
import RoomCodeForm from '../layout/RoomCodeForm.jsx';
import { useToastStore } from '../store/toastStore.js';

const MODES = ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'];

export default function CreateRoom() {
  const navigate = useNavigate();

  const [mode, setMode] = useState('QUOTE');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [createdRoom, setCreatedRoom] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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

  const inviteUrl = createdRoom ? new URL('/race/' + createdRoom.code, window.location.origin).href : '';
  const copyInvite = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus('');
      useToastStore.getState().showToast(label + ' copied.');
    } catch {
      setCopyStatus('Select the invite field to copy it manually.');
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
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void copyInvite(createdRoom.code, 'Room code')}
                className="rounded border border-accent/50 px-3 py-2 text-sm text-accent">Copy code</button>
              <button type="button" onClick={() => void copyInvite(inviteUrl, 'Invite link')}
                className="rounded border border-accent/50 px-3 py-2 text-sm text-accent">Copy invite link</button>
            </div>
            <input aria-label="Invite link" value={inviteUrl} readOnly onFocus={(event) => event.currentTarget.select()}
              className="w-full rounded border border-pending/30 bg-background px-3 py-2 text-sm" />
            {copyStatus && <p role="status" className="text-sm text-accent">{copyStatus}</p>}
            <button
              type="button"
              onClick={() => navigate(`/race/${createdRoom.code}`)}
              className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-background hover:opacity-90 transition"
            >
              Enter Waiting Room
            </button>
          </div>
        )}
        <section className="space-y-2 border-t border-pending/20 pt-4">
          <h2 className="text-sm font-bold">Join an existing room</h2>
          <RoomCodeForm onJoin={(code) => navigate('/race/' + code)} />
        </section>
      </div>
    </div>
  );
}
