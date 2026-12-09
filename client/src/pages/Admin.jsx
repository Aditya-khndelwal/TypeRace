import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import AdminReplay from './AdminReplay.jsx';

export default function Admin() {
  const [tab, setTab] = useState('flags');
  const [metrics, setMetrics] = useState(null);
  const [flags, setFlags] = useState([]);
  const [texts, setTexts] = useState([]);
  const [users, setUsers] = useState([]);
  const [replayData, setReplayData] = useState(null);
  const [replayTarget, setReplayTarget] = useState(null);
  const [replayError, setReplayError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState({});
  const loadId = useRef(0);

  const loadAll = useCallback(async () => {
    const requestId = ++loadId.current;
    setLoading(true);
    setError('');
    try {
      const [m, f, t, u] = await Promise.all([
        fetchAdminMetrics(),
        fetchAdminFlags({ limit: 20, page: tab === 'flags' ? page : 1 }),
        fetchAdminTexts({ limit: 20, page: tab === 'texts' ? page : 1 }),
        fetchAdminUsers({ limit: 20, page: tab === 'users' ? page : 1 }),
      ]);
      if (requestId !== loadId.current) return;
      setMetrics(m);
      setFlags(Array.isArray(f?.items) ? f.items : []);
      setTexts(Array.isArray(t?.items) ? t.items : []);
      setUsers(Array.isArray(u?.items) ? u.items : []);
      setPages({ flags: f?.totalPages, texts: t?.totalPages, users: u?.totalPages });
    } catch (err) {
      if (requestId === loadId.current) setError(extractErrorMessage(err, 'Failed to load admin data'));
    } finally {
      if (requestId === loadId.current) setLoading(false);
    }
  }, [page, tab]);

  useEffect(() => {
    void loadAll();
    return () => { loadId.current += 1; };
  }, [loadAll]);

  useEffect(() => {
    if (!replayTarget) return undefined;
    let cancelled = false;
    fetchReplay(replayTarget.raceId, replayTarget.userId)
      .then((data) => { if (!cancelled) setReplayData(data); })
      .catch((err) => { if (!cancelled) setReplayError(extractErrorMessage(err, 'Replay unavailable')); });
    return () => { cancelled = true; };
  }, [replayTarget]);

  const moderate = async (update, successMessage) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await update();
      setNotice(successMessage);
      await loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not save the moderation action'));
    } finally {
      setSaving(false);
    }
  };

  const handleInspectReplay = (raceId, userId) => {
    setReplayData(null);
    setReplayError('');
    setReplayTarget({ raceId, userId });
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
            <div className="text-2xl font-bold text-accent">{metrics.totalRacers === undefined ? 'Unavailable' : metrics.liveRooms}</div>
          </div>
          <div className="rounded-xl bg-surface border border-pending/20 p-4">
            <div className="text-xs uppercase text-pending">Active Races</div>
            <div className="text-2xl font-bold text-correct">{metrics.activeRaces ?? 'Unavailable'}</div>
          </div>
          <div className="rounded-xl bg-surface border border-pending/20 p-4">
            <div className="text-xs uppercase text-pending">Connected Racers</div>
            <div className="text-2xl font-bold text-correct">{metrics.totalRacers ?? 'Unavailable'}</div>
          </div>
          <div className="rounded-xl bg-surface border border-pending/20 p-4">
            <div className="text-xs uppercase text-pending">Open Flags</div>
            <div className="text-2xl font-bold text-error">
              {metrics.totals?.openFlags ?? flags.filter((f) => f.status === 'OPEN').length}
            </div>
          </div>
        </section>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-error/50 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </div>
      )}

      {notice && <p role="status" className="text-accent">{notice}</p>}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'flags', label: 'Flags' },
          { id: 'texts', label: 'Texts' },
          { id: 'users', label: 'Users' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            disabled={saving}
            onClick={() => { setPage(1); setTab(t.id); }}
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
      ) : { flags, texts, users }[tab].length === 0 ? (
        <p role="status" className="rounded-xl bg-surface p-5">No {tab} to show.</p>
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
                        onClick={() => handleInspectReplay(rid, uid)}
                        className="rounded border border-pending/30 px-2 py-1 text-xs text-correct"
                      >
                        Replay
                      </button>
                      {f.status === 'OPEN' && (
                        <>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void moderate(() => updateAdminFlag(f._id, { action: 'DISMISS' }), 'Flag dismissed.')}
                            className="rounded border border-accent/50 px-2 py-1 text-xs text-accent"
                          >
                            Dismiss
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void moderate(() => updateAdminFlag(f._id, { action: 'CONFIRM' }), 'Flag confirmed.')}
                            className="rounded border border-error/50 px-2 py-1 text-xs text-error"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            disabled={saving || f.userId?.role === 'ADMIN'}
                            onClick={() => void moderate(() => updateAdminFlag(f._id, { action: 'CONFIRM', banUser: true }), 'Flag confirmed and racer banned.')}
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
                          disabled={saving}
                          onClick={() => void moderate(() => updateAdminText(t._id, { status: 'ACTIVE' }), 'Text approved.')}
                        className="rounded bg-accent px-2.5 py-1 text-xs font-semibold text-background"
                      >
                        Approve
                      </button>
                    )}
                    {t.status !== 'DISABLED' && (
                      <button
                        type="button"
                          disabled={saving}
                          onClick={() => void moderate(() => updateAdminText(t._id, { status: 'DISABLED' }), 'Text disabled.')}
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
                        disabled={saving}
                        onClick={() => void moderate(() => updateAdminUser(u._id || u.id, { isBanned: !u.isBanned }), u.isBanned ? 'Racer unbanned.' : 'Racer banned.')}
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

      {pages[tab] > 1 && (
        <nav aria-label="Admin record pages" className="flex flex-wrap items-center gap-3 text-sm">
          <button type="button" disabled={loading || saving || page <= 1}
            onClick={() => setPage(page - 1)} className="rounded border border-pending/30 px-3 py-1">Previous</button>
          <span>Page {page} of {pages[tab]}</span>
          <button type="button" disabled={loading || saving || page >= pages[tab]}
            onClick={() => setPage(page + 1)} className="rounded border border-pending/30 px-3 py-1">Next</button>
        </nav>
      )}

      {replayTarget && !replayData && !replayError && <p role="status">Loading replay…</p>}
      {replayError && <p role="alert" className="text-error">{replayError}</p>}
      {replayData && (
        <AdminReplay replay={replayData} onClose={() => { setReplayTarget(null); setReplayData(null); }} />
      )}
    </div>
  );
}
