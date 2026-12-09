import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as createClient } from 'socket.io-client';
import { createServer } from '../src/server.js';
import { attachRealtime } from '../src/realtime/index.js';
import { signGuestToken } from '../src/services/auth.service.js';

describe('Clock sync handler time:ping / time:pong (Stage 2.2)', () => {
  let httpServer;
  let io;
  let url;
  const clients = [];

  beforeAll(async () => {
    const built = createServer();
    httpServer = built.httpServer;
    io = attachRealtime(built.io);

    await new Promise((resolve) => {
      httpServer.listen(0, () => {
        const { port } = httpServer.address();
        url = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    for (const c of clients) c.close();
    if (io) io.close();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
  });

  it('replies time:pong with echoed t0 and numeric serverNow', async () => {
    const guest = signGuestToken('ClockTester');
    const client = createClient(url, {
      auth: { token: guest.token },
      transports: ['websocket'],
      reconnection: false,
    });
    clients.push(client);

    await new Promise((resolve, reject) => {
      client.once('connect', resolve);
      client.once('connect_error', reject);
    });

    const t0 = 1700000000123;
    const before = Date.now();
    const pong = await new Promise((resolve) => {
      client.once('time:pong', resolve);
      client.emit('time:ping', { t0 });
    });
    const after = Date.now();

    expect(pong.t0).toBe(t0);
    expect(pong.serverNow).toBeTypeOf('number');
    expect(pong.serverNow).toBeGreaterThanOrEqual(before - 50);
    expect(pong.serverNow).toBeLessThanOrEqual(after + 50);
  });
});
