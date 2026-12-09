import { afterEach, describe, expect, it, vi } from 'vitest';
import { SEED_USERS, seedFull } from '../scripts/seed.js';
import { SEED_TEXTS } from '../scripts/seedTexts.js';
import { User } from '../src/models/User.model.js';
import { Text } from '../src/models/Text.model.js';
import { Race } from '../src/models/Race.model.js';
import { Keystroke } from '../src/models/Keystroke.model.js';
import { PersonalBest } from '../src/models/PersonalBest.model.js';
import { KeyStat } from '../src/models/KeyStat.model.js';
import { Flag } from '../src/models/Flag.model.js';

describe('Full seed script (Stage 9.6)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('meets target counts (10 users, 64 texts across 4 modes, 80-400 chars, ASCII)', () => {
    expect(SEED_USERS.length).toBeGreaterThanOrEqual(8);
    expect(SEED_TEXTS.length).toBeGreaterThanOrEqual(60);

    const modes = new Set(SEED_TEXTS.map((t) => t.mode));
    expect(modes).toEqual(new Set(['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS']));

    const bodies = new Set();
    for (const item of SEED_TEXTS) {
      expect(item.body.length).toBeGreaterThanOrEqual(80);
      expect(item.body.length).toBeLessThanOrEqual(400);
      expect(/^[\x20-\x7E]+$/.test(item.body)).toBe(true);
      expect(bodies.has(item.body)).toBe(false);
      bodies.add(item.body);
    }
  });

  it('seeds 150+ races, keystrokes, PBs, and 2 OPEN flags idempotently', async () => {
    const users = new Map();
    const texts = new Map();
    const races = new Map();
    const keystrokes = new Map();
    const pbs = new Map();
    const flags = [];

    vi.spyOn(User, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      if (!users.has(filter.email)) {
        const id = `user_${users.size + 1}`;
        users.set(filter.email, {
          _id: { toString: () => id },
          stats: { races: 0, avgWpm: 0, bestWpm: 0, avgAcc: 0 },
          ...update.$setOnInsert,
        });
      }
      return users.get(filter.email);
    });
    vi.spyOn(User, 'findById').mockImplementation((id) => ({
      select: () => ({
        lean: async () => [...users.values()].find((u) => u._id.toString() === id),
      }),
    }));
    vi.spyOn(User, 'findByIdAndUpdate').mockResolvedValue({});

    vi.spyOn(Text, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      if (!texts.has(filter.body)) {
        const id = `text_${texts.size + 1}`;
        texts.set(filter.body, {
          _id: { toString: () => id },
          ...update.$setOnInsert,
        });
      }
      return texts.get(filter.body);
    });
    vi.spyOn(Text, 'findById').mockImplementation((id) => ({
      select: () => ({
        lean: async () => [...texts.values()].find((t) => t._id.toString() === id),
      }),
    }));
    vi.spyOn(Text, 'findByIdAndUpdate').mockResolvedValue({});

    vi.spyOn(Race, 'findOne').mockImplementation((filter) => ({
      select: () => ({
        lean: async () => races.get(filter.roomId) || null,
      }),
    }));
    vi.spyOn(Race, 'create').mockImplementation(async (doc) => {
      const id = `race_${races.size + 1}`;
      const created = { _id: { toString: () => id }, ...doc };
      races.set(doc.roomId, created);
      return created;
    });

    vi.spyOn(Keystroke, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      const key = `${filter.raceId.toString()}:${filter.userId.toString()}`;
      if (!keystrokes.has(key)) {
        keystrokes.set(key, update.$setOnInsert);
      }
    });

    vi.spyOn(PersonalBest, 'findOne').mockImplementation((filter) => ({
      lean: async () => pbs.get(`${filter.userId.toString()}:${filter.textId.toString()}`) || null,
    }));
    vi.spyOn(PersonalBest, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      const key = `${filter.userId.toString()}:${filter.textId.toString()}`;
      pbs.set(key, update.$set);
    });

    vi.spyOn(KeyStat, 'bulkWrite').mockResolvedValue({ ok: 1 });
    vi.spyOn(Flag, 'create').mockImplementation(async (doc) => {
      flags.push(doc);
      return doc;
    });

    const first = await seedFull({ raceCount: 160 });
    const second = await seedFull({ raceCount: 160 });

    expect(first.racesInserted).toBe(160);
    expect(first.flagsCreated).toBe(2);
    expect(second.racesInserted).toBe(0);
    expect(second.flagsCreated).toBe(0);

    expect(users.size).toBe(10);
    expect(texts.size).toBe(64);
    expect(races.size).toBe(160);
    expect(flags.filter((f) => f.status === 'OPEN')).toHaveLength(2);
    expect(pbs.size).toBeGreaterThan(0);
    expect(keystrokes.size).toBeGreaterThan(300);
  });
});
