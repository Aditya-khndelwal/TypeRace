export const DEFAULT_TOURNAMENT_ROUNDS = 3;
export const ROUND_POINTS = [3, 2, 1];

/**
 * Creates a fresh in-memory 3-round tournament state for a room.
 */
export function createTournamentState(totalRounds = DEFAULT_TOURNAMENT_ROUNDS) {
  const safeRounds = Math.min(5, Math.max(2, Number(totalRounds) || DEFAULT_TOURNAMENT_ROUNDS));
  return {
    enabled: true,
    totalRounds: safeRounds,
    currentRound: 0,
    scores: {},
    standings: [],
    champion: null,
  };
}

/**
 * Applies a finished race's results to the room's tournament standings.
 */
export function applyTournamentRound(tournament, results = []) {
  if (!tournament || !tournament.enabled) return null;

  tournament.currentRound = Math.min(tournament.totalRounds, (tournament.currentRound || 0) + 1);

  for (const row of results) {
    if (!row || !row.userId) continue;
    const uid = String(row.userId);
    const prev = tournament.scores[uid] || {
      userId: uid,
      name: row.name || 'Racer',
      points: 0,
      wins: 0,
      bestWpm: 0,
    };

    const eligible = !row.dnf && !row.flagged && typeof row.place === 'number';
    const earned = eligible ? ROUND_POINTS[row.place - 1] || 0 : 0;

    tournament.scores[uid] = {
      userId: uid,
      name: row.name || prev.name,
      points: prev.points + earned,
      wins: prev.wins + (eligible && row.place === 1 ? 1 : 0),
      bestWpm: Math.max(prev.bestWpm, Number(row.netWpm) || 0),
    };
  }

  tournament.standings = Object.values(tournament.scores)
    .sort((a, b) => b.points - a.points || b.wins - a.wins || b.bestWpm - a.bestWpm)
    .map((entry, idx) => ({
      rank: idx + 1,
      ...entry,
    }));

  if (tournament.currentRound >= tournament.totalRounds && tournament.standings.length > 0) {
    tournament.champion = tournament.standings[0];
  }

  return tournament;
}
