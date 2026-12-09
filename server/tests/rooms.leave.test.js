import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { io as createClient } from 'socket.io-client';
import { createServer } from '../src/server.js';
import { attachRealtime } from '../src/realtime/index.js';
import { createRoomManager } from '../src/services/room.manager.js';
import { signGuestToken } from '../src/services/auth.service.js';

function connectGuest(url, nickname) {
  const { token } = signGuestToken(nickname);
  const client = createClient(url, {
    auth: { token },
    transports: ['websocket'],
    reconnection: false,
  });
  return new Promise((resolve, reject) => {
    client.once('connect', () => resolve(client));
    client.once('connect_error', (err) => {
      client.close();
      reject(err);
    });
  });
}

function emitWithAck(socket, event, payload = {}) {
  return new Promise((resolve) => {
    socket.emit(event, payload, resolve);
  });
}

describe('Room leave and disconnect cleanup (Stage 2.6)', () => {
  let httpServer;
  let io;
  let url;
  let manager;
  const clients = [];

  beforeAll(async () => {
    manager = createRoomManager({ maxRoomSize: 8 });
    const built = createServer();
    httpServer = built.httpServer;
    io = attachRealtime(built.io, { manager });

    await new Promise((resolve) => {
      httpServer.listen(0, () => {
        const { port } = httpServer.address();
        url = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(() => {
    manager.clear();
  });

  afterAll(async () => {
    for (const c of clients) c.close();
    if (io) io.close();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
  });

  it('broadcasts updated room:state when a racer disconnects and cleans up empty rooms', async () => {
    const c1 = await connectGuest(url, 'FirstHost');
    const c2 = await connectGuest(url, 'SecondRacer');
    clients.push(c1, c2);

    const join1 = await emitWithAck(c1, 'room:quick', { mode: 'QUOTE' });
    const join2 = await emitWithAck(c2, 'room:quick', { mode: 'QUOTE' });
    expect(join2.data.code).toBe(join1.data.code);
    expect(join2.data.racers).toHaveLength(2);

    const afterDisconnectPromise = new Promise((resolve) => {
      c2.once('room:state', resolve);
    });
    c1.disconnect();

    const updatedState = await afterDisconnectPromise;
    expect(updatedState.racers).toHaveLength(1);
    expect(updatedState.racers[0].name).toBe('SecondRacer');
    expect(updatedState.hostId).toBe(updatedState.racers[0].userId);

    c2.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(manager.getRoom(join1.data.code)).toBeNull();
    expect(manager.getMetrics().liveRooms).toBe(0);
  });

  it('removes racer and broadcasts room:state on explicit room:leave', async () => {
    const c1 = await connectGuest(url, 'Alpha');
    const c2 = await connectGuest(url, 'Beta');
    clients.push(c1, c2);

    await emitWithAck(c1, 'room:quick', { mode: 'CODE' });
    await emitWithAck(c2, 'room:quick', { mode: 'CODE' });

    const updatedPromise = new Promise((resolve) => {
      c1.once('room:state', resolve);
    });
    const leaveAck = await emitWithAck(c2, 'room:leave', {});
    expect(leaveAck.ok).toBe(true);

    const updated = await updatedPromise;
    expect(updated.racers).toHaveLength(1);
    expect(updated.racers[0].name).toBe('Alpha');
  });
});
