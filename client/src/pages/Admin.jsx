import React, { useCallback, useEffect, useState } from 'react';
import {
  extractErrorMessage,
  fetchAdminFlags,
  fetchAdminMetrics,
  fetchAdminTexts,
  fetchAdminUsers,
  fetchReplay,
  updateAdminFlag,
  updateAdminText,
  updateAdminUser,
} from '../api/client.js';
import { useAuthStore } from '../store/authStore.js';

export default function Admin() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState('flags');
  const [metrics, setMetrics] = useState(null);
  const [flags, setFlags] = useState([]);
  const [texts, setTexts] = useState([]);
  const [users, setUsers] = useState([]);
  const [replayData, setReplayData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [m, f, t, u] = await Promise.all([
        fetchAdminMetrics(),
        fetchAdminFlags({ limit: 50 }),
        fetchAdminTexts({ limit: 50 }),
        fetchAdminUsers({ limit: 50 }),
      ]);
      setMetrics(m);
      setFlags(Array.isArray(f?.items) ? f.items : []);
      setTexts(Array.isArray(t?.items) ? t.items : []);
      setUsers(Array.isArray(u?.items) ? u.items : []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load admin data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      void loadAll();
    } else {
      setLoading(false);
    }
  }, [user, loadAll]);

  if (user?.role !== 'ADMIN') {
    return (
      <div role="alert" className="rounded-xl bg-surface border border-error/40 p-6 text-sm text-error">
        Admin access required.
      </div>
    );
  }

  const handleFlagAction = async (flagId, action, banUser = false) => {
    try {
      await updateAdminFlag(flagId, { action, banUser });
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update flag'));
    }
  };

  const handleTextStatus = async (textId, status) => {
    try {
      await updateAdminText(textId, { status });
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update text'));
    }
  };

  const handleToggleBan = async (userId, isBanned) => {
    try {
      await updateAdminUser(userId, { isBanned: !isBanned });
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update user'));
    }
  };

  const handleInspectReplay = async (raceId, userId) => {
    try {
      const data = await fetchReplay(raceId, userId);
      setReplayData(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Replay unavailable'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-accent">Admin Console</h1>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="rounded-lg border border-pending/30 px-3 py-1.5 text-xs text-correct hover:border-accent"
        >
          Refresh
        </button>
      </div>

      {metrics && (
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-surface border border-pending/20 p-4">
            <div className="text-xs uppercase text-pending">Live Rooms</div>
            <div className="text-2xl font-bold text-accent">{metrics.liveRooms ?? 0}</div>
          </div>
          <div className="rounded-xl bg-surface border border-pending/20 p-4">
            <div className="text-xs uppercase text-pending">Active Races</div>
            <div className="text-2xl font-bold text-correct">{metrics.activeRaces ?? 0}</div>
          </div>
          <div className="rounded-xl bg-surface border border-pending/20 p-4">
            <div className="text-xs uppercase text-pending">Connected Racers</div>
            <div className="text-2xl font-bold text-correct">{metrics.totalRacers ?? 0}</div>
          </div>
          <div className="rounded-xl bg-surface border border-pending/20 p-4">
            <div className="text-xs uppercase text-pending">Open Flags</div>
            <div className="text-2xl font-bold text-error">
              {flags.filter((f) => f.status === 'OPEN').length}
            </div>
          </div>
        </section>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-error/50 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </div>
      )}

      <div className="flex gap-2">
        {[
          { id: 'flags', label: `Flags (${flags.length})` },
          { id: 'texts', label: `Texts (${texts.length})` },
          { id: 'users', label: `Users (${users.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? 'bg-accent text-background'
                : 'bg-surface border border-pending/20 text-pending hover:text-correct'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl bg-surface border border-pending/20 p-6 text-sm text-pending">
          Loading admin records...
        </div>
      ) : tab === 'flags' ? (
        <div className="rounded-xl bg-surface border border-pending/20 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-background/40 text-xs uppercase text-pending">
              <tr>
                <th className="px-4 py-2.5">Racer</th>
                <th className="px-4 py-2.5">Reasons</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pending/15">
              {flags.map((f) => {
                const uid = f.userId?._id || f.userId;
                const rid = f.raceId?._id || f.raceId;
                return (
                  <tr key={f._id}>
                    <td className="px-4 py-2.5 font-medium">{f.userId?.username || String(uid)}</td>
                    <td className="px-4 py-2.5 font-mono text-xs text-error">
                      {(f.reasons || []).join(', ')}
                    </td>
                    <td className="px-4 py-2.5 text-xs">{f.status}</td>
                    <td className="px-4 py-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleInspectReplay(rid, uid)}
                        className="rounded border border-pending/30 px-2 py-1 text-xs text-correct"
                      >
                        Replay
                      </button>
                      {f.status === 'OPEN' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleFlagAction(f._id, 'DISMISS', false)}
                            className="rounded border border-accent/50 px-2 py-1 text-xs text-accent"
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleFlagAction(f._id, 'CONFIRM', true)}
                            className="rounded bg-error px-2 py-1 text-xs font-semibold text-white"
                          >
                            Confirm &amp; Ban
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : tab === 'texts' ? (
        <div className="rounded-xl bg-surface border border-pending/20 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-background/40 text-xs uppercase text-pending">
              <tr>
                <th className="px-4 py-2.5">Mode</th>
                <th className="px-4 py-2.5">Text</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pending/15">
              {texts.map((t) => (
                <tr key={t._id}>
                  <td className="px-4 py-2.5 font-mono text-xs">{t.mode}</td>
                  <td className="px-4 py-2.5 max-w-md truncate text-pending">{t.body}</td>
                  <td className="px-4 py-2.5 text-xs">{t.status}</td>
                  <td className="px-4 py-2.5 flex gap-2">
                    {t.status !== 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => void handleTextStatus(t._id, 'ACTIVE')}
                        className="rounded bg-accent px-2.5 py-1 text-xs font-semibold text-background"
                      >
                        Approve
                      </button>
                    )}
                    {t.status !== 'DISABLED' && (
                      <button
                        type="button"
                        onClick={() => void handleTextStatus(t._id, 'DISABLED')}
                        className="rounded border border-error/50 px-2.5 py-1 text-xs text-error"
                      >
                        Disable
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl bg-surface border border-pending/20 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-background/40 text-xs uppercase text-pending">
              <tr>
                <th className="px-4 py-2.5">Username</th>
                <th className="px-4 py-2.5">Email</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pending/15">
              {users.map((u) => (
                <tr key={u._id || u.id}>
                  <td className="px-4 py-2.5 font-medium">{u.username}</td>
                  <td className="px-4 py-2.5 text-pending">{u.email}</td>
                  <td className="px-4 py-2.5 text-xs">{u.role}</td>
                  <td className="px-4 py-2.5 text-xs">
                    {u.isBanned ? <span className="text-error">Banned</span> : 'Active'}
                  </td>
                  <td className="px-4 py-2.5">
                    {u.role !== 'ADMIN' && (
                      <button
                        type="button"
                        onClick={() => void handleToggleBan(u._id || u.id, u.isBanned)}
                        className="rounded border border-pending/30 px-2.5 py-1 text-xs text-correct hover:border-accent"
                      >
                        {u.isBanned ? 'Unban' : 'Ban'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {replayData && (
        <div className="rounded-xl bg-surface border border-accent/40 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-accent">Keystroke Replay Inspection</h2>
            <button
              type="button"
              onClick={() => setReplayData(null)}
              className="text-xs text-pending hover:text-correct"
            >
              Close
            </button>
          </div>
          <div className="text-xs font-mono text-pending">
            Events: {replayData.keys?.length || 0} · Checksum verified:{' '}
            {String(replayData.checksumValid ?? true)}
          </div>
        </div>
      )}
    </div>
  );
}
