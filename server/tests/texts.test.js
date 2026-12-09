import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/services/auth.service.js';
import { getRandomText, getTopRun, validateAndNormalizeTextBody } from '../src/services/text.service.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';

describe('Texts API and text.service (Stage 9.1)', () => {
  let server;
  let baseUrl;
  let racerToken;
  let adminToken;

  beforeAll(async () => {
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    await resetTestDB();
    const supabase = getSupabase();
    const racerId = generateUuid();
    const adminId = generateUuid();
    await supabase.from('users').insert([
      { id: racerId, username: 'racer1', email: 'r1@example.com', password_hash: 'x', role: 'RACER' },
      { id: adminId, username: 'admin1', email: 'a1@example.com', password_hash: 'x', role: 'ADMIN' },
    ]);
    racerToken = signAccessToken({ _id: racerId, username: 'racer1', role: 'RACER' });
    adminToken = signAccessToken({ _id: adminId, username: 'admin1', role: 'ADMIN' });
  });

  afterAll(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('rejects short text and non-standard unicode with 400', async () => {
    const shortRes = await fetch(`${baseUrl}/api/v1/texts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${racerToken}`,
      },
      body: JSON.stringify({ mode: 'QUOTE', body: 'Too short.' }),
    });
    expect(shortRes.status).toBe(400);

    const emojiCheck = validateAndNormalizeTextBody(
      'This text is long enough to pass eighty characters easily, but it includes an emoji 🚀 which is rejected.'
    );
    expect(emojiCheck.valid).toBe(false);
  });

  it('creates PENDING text on POST /texts and admin PATCH flips it to ACTIVE', async () => {
    const validBody =
      'Consistent practice at a steady rhythm always beats frantic bursts of speed followed by mistakes.';

    const submitRes = await fetch(`${baseUrl}/api/v1/texts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${racerToken}`,
      },
      body: JSON.stringify({ mode: 'QUOTE', difficulty: 'MEDIUM', source: 'Test', body: validBody }),
    });
    expect(submitRes.status).toBe(201);
    const submitJson = await submitRes.json();
    expect(submitJson.data.status).toBe('PENDING');

    const patchRes = await fetch(`${baseUrl}/api/v1/admin/texts/${submitJson.data.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'ACTIVE' }),
    });
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.data.status).toBe('ACTIVE');

    const listRes = await fetch(`${baseUrl}/api/v1/texts?mode=QUOTE`);
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.data.items.some((t) => t.id === submitJson.data.id)).toBe(true);
  });

  it('getRandomText and getTopRun return active text and ghost keystrokes', async () => {
    const supabase = getSupabase();
    const userId = generateUuid();
    const raceId = generateUuid();
    const textId = generateUuid();

    await supabase.from('texts').insert({
      id: textId,
      body: 'Consistent practice at a steady rhythm always beats frantic bursts of speed followed by mistakes.',
      mode: 'QUOTE',
      length: 95,
      status: 'ACTIVE',
      top_run: { userId, wpm: 88, raceId },
    });
    await supabase.from('keystrokes').insert({
      race_id: raceId,
      user_id: userId,
      keys: [[97, 150]],
      checksum: 'abc',
    });

    const randomText = await getRandomText('QUOTE');
    expect(randomText.id).toBe(textId);

    const topRun = await getTopRun(textId);
    expect(topRun.wpm).toBe(88);
    expect(topRun.keys).toEqual([[97, 150]]);
  });
});
