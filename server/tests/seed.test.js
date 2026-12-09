import { afterEach, describe, expect, it, vi } from 'vitest';
import { STARTER_TEXTS, seedSkeleton } from '../scripts/seed.js';
import { User } from '../src/models/User.model.js';
import { Text } from '../src/models/Text.model.js';

describe('Seed skeleton (Stage 1.5)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('has 10 starter texts within 80-400 chars covering all 4 modes', () => {
    expect(STARTER_TEXTS.length).toBe(10);
    const modes = new Set(STARTER_TEXTS.map((t) => t.mode));
    expect(modes).toEqual(new Set(['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS']));
    for (const item of STARTER_TEXTS) {
      expect(item.body.length).toBeGreaterThanOrEqual(80);
      expect(item.body.length).toBeLessThanOrEqual(400);
      expect(/^[\x20-\x7E]+$/.test(item.body)).toBe(true);
    }
  });

  it('is idempotent when run twice without duplicating users or texts', async () => {
    const users = new Map();
    const texts = new Map();

    vi.spyOn(User, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      if (!users.has(filter.email)) {
        users.set(filter.email, {
          _id: { toString: () => `user_${users.size + 1}` },
          ...update.$setOnInsert,
        });
      }
      return users.get(filter.email);
    });

    vi.spyOn(Text, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      if (!texts.has(filter.body)) {
        texts.set(filter.body, {
          _id: { toString: () => `text_${texts.size + 1}` },
          ...update.$setOnInsert,
        });
      }
      return texts.get(filter.body);
    });

    await seedSkeleton();
    await seedSkeleton();

    expect(users.size).toBe(2);
    expect(texts.size).toBe(10);
  });
});
