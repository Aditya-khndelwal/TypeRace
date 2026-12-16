import { describe, expect, it } from 'vitest';
import { applyTournamentRound, createTournamentState } from '../src/services/tournament.service.js';

describe('Tournament service (TOUR-1)', () => {
  it('tracks 3-round cumulative points, excludes flagged/DNF points, and crowns champion', () => {
    const t = createTournamentState(3);
    expect(t.totalRounds).toBe(3);
    expect(t.currentRound).toBe(0);

    applyTournamentRound(t, [
      { userId: 'u1', name: 'Neha', place: 1, netWpm: 80, dnf: false, flagged: false },
      { userId: 'u2', name: 'Arjun', place: 2, netWpm: 75, dnf: false, flagged: false },
      { userId: 'u3', name: 'Bot', place: 1, netWpm: 300, dnf: false, flagged: true },
    ]);
    expect(t.currentRound).toBe(1);
    expect(t.champion).toBeNull();
    expect(t.standings[0].userId).toBe('u1');
    expect(t.standings[0].points).toBe(3);
    expect(t.standings.find((s) => s.userId === 'u3')?.points).toBe(0);

    applyTournamentRound(t, [
      { userId: 'u2', name: 'Arjun', place: 1, netWpm: 85, dnf: false, flagged: false },
      { userId: 'u1', name: 'Neha', place: 2, netWpm: 82, dnf: false, flagged: false },
    ]);
    applyTournamentRound(t, [
      { userId: 'u2', name: 'Arjun', place: 1, netWpm: 90, dnf: false, flagged: false },
      { userId: 'u1', name: 'Neha', place: 2, netWpm: 81, dnf: false, flagged: false },
    ]);

    expect(t.currentRound).toBe(3);
    expect(t.champion?.userId).toBe('u2');
    expect(t.champion?.points).toBe(8);
    expect(t.champion?.wins).toBe(2);
  });
});
