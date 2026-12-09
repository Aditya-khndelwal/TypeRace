import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { io as createClient } from 'socket.io-client';
import mongoose from 'mongoose';
import { createServer } from '../src/server.js';
import { attachRealtime } from '../src/realtime/index.js';
import { createRoomManager } from '../src/services/room.manager.js';
import { finalizeRace } from '../src/services/race.finalize.js';
import { createTracker } from '../src/services/batch.service.js';

function waitForEvent(socket, eventName, predicate = () => true, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, onEvent);
      reject(new Error(`Timed out waiting for ${eventName}`));
    }, timeoutMs);

    function onEvent(payload) {
      if (predicate(payload)) {
        clearTimeout(timer);
        socket.off(eventName, onEvent);
        resolve(payload);
      }
    }

    socket.on(eventName, onEvent);
  });
}

function connectSocket(baseUrl, token) {
  return new Promise((resolve, reject) => {
    const socket = createClient(baseUrl, {
      auth: { token },
      transports: ['websocket'],
      forceNew: true,
    });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', (err) => reject(err));
  });
}

describe('Race lifecycle & finalization (Stage 6)', () => {
  let httpServer;
  let baseUrl;
  let manager;
  const socketsToClose = [];

  const sampleText =
    'The quick brown fox jumps over the lazy dog while practicing steady typing rhythm and accuracy.';

  const users = new Map([
    ['u1', { userId: 'u1', name: 'Alice', role: 'RACER', isGuest: false }],
    ['u2', { userId: 'u2', name: 'Bob', role: 'RACER', isGuest: false }],
  ]);

  beforeAll(async () => {
    manager = createRoomManager();
    const created = createServer({ realtime: false });
    httpServer = created.httpServer;

    attachRealtime(created.io, {
      manager,
      verifyTokenFn: async (token) => {
        const user = users.get(token);
        if (!user) throw new Error('Invalid token');
        return user;
      },
      lifecycleOptions: {
        publicWaitMs: 120,
        countdownMs: 120,
        preStartLeadMs: 60,
        progressIntervalMs: 30,
        dnfTimeoutMs: 500,
        resultsDurationMs: 150,
        reconnectGraceMs: 120,
        flushTimeoutMs: 20,
        getRandomTextFn: async (mode) => ({
          _id: new mongoose.Types.ObjectId(),
          body: sampleText,
          mode,
        }),
        getTopRunFn: async () => null,
      },
    });

    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        const addr = httpServer.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  beforeEach(() => {
    manager.clear();
  });

  afterAll(async () => {
    for (const s of socketsToClose) {
      if (s.connected) s.disconnect();
    }
    manager.clear();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
  });

  it('walks WAITING -> COUNTDOWN -> RUNNING -> FINISHED -> WAITING with 10 Hz progress and results', async () => {
    const s1 = await connectSocket(baseUrl, 'u1');
    const s2 = await connectSocket(baseUrl, 'u2');
    socketsToClose.push(s1, s2);

    const room = manager.createRoom({ type: 'PRIVATE', mode: 'QUOTE', hostId: 'u1' });
    await new Promise((res) => s1.emit('room:join', { code: room.code }, res));
    await new Promise((res) => s2.emit('room:join', { code: room.code }, res));

    const startPromise = waitForEvent(s1, 'race:start');
    const runningPromise = waitForEvent(s1, 'room:state', (st) => st.status === 'RUNNING');
    s1.emit('room:start');

    const startPayload = await startPromise;
    expect(startPayload.text).toBe(sampleText);
    expect(startPayload.raceId).toBeTruthy();
    await runningPromise;

    const progressPromise = waitForEvent(s1, 'race:progress', (arr) => Array.isArray(arr) && arr.length > 0);
    const resultPromise1 = waitForEvent(s1, 'race:result');
    const resultPromise2 = waitForEvent(s2, 'race:result');

    // Type full text in two batches for both racers (~65 WPM with realistic variance)
    const keysA = sampleText
      .slice(0, 50)
      .split('')
      .map((k, i) => ({ k, t: 250 + i * 180 + (i % 4) * 25 }));
    const keysB = sampleText
      .slice(50)
      .split('')
      .map((k, i) => ({ k, t: 9500 + i * 180 + (i % 4) * 25 }));

    s1.emit('race:keys', { raceId: startPayload.raceId, seq: 0, keys: keysA });
    s2.emit('race:keys', { raceId: startPayload.raceId, seq: 0, keys: keysA });

    const progress = await progressPromise;
    expect(progress[0]).toHaveProperty('pos');
    expect(progress[0]).toHaveProperty('wpm');

    s1.emit('race:keys', { raceId: startPayload.raceId, seq: 1, keys: keysB });
    s2.emit('race:keys', { raceId: startPayload.raceId, seq: 1, keys: keysB });

    const [res1, res2] = await Promise.all([resultPromise1, resultPromise2]);
    expect(res1.verified).toBe(true);
    expect(res1.netWpm).toBeGreaterThan(0);
    expect(res1.results.length).toBe(2);
    expect(res2.results.length).toBe(2);

    const resetState = await waitForEvent(s1, 'room:state', (st) => st.status === 'WAITING');
    expect(resetState.status).toBe('WAITING');
  });

  it('starts lone-racer public room with a ghost opponent', async () => {
    const s1 = await connectSocket(baseUrl, 'u1');
    socketsToClose.push(s1);

    const ghostStatePromise = waitForEvent(
      s1,
      'room:state',
      (st) => st.status === 'COUNTDOWN' && st.racers.some((r) => r.isGhost)
    );
    const ghostProgressPromise = waitForEvent(
      s1,
      'race:progress',
      (arr) => Array.isArray(arr) && arr.some((u) => u.userId === 'ghost')
    );

    s1.emit('room:quick', { mode: 'QUOTE' });

    const state = await ghostStatePromise;
    expect(state.racers.some((r) => r.userId === 'ghost' && r.isGhost)).toBe(true);

    const ghostProgress = await ghostProgressPromise;
    expect(ghostProgress.some((u) => u.userId === 'ghost')).toBe(true);
  });

  it('supports mid-race disconnect and rejoin within grace window', async () => {
    const s1 = await connectSocket(baseUrl, 'u1');
    const s2 = await connectSocket(baseUrl, 'u2');
    socketsToClose.push(s1, s2);

    const room = manager.createRoom({ type: 'PRIVATE', mode: 'QUOTE', hostId: 'u1' });
    await new Promise((res) => s1.emit('room:join', { code: room.code }, res));
    await new Promise((res) => s2.emit('room:join', { code: room.code }, res));

    const runningPromise = waitForEvent(s1, 'room:state', (st) => st.status === 'RUNNING');
    s1.emit('room:start');
    await runningPromise;

    const disconnectedPromise = waitForEvent(
      s1,
      'room:state',
      (st) => st.racers.some((r) => r.userId === 'u2' && r.disconnected)
    );
    s2.disconnect();
    const discState = await disconnectedPromise;
    expect(discState.racers.find((r) => r.userId === 'u2')?.disconnected).toBe(true);

    // Rejoin before reconnectGraceMs expires
    const s2Rejoined = await connectSocket(baseUrl, 'u2');
    socketsToClose.push(s2Rejoined);
    const rejoinStartPromise = waitForEvent(s2Rejoined, 'race:start');
    s2Rejoined.emit('room:join', { code: room.code });

    const rejoinPayload = await rejoinStartPromise;
    expect(rejoinPayload.text).toBe(sampleText);
  });

  it('finalizeRace runs scoring, anticheat, stats.service.applyRace, Keystroke, and Flag persistence', async () => {
    const text = 'The quick brown fox jumps over the lazy dog while practicing steady typing rhythm and accuracy.';
    const tracker = createTracker(text);
    // Simulate paste meta event -> triggers PASTE hard flag
    const keys = text.split('').map((k, i) => ({ k, t: 200 + i * 20 }));
    tracker.ingest({ seq: 0, keys });

    const userId = new mongoose.Types.ObjectId().toString();
    const textId = new mongoose.Types.ObjectId().toString();
    const raceId = new mongoose.Types.ObjectId().toString();

    const room = {
      code: 'TST123',
      mode: 'QUOTE',
      racers: [{ userId, name: 'Cheater', isGuest: false, isGhost: false }],
    };

    const race = {
      raceId,
      textId,
      text,
      mode: 'QUOTE',
      startAt: Date.now() - 2000,
      racers: new Map([
        [
          userId,
          {
            tracker,
            metaEvents: [{ type: 'paste', t: 250 }],
            done: true,
            dnf: false,
            finishT: 2000,
          },
        ],
      ]),
    };

    const RaceModel = { create: vi.fn(async (doc) => ({ ...doc, _id: doc._id })) };
    const KeystrokeModel = { findOneAndUpdate: vi.fn(async () => ({})) };
    const FlagModel = { create: vi.fn(async () => ({})) };
    const applyRaceFn = vi.fn(async () => ({ isNewPersonalBest: false }));

    const { results } = await finalizeRace(room, race, {
      persistToDb: true,
      RaceModel,
      KeystrokeModel,
      FlagModel,
      applyRaceFn,
      flushTimeoutMs: 10,
    });

    expect(results).toHaveLength(1);
    expect(results[0].flagged).toBe(true);
    expect(results[0].reasons).toContain('PASTE');
    expect(RaceModel.create).toHaveBeenCalledTimes(1);
    expect(applyRaceFn).toHaveBeenCalledTimes(1);
    expect(KeystrokeModel.findOneAndUpdate).toHaveBeenCalledTimes(1);
    expect(FlagModel.create).toHaveBeenCalledTimes(1);
  });
});
