import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { User } from '../src/models/User.model.js';
import { Text } from '../src/models/Text.model.js';
import { Keystroke } from '../src/models/Keystroke.model.js';
import { getRandomText, getTopRun, validateAndNormalizeTextBody } from '../src/services/text.service.js';

describe('Texts API and text.service (Stage 9.1)', () => {
  let server;
  let baseUrl;
  let racerToken;
  let adminToken;
  let textsStore;

  beforeAll(async () => {
    racerToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', name: 'racer', role: 'RACER', isGuest: false },
      env.jwtSecret
    );
    adminToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439012', name: 'admin', role: 'ADMIN', isGuest: false },
      env.jwtSecret
    );

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    textsStore = new Map();

    vi.spyOn(User, 'findById').mockImplementation((id) => ({
      select: () => ({
        lean: async () => {
          if (id === '507f1f77bcf86cd799439011') {
            return { _id: id, username: 'racer', role: 'RACER', isBanned: false };
          }
          if (id === '507f1f77bcf86cd799439012') {
            return { _id: id, username: 'admin', role: 'ADMIN', isBanned: false };
          }
          return null;
        },
      }),
    }));

    vi.spyOn(Text, 'create').mockImplementation(async (doc) => {
      const id = `507f1f77bcf86cd79943910${textsStore.size + 1}`;
      const saved = { _id: id, ...doc, createdAt: new Date() };
      textsStore.set(id, saved);
      return saved;
    });

    vi.spyOn(Text, 'find').mockImplementation((filter) => {
      const filtered = [...textsStore.values()].filter((t) => {
        if (filter.status && t.status !== filter.status) return false;
        if (filter.mode && t.mode !== filter.mode) return false;
        return true;
      });
      const chain = {
        populate: () => chain,
        sort: () => chain,
        skip: () => chain,
        limit: () => chain,
        lean: async () => filtered,
      };
      return chain;
    });

    vi.spyOn(Text, 'countDocuments').mockImplementation(async (filter) => {
      return [...textsStore.values()].filter((t) => {
        if (filter.status && t.status !== filter.status) return false;
        if (filter.mode && t.mode !== filter.mode) return false;
        return true;
      }).length;
    });

    vi.spyOn(Text, 'findByIdAndUpdate').mockImplementation((id, update) => ({
      lean: async () => {
        const doc = textsStore.get(id);
        if (!doc) return null;
        Object.assign(doc, update.$set);
        return doc;
      },
    }));
  });

  it('rejects short text and non-standard unicode with 400', async () => {
    const shortRes = await fetch(`${baseUrl}/api/v1/texts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${racerToken}`,
      },
      body: JSON.stringify({ body: 'Too short', mode: 'QUOTE' }),
    });
    expect(shortRes.status).toBe(400);

    const emojiBody = 'Typing cleanly every single day builds muscle memory and speed across every paragraph 🚀.';
    const unicodeRes = await fetch(`${baseUrl}/api/v1/texts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${racerToken}`,
      },
      body: JSON.stringify({ body: emojiBody, mode: 'QUOTE' }),
    });
    expect(unicodeRes.status).toBe(400);
    expect(validateAndNormalizeTextBody('Cafe\u0301 '.repeat(20)).valid).toBe(false);
  });

  it('creates PENDING text on POST /texts and admin PATCH flips it to ACTIVE', async () => {
    const validBody =
      'Consistent practice at a steady rhythm always beats frantic bursts because accuracy compounds into effortless speed.';

    const submitRes = await fetch(`${baseUrl}/api/v1/texts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${racerToken}`,
      },
      body: JSON.stringify({ body: validBody, mode: 'QUOTE', difficulty: 'EASY' }),
    });
    const submitJson = await submitRes.json();
    expect(submitRes.status).toBe(201);
    expect(submitJson.data.status).toBe('PENDING');

    const racerAdminAttempt = await fetch(`${baseUrl}/api/v1/admin/texts/${submitJson.data._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${racerToken}`,
      },
      body: JSON.stringify({ status: 'ACTIVE' }),
    });
    expect(racerAdminAttempt.status).toBe(403);

    const approveRes = await fetch(`${baseUrl}/api/v1/admin/texts/${submitJson.data._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'ACTIVE' }),
    });
    const approveJson = await approveRes.json();
    expect(approveRes.status).toBe(200);
    expect(approveJson.data.status).toBe('ACTIVE');

    const listRes = await fetch(`${baseUrl}/api/v1/texts?mode=QUOTE`);
    const listJson = await listRes.json();
    expect(listRes.status).toBe(200);
    expect(listJson.data.items).toHaveLength(1);
  });

  it('getRandomText and getTopRun return active text and ghost keystrokes', async () => {
    const sample = {
      _id: '507f1f77bcf86cd799439200',
      body: 'A'.repeat(90),
      mode: 'CODE',
      status: 'ACTIVE',
      topRun: { userId: 'u1', wpm: 88, raceId: 'r1' },
    };
    textsStore.set(sample._id, sample);

    vi.spyOn(Text, 'findOne').mockImplementation(() => ({
      skip: () => ({
        lean: async () => sample,
      }),
    }));
    vi.spyOn(Text, 'findById').mockImplementation(() => ({
      select: () => ({
        lean: async () => sample,
      }),
    }));
    vi.spyOn(Keystroke, 'findOne').mockImplementation(() => ({
      select: () => ({
        lean: async () => ({ keys: [[65, 150]] }),
      }),
    }));

    const picked = await getRandomText('CODE');
    expect(picked._id).toBe(sample._id);

    const topRun = await getTopRun(sample._id);
    expect(topRun).toEqual({
      keys: [[65, 150]],
      wpm: 88,
      userId: 'u1',
    });
  });
});
