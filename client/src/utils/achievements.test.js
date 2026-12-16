import { describe, expect, it } from 'vitest';
import { evaluateAchievements } from './achievements.js';

describe('evaluateAchievements', () => {
  it('unlocks earned milestones based on KPIs', () => {
    const badges = evaluateAchievements({
      races: 12,
      bestWpm: 105,
      avgWpm: 74,
      avgAcc: 97.5,
    });
    expect(badges.every((b) => b.unlocked)).toBe(true);
  });

  it('keeps milestones locked for brand-new accounts', () => {
    const badges = evaluateAchievements({ races: 0, bestWpm: 0, avgWpm: 0, avgAcc: 0 });
    expect(badges.some((b) => b.unlocked)).toBe(false);
  });
});
