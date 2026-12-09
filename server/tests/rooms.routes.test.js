import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createRoomsRouter } from '../src/routes/rooms.routes.js';
import { createRoomManager } from '../src/services/room.manager.js';
import { signAccessToken, signGuestToken } from '../src/services/auth.service.js';
import { User } from '../src/models/User.model.js';
import { Room } from '../src/models/Room.model.js';

describe('Rooms REST routes (Stage 2.5)', () => {
  let server;
  let baseUrl;
  let manager;
  let persistedRooms;

  beforeAll(async () => {
    manager = createRoomManager({ maxRoomSize: 8 });
    const app = createApp({
      testRoutes: (instance) => {
        instance.use('/api/v1/rooms', createRoomsRouter({ manager, RoomModel: Room }));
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

  beforeEach(() => {
    vi.restoreAllMocks();
    manager.clear();
    persistedRooms = new Map();

    vi.spyOn(User, 'findById').mockImplementation((id) => ({
      select: () => ({
        lean: async () =>
          id === '507f1f77bcf86cd799439011'
            ? {
                _id: { toString: () => id },
                username: 'neha',
                role: 'RACER',
                isBanned: false,
              }
            : null,
      }),
    }));

    vi.spyOn(Room, 'create').mockImplementation(async (doc) => {
      persistedRooms.set(doc.code, { ...doc });
      return doc;
    });

    vi.spyOn(Room, 'findOne').mockImplementation((query) => ({
      lean: async () => persistedRooms.get(query?.code) || null,
    }));
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('POST /api/v1/rooms creates a private room for RACER and persists it', async () => {
    const token = signAccessToken({
      _id: { toString: () => '507f1f77bcf86cd799439011' },
      username: 'neha',
      role: 'RACER',
    });

    const res = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode: 'CODE', maxPlayers: 4 }),
    });
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.success).toBe(true);
    expect(body.data.code).toMatch(/^[A-Z0-9]{6}$/);
    expect(body.data.type).toBe('PRIVATE');
    expect(body.data.mode).toBe('CODE');
    expect(body.data.maxPlayers).toBe(4);
    expect(persistedRooms.has(body.data.code)).toBe(true);
  });

  it('POST /api/v1/rooms returns 403 for GUEST and 401 when unauthenticated', async () => {
    const unauth = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'QUOTE' }),
    });
    expect(unauth.status).toBe(401);

    const guest = signGuestToken('GuestRacer');
    const guestRes = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${guest.token}`,
      },
      body: JSON.stringify({ mode: 'QUOTE' }),
    });
    expect(guestRes.status).toBe(403);
  });

  it('GET /api/v1/rooms/:code returns room state for authenticated users and guests', async () => {
    const token = signAccessToken({
      _id: { toString: () => '507f1f77bcf86cd799439011' },
      username: 'neha',
      role: 'RACER',
    });
    const created = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode: 'QUOTE' }),
    });
    const { data } = await created.json();

    const guest = signGuestToken('GuestJoiner');
    const getRes = await fetch(`${baseUrl}/api/v1/rooms/${data.code}`, {
      headers: { Authorization: `Bearer ${guest.token}` },
    });
    const getBody = await getRes.json();

    expect(getRes.status).toBe(200);
    expect(getBody.success).toBe(true);
    expect(getBody.data.code).toBe(data.code);
    expect(getBody.data.type).toBe('PRIVATE');
  });
});
