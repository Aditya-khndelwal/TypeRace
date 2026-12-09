import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { io as createClient } from 'socket.io-client';
import { createServer } from '../src/server.js';
import { attachRealtime } from '../src/realtime/index.js';
import { signAccessToken, signGuestToken } from '../src/services/auth.service.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';

function connectSocket(url, auth) {
  return new Promise((resolve, reject) => {
    const client = createClient(url, {
      auth,
      transports: ['websocket'],
      reconnection: false,
    });
    const whoamiPromise = new Promise((res) => {
      client.once('whoami', res);
    });
    client.once('connect', () => resolve({ client, whoamiPromise }));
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

  beforeEach(async () => {
    await resetTestDB();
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

  it('rejects connections without a token', async () => {
    await expect(connectSocket(url, {})).rejects.toThrow(/Authentication token is required/i);
  });

  it('accepts valid guest tokens and populates socket.user', async () => {
    const { token } = signGuestToken('SpeedyGuest');
    const { client, whoamiPromise } = await connectSocket(url, { token });
    connectedSockets.push(client);

    const whoami = await whoamiPromise;

    expect(whoami.isGuest).toBe(true);
    expect(whoami.role).toBe('GUEST');
    expect(whoami.name).toBe('SpeedyGuest');
  });

  it('accepts active racer JWT and rejects banned users', async () => {
    const activeId = generateUuid();
    const bannedId = generateUuid();
    const supabase = getSupabase();

    await supabase.from('users').insert([
      { id: activeId, username: 'neha', email: 'neha@example.com', password_hash: 'x', role: 'RACER', is_banned: false },
      { id: bannedId, username: 'bad', email: 'bad@example.com', password_hash: 'x', role: 'RACER', is_banned: true },
    ]);

    const activeToken = signAccessToken({ _id: activeId, username: 'neha', role: 'RACER' });
    const { client, whoamiPromise } = await connectSocket(url, { token: activeToken });
    connectedSockets.push(client);

    const whoami = await whoamiPromise;
    expect(whoami.userId).toBe(activeId);
    expect(whoami.isGuest).toBe(false);

    const bannedToken = signAccessToken({ _id: bannedId, username: 'bad', role: 'RACER' });
    await expect(connectSocket(url, { token: bannedToken })).rejects.toThrow(/banned/i);
  });
});
