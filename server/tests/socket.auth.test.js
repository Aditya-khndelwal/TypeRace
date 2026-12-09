import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { io as createClient } from 'socket.io-client';
import { createServer } from '../src/server.js';
import { attachRealtime } from '../src/realtime/index.js';
import { signAccessToken, signGuestToken } from '../src/services/auth.service.js';
import { User } from '../src/models/User.model.js';

function connectSocket(url, auth) {
  return new Promise((resolve, reject) => {
    const client = createClient(url, {
      auth,
      transports: ['websocket'],
      reconnection: false,
    });
    client.once('connect', () => resolve(client));
    client.once('connect_error', (err) => {
      client.close();
      reject(err);
    });
  });
}

describe('Socket.io handshake auth (Stage 2.1)', () => {
  let httpServer;
  let io;
  let url;
  const connectedSockets = [];

  beforeAll(async () => {
    const built = createServer();
    httpServer = built.httpServer;
    io = attachRealtime(built.io);

    io.on('connection', (socket) => {
      socket.emit('whoami', socket.user);
    });

    await new Promise((resolve) => {
      httpServer.listen(0, () => {
        const { port } = httpServer.address();
        url = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    for (const sock of connectedSockets) {
      sock.close();
    }
    if (io) io.close();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
  });

  it('rejects unauthenticated sockets', async () => {
    await expect(connectSocket(url, {})).rejects.toThrow(/token/i);
  });

  it('rejects banned registered users', async () => {
    vi.spyOn(User, 'findById').mockReturnValue({
      select: () => ({
        lean: async () => ({
          _id: { toString: () => 'u-banned' },
          username: 'cheater',
          role: 'RACER',
          isBanned: true,
        }),
      }),
    });

    const token = signAccessToken({
      _id: { toString: () => 'u-banned' },
      username: 'cheater',
      role: 'RACER',
    });

    await expect(connectSocket(url, { token })).rejects.toThrow(/banned/i);
  });

  it('connects guest and registered racer sockets with per-socket user context', async () => {
    const guest = signGuestToken('SpeedGuest');
    const guestClient = createClient(url, {
      auth: { token: guest.token },
      transports: ['websocket'],
      reconnection: false,
    });
    connectedSockets.push(guestClient);

    const guestCtx = await new Promise((resolve, reject) => {
      guestClient.once('whoami', resolve);
      guestClient.once('connect_error', reject);
    });
    expect(guestCtx).toMatchObject({
      userId: guest.user.id,
      name: 'SpeedGuest',
      role: 'GUEST',
      isGuest: true,
    });

    vi.spyOn(User, 'findById').mockReturnValue({
      select: () => ({
        lean: async () => ({
          _id: { toString: () => 'u-neha' },
          username: 'neha',
          role: 'RACER',
          isBanned: false,
        }),
      }),
    });

    const racerToken = signAccessToken({
      _id: { toString: () => 'u-neha' },
      username: 'neha',
      role: 'RACER',
    });
    const racerClient = createClient(url, {
      auth: { token: racerToken },
      transports: ['websocket'],
      reconnection: false,
    });
    connectedSockets.push(racerClient);

    const racerCtx = await new Promise((resolve, reject) => {
      racerClient.once('whoami', resolve);
      racerClient.once('connect_error', reject);
    });
    expect(racerCtx).toEqual({
      userId: 'u-neha',
      name: 'neha',
      role: 'RACER',
      isGuest: false,
    });
  });
});
