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

function emitWithAck(socket, event, payload) {
  return new Promise((resolve) => {
    socket.emit(event, payload, resolve);
  });
}

describe('Matchmaking handlers room:quick and room:join (Stage 2.4)', () => {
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

  it('places multiple quick-matching clients into the same public room up to 8 and emits room:state without text', async () => {
    const c1 = await connectGuest(url, 'Racer1');
    const c2 = await connectGuest(url, 'Racer2');
    const c3 = await connectGuest(url, 'Racer3');
    clients.push(c1, c2, c3);

    const stateOnC1 = new Promise((resolve) => {
      let count = 0;
      c1.on('room:state', (state) => {
        count += 1;
        if (count === 3) resolve(state);
      });
    });

    const r1 = await emitWithAck(c1, 'room:quick', { mode: 'QUOTE' });
    const r2 = await emitWithAck(c2, 'room:quick', { mode: 'QUOTE' });
    const r3 = await emitWithAck(c3, 'room:quick', { mode: 'QUOTE' });

    expect(r1.ok).toBe(true);
    expect(r2.data.code).toBe(r1.data.code);
    expect(r3.data.code).toBe(r1.data.code);
    expect(r3.data.waitingSince).toBeTypeOf('number');
    expect(r3.data.text).toBeUndefined();

    const finalState = await stateOnC1;
    expect(finalState.racers).toHaveLength(3);
    expect(finalState.status).toBe('WAITING');
  });

  it('fills a room up to 8 racers and creates a second room for the 9th racer', async () => {
    const group = [];
    for (let i = 1; i <= 9; i += 1) {
      const c = await connectGuest(url, `Player${i}`);
      clients.push(c);
      group.push(c);
    }

    const codes = [];
    for (const c of group) {
      const res = await emitWithAck(c, 'room:quick', { mode: 'CODE' });
      expect(res.ok).toBe(true);
      codes.push(res.data.code);
    }

    const firstEight = new Set(codes.slice(0, 8));
    expect(firstEight.size).toBe(1);
    expect(codes[8]).not.toBe(codes[0]);
  });

  it('allows joining a private room via room:join { code }', async () => {
    const privateRoom = manager.createRoom({ type: 'PRIVATE', mode: 'NUMBERS', hostId: 'host-1' });
    const c1 = await connectGuest(url, 'PrivateJoiner');
    clients.push(c1);

    const joined = await emitWithAck(c1, 'room:join', { code: privateRoom.code.toLowerCase() });
    expect(joined.ok).toBe(true);
    expect(joined.data.code).toBe(privateRoom.code);
    expect(joined.data.type).toBe('PRIVATE');
    expect(joined.data.racers).toHaveLength(1);
  });
});
