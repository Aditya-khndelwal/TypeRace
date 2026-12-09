import React, { useState } from 'react';

export default function RoomCodeForm({ busy = false, onJoin }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  return (
    <form className="space-y-2" onSubmit={(event) => {
      event.preventDefault();
      const normalized = code.trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(normalized)) {
        setError('Enter the six-character room code.');
        return;
      }
      setError('');
      void onJoin(normalized);
    }}>
      <div className="flex gap-2">
        <input type="text" maxLength={6} value={code}
          onChange={(event) => { setCode(event.target.value.toUpperCase()); setError(''); }}
          placeholder="e.g. A7K9P2" aria-label="Room code" aria-invalid={Boolean(error)}
          className="min-w-0 flex-1 rounded-lg border border-pending/30 bg-background px-3 py-2 font-mono text-sm uppercase text-correct focus:border-accent focus:outline-none" />
        <button type="submit" disabled={!code.trim() || busy}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-background hover:opacity-90 disabled:opacity-50">
          Join
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
    </form>
  );
}
