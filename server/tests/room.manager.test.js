import { beforeEach, describe, expect, it } from 'vitest';
import {
  createRoomManager,
  generateRoomCode,
  serializeRoomState,
} from '../src/services/room.manager.js';

function makeUser(id, name = `User ${id}`, isGuest = false) {
  return { userId: id, name, isGuest };
}

describe('RoomManager (Stage 2.3)', () => {
  let manager;

  beforeEach(() => {
    manager = createRoomManager({ maxRoomSize: 8 });
  });

  it('generates 6-character unique uppercase codes', () => {
    const seen = new Set();
    for (let i = 0; i < 100; i += 1) {
      const code = generateRoomCode((c) => seen.has(c));
      expect(code).toMatch(/^[A-Z0-9]{6}$/);
      expect(seen.has(code)).toBe(false);
      seen.add(code);
    }
  });

  it('enforces maxRoomSize and rejects joins when the room is full', () => {
    const smallManager = createRoomManager({ maxRoomSize: 3 });
    const room = smallManager.createRoom({ type: 'PUBLIC', mode: 'QUOTE' });

    smallManager.joinRoom({ code: room.code, user: makeUser('u1'), socketId: 's1', now: 100 });
    smallManager.joinRoom({ code: room.code, user: makeUser('u2'), socketId: 's2', now: 200 });
    smallManager.joinRoom({ code: room.code, user: makeUser('u3'), socketId: 's3', now: 300 });

    expect(room.racers).toHaveLength(3);
    expect(() =>
      smallManager.joinRoom({ code: room.code, user: makeUser('u4'), socketId: 's4', now: 400 })
    ).toThrow(/maximum capacity/i);
  });

  it('reassigns host to the longest-present racer when the host leaves', () => {
    const room = manager.createRoom({ type: 'PRIVATE', mode: 'CODE', hostId: 'u1' });

    manager.joinRoom({ code: room.code, user: makeUser('u1'), socketId: 's1', now: 1000 });
    manager.joinRoom({ code: room.code, user: makeUser('u2'), socketId: 's2', now: 2000 });
    manager.joinRoom({ code: room.code, user: makeUser('u3'), socketId: 's3', now: 3000 });

    expect(room.hostId).toBe('u1');

    const res = manager.leaveRoom({ code: room.code, userId: 'u1' });
    expect(res.deleted).toBe(false);
    expect(res.room.hostId).toBe('u2');
    expect(res.room.racers.map((r) => r.userId)).toEqual(['u2', 'u3']);
  });

  it('quick-matches racers into an open public WAITING room of the same mode up to capacity', () => {
    const first = manager.quickMatch({ user: makeUser('u1'), socketId: 's1', mode: 'HINGLISH', now: 10 });
    const second = manager.quickMatch({ user: makeUser('u2'), socketId: 's2', mode: 'HINGLISH', now: 20 });
    const differentMode = manager.quickMatch({
      user: makeUser('u3'),
      socketId: 's3',
      mode: 'NUMBERS',
      now: 30,
    });

    expect(second.room.code).toBe(first.room.code);
    expect(differentMode.room.code).not.toBe(first.room.code);
    expect(first.room.waitingSince).toBe(10);
    expect(first.room.status).toBe('WAITING');
  });

  it('cleans up empty rooms when the last racer leaves', () => {
    const { room } = manager.quickMatch({ user: makeUser('u1'), socketId: 's1', mode: 'QUOTE' });
    const code = room.code;

    const result = manager.leaveRoom({ socketId: 's1' });
    expect(result.deleted).toBe(true);
    expect(manager.getRoom(code)).toBeNull();
    expect(manager.getMetrics().liveRooms).toBe(0);
  });

  it('never leaks text body or socketId in serialized room:state', () => {
    const room = manager.createRoom({ type: 'PUBLIC', mode: 'QUOTE' });
    room.text = 'Secret race text body that must not leak';
    manager.joinRoom({ code: room.code, user: makeUser('u1', 'Neha'), socketId: 'secret-sock', now: 500 });

    const state = serializeRoomState(room);
    expect(state.text).toBeUndefined();
    expect(state.racers[0]).toEqual({
      userId: 'u1',
      name: 'Neha',
      isGuest: false,
      connected: true,
      joinedAt: 500,
    });
  });
});
