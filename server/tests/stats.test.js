import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyRace } from '../src/services/stats.service.js';
import { User } from '../src/models/User.model.js';
import { Text } from '../src/models/Text.model.js';
import { PersonalBest } from '../src/models/PersonalBest.model.js';
import { KeyStat } from '../src/models/KeyStat.model.js';
import { Keystroke } from '../src/models/Keystroke.model.js';

describe('stats.service.applyRace (Stage 9.2)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('skips guest participants completely', async () => {
    const userSpy = vi.spyOn(User, 'findById');
    const pbSpy = vi.spyOn(PersonalBest, 'findOneAndUpdate');

    const res = await applyRace({
      userId: 'guest_1234',
      isGuest: true,
      netWpm: 95,
      acc: 98,
    });

    expect(res).toEqual({ skipped: true, reason: 'GUEST' });
    expect(userSpy).not.toHaveBeenCalled();
    expect(pbSpy).not.toHaveBeenCalled();
  });

  it('updates users.stats, upserts personalbests + texts.topRun, and $inc keystats', async () => {
    let savedStats = { races: 1, avgWpm: 60, bestWpm: 60, avgAcc: 95 };
    let savedPb = null;
    let textTopRun = { userId: 'u0', wpm: 70, raceId: 'r0' };
    let bulkOps = [];

    vi.spyOn(User, 'findById').mockImplementation(() => ({
      select: () => ({
        lean: async () => ({ _id: 'u1', stats: savedStats }),
      }),
    }));
    vi.spyOn(User, 'findByIdAndUpdate').mockImplementation(async (_id, update) => {
      savedStats = update.$set.stats;
    });
    vi.spyOn(Text, 'findById').mockImplementation(() => ({
      select: () => ({
        lean: async () => ({ _id: 't1', mode: 'QUOTE', topRun: textTopRun }),
      }),
    }));
    vi.spyOn(Text, 'findByIdAndUpdate').mockImplementation(async (_id, update) => {
      if (update.$set?.topRun) {
        textTopRun = update.$set.topRun;
      }
    });
    vi.spyOn(PersonalBest, 'findOne').mockImplementation(() => ({
      lean: async () => savedPb,
    }));
    vi.spyOn(PersonalBest, 'findOneAndUpdate').mockImplementation(async (_filter, update) => {
      savedPb = update.$set;
      return savedPb;
    });
    vi.spyOn(Keystroke, 'updateOne').mockResolvedValue({});
    vi.spyOn(KeyStat, 'bulkWrite').mockImplementation(async (ops) => {
      bulkOps = ops;
      return { ok: 1 };
    });

    const outcome = await applyRace({
      userId: 'u1',
      textId: 't1',
      raceId: 'r1',
      netWpm: 80,
      accuracy: 97,
      keyStats: {
        a: { presses: 12, errors: 1 },
        s: { presses: 8, errors: 0 },
      },
    });

    expect(outcome.statsUpdated).toBe(true);
    expect(outcome.isNewPersonalBest).toBe(true);
    expect(outcome.isNewTextTopRun).toBe(true);
    expect(savedStats).toEqual({ races: 2, avgWpm: 70, bestWpm: 80, avgAcc: 96 });
    expect(savedPb.netWpm).toBe(80);
    expect(textTopRun).toEqual({ userId: 'u1', wpm: 80, raceId: 'r1' });
    expect(bulkOps).toHaveLength(2);
    expect(bulkOps[0].updateOne.update.$inc).toEqual({ presses: 12, errors: 1 });
  });

  it('does not update PB or user stats when flagged', async () => {
    const userSpy = vi.spyOn(User, 'findByIdAndUpdate');
    const pbSpy = vi.spyOn(PersonalBest, 'findOneAndUpdate');
    vi.spyOn(KeyStat, 'bulkWrite').mockResolvedValue({ ok: 1 });

    const res = await applyRace({
      userId: 'u1',
      textId: 't1',
      raceId: 'r1',
      netWpm: 380,
      accuracy: 100,
      flagged: true,
      keyStats: { a: { presses: 5, errors: 0 } },
    });

    expect(res.statsUpdated).toBe(false);
    expect(res.isNewPersonalBest).toBe(false);
    expect(userSpy).not.toHaveBeenCalled();
    expect(pbSpy).not.toHaveBeenCalled();
  });
});
