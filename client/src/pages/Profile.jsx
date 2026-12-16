import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AchievementBadges from '../components/AchievementBadges.jsx';
import KeyHeatmap from '../components/KeyHeatmap.jsx';
import ReplayPlayer from '../components/ReplayPlayer.jsx';
import { extractErrorMessage, fetchReplay, fetchUserStats, fetchWeakKeys } from '../api/client.js';
import { useAuthStore } from '../store/authStore.js';

export default function Profile() {
  const { username: routeUsername } = useParams();
  const { user, token } = useAuthStore();
  const targetUsername = routeUsername || user?.username;
  const isOwnProfile = Boolean(
    token && user && !user.isGuest && targetUsername && user.username === targetUsername
  );

  const [profile, setProfile] = useState(null);
  const [weakKeys, setWeakKeys] = useState([]);
  const [weakError, setWeakError] = useState('');
  const [replay, setReplay] = useState(null);
  const [replayLoading, setReplayLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!targetUsername) {
      setLoading(false);
      setError('Sign in or provide a username to view a profile.');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    setWeakError('');

    Promise.all([
      fetchUserStats(targetUsername),
      isOwnProfile ? fetchWeakKeys().catch((err) => {
        if (!cancelled) setWeakError(extractErrorMessage(err, 'Could not load key accuracy'));
        return { keys: [] };
      }) : Promise.resolve({ keys: [] }),
    ])
      .then(([statsData, weakData]) => {
        if (cancelled) return;
        setProfile(statsData);
        setWeakKeys(Array.isArray(weakData?.keys) ? weakData.keys : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractErrorMessage(err, 'Failed to load profile'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [targetUsername, isOwnProfile]);

  if (loading) {
    return (
      <div className="rounded-xl bg-surface border border-pending/20 p-6 text-sm text-pending">
        Loading profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div role="alert" className="rounded-xl bg-surface border border-error/40 p-6 text-sm text-error">
        {error || 'Profile not found'}
      </div>
    );
  }

  const { kpis = {}, trendSeries = [], recentRaces = [] } = profile;

  const handleWatchReplay = async (raceId) => {
    if (!profile?.user?.id) return;
    setReplayLoading(true);
    try {
      const data = await fetchReplay(raceId, profile.user.id);
      setReplay(data);
    } catch {
      setReplay(null);
    } finally {
      setReplayLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-accent">{profile.user?.username}</h1>
          <p className="text-xs text-pending">
            Role: {profile.user?.role} · Member since{' '}
            {profile.user?.createdAt ? new Date(profile.user.createdAt).toLocaleDateString() : '-'}
          </p>
        </div>
      </div>

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-surface border border-pending/20 p-4">
          <div className="text-xs uppercase text-pending">Races</div>
          <div className="text-2xl font-bold text-correct mt-1">{kpis.races ?? 0}</div>
        </div>
        <div className="rounded-xl bg-surface border border-pending/20 p-4">
          <div className="text-xs uppercase text-pending">Best WPM</div>
          <div className="text-2xl font-bold text-accent mt-1">{kpis.bestWpm ?? 0}</div>
        </div>
        <div className="rounded-xl bg-surface border border-pending/20 p-4">
          <div className="text-xs uppercase text-pending">Avg WPM</div>
          <div className="text-2xl font-bold text-correct mt-1">{kpis.avgWpm ?? 0}</div>
        </div>
        <div className="rounded-xl bg-surface border border-pending/20 p-4">
          <div className="text-xs uppercase text-pending">Avg Accuracy</div>
          <div className="text-2xl font-bold text-correct mt-1">{kpis.avgAcc ?? 0}%</div>
        </div>
      </section>

      <AchievementBadges kpis={kpis} />

      <section className="rounded-xl bg-surface border border-pending/20 p-5 space-y-3">
        <h2 className="text-base font-bold text-correct">WPM and Accuracy Trends</h2>
        {trendSeries.length === 0 ? (
          <div className="text-sm text-pending">No verified races recorded yet.</div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2B303B" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v) => new Date(v).toLocaleDateString()}
                  stroke="#5B6170"
                  fontSize={11}
                />
                <YAxis yAxisId="speed" stroke="#FACC15" fontSize={11} />
                <YAxis yAxisId="accuracy" orientation="right" domain={[0, 100]} unit="%" stroke="#E8EAF0" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1A1D24', borderColor: '#5B6170' }}
                  formatter={(value, name) => [name === 'Accuracy' ? value + '%' : value, name]}
                  labelFormatter={(v) => new Date(v).toLocaleString()}
                />
                <Line yAxisId="speed" type="monotone" dataKey="netWpm" name="Net WPM" stroke="#FACC15" strokeWidth={2} dot={{ r: 3 }} />
                <Line yAxisId="accuracy" type="monotone" dataKey="acc" name="Accuracy" stroke="#E8EAF0" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {isOwnProfile && (weakError ? <p role="alert" className="text-error">{weakError}</p> : <KeyHeatmap weakKeys={weakKeys} />)}

      <section className="rounded-xl bg-surface border border-pending/20 overflow-hidden">
        <div className="px-4 py-3 border-b border-pending/15">
          <h2 className="text-base font-bold text-correct">Recent Races</h2>
        </div>
        {recentRaces.length === 0 ? (
          <div className="p-5 text-sm text-pending">No races yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-background/40 text-xs uppercase text-pending">
                <tr>
                  <th className="px-4 py-2.5">Mode</th>
                  <th className="px-4 py-2.5">Place</th>
                  <th className="px-4 py-2.5">Net WPM</th>
                  <th className="px-4 py-2.5">Accuracy</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Replay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pending/15">
                {recentRaces.map((r) => (
                  <tr key={r.raceId}>
                    <td className="px-4 py-2.5 font-mono text-xs text-pending">{r.mode}</td>
                    <td className="px-4 py-2.5">{r.dnf ? 'DNF' : `#${r.place || '-'}`}</td>
                    <td className="px-4 py-2.5 font-bold text-accent">{r.netWpm}</td>
                    <td className="px-4 py-2.5">{r.acc}%</td>
                    <td className="px-4 py-2.5 text-xs">
                      {r.flagged ? (
                        <span className="text-error">Flagged</span>
                      ) : r.dnf ? (
                        <span className="text-pending">DNF</span>
                      ) : (
                        <span className="text-correct">Verified</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {!r.dnf && (
                        <button
                          type="button"
                          disabled={replayLoading}
                          onClick={() => void handleWatchReplay(r.raceId)}
                          className="rounded border border-pending/30 px-2 py-0.5 text-xs text-accent hover:border-accent"
                        >
                          Watch
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {replay && <ReplayPlayer replay={replay} onClose={() => setReplay(null)} />}
    </div>
  );
}
