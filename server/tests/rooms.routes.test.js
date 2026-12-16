import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createRoomsRouter } from '../src/routes/rooms.routes.js';
import { createRoomManager } from '../src/services/room.manager.js';
import { signAccessToken, signGuestToken } from '../src/services/auth.service.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';

describe('Rooms REST routes (Stage 2.5)', () => {
  let server;
  let baseUrl;
  let manager;
  let racerId;

  beforeAll(async () => {
    manager = createRoomManager({ maxRoomSize: 8 });
    const app = createApp({
      testRoutes: (instance) => {
        instance.use('/api/v1/rooms', createRoomsRouter({ manager }));
      },
    });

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
    manager.clear();
    racerId = generateUuid();
    const supabase = getSupabase();
    await supabase.from('users').insert({
      id: racerId,
      username: 'neha',
      email: 'neha@example.com',
      password_hash: 'hash',
      role: 'RACER',
      is_banned: false,
    });
  });

  afterAll(async () => {
    manager.clear();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('POST /api/v1/rooms creates a private room for RACER and persists it', async () => {
    const racerToken = signAccessToken({
      _id: racerId,
      username: 'neha',
      role: 'RACER',
    });

    const res = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${racerToken}`,
      },
      body: JSON.stringify({ mode: 'CODE', maxPlayers: 4 }),
    });

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.code).toMatch(/^[A-Z0-9]{6}$/);
    expect(body.data.type).toBe('PRIVATE');
    expect(body.data.mode).toBe('CODE');
    expect(body.data.maxPlayers).toBe(4);
    expect(body.data.hostId).toBe(racerId);
  });

  it('POST /api/v1/rooms returns 403 for GUEST and 401 when unauthenticated', async () => {
    const unauth = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'QUOTE' }),
    });
    expect(unauth.status).toBe(401);

    const { token: guestToken } = signGuestToken('GuestRacer');
    const guestRes = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${guestToken}`,
      },
      body: JSON.stringify({ mode: 'QUOTE' }),
    });
    expect(guestRes.status).toBe(403);
  });

  it('GET /api/v1/rooms/:code returns room state for authenticated users and guests', async () => {
    const racerToken = signAccessToken({
      _id: racerId,
      username: 'neha',
      role: 'RACER',
    });
    const created = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${racerToken}`,
      },
      body: JSON.stringify({ mode: 'HINGLISH', maxPlayers: 5 }),
    });
    const { data: room } = await created.json();

    // Clear in-memory room to verify Supabase hydration path
    manager.clear();

    const { token: guestToken } = signGuestToken('GuestLookup');
    const res = await fetch(`${baseUrl}/api/v1/rooms/${room.code}`, {
      headers: { Authorization: `Bearer ${guestToken}` },
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.code).toBe(room.code);
    expect(body.data.mode).toBe('HINGLISH');
    expect(body.data.maxPlayers).toBe(5);
  });

  it('GET /api/v1/rooms/metrics returns aggregate totalRacers', async () => {
    const res = await fetch(`${baseUrl}/api/v1/rooms/metrics`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(typeof body.data.totalRacers).toBe('number');
  });
});
