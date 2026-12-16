import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const VALID_MODES = ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'];
export const ROOM_STATUSES = ['WAITING', 'COUNTDOWN', 'RUNNING', 'FINISHED'];
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;

/**
 * Generates a random 6-character uppercase room code.
 * Excludes easily confused characters (0, O, 1, I).
 * @param {(code: string) => boolean} [exists]
 * @returns {string}
 */
export function generateRoomCode(exists = () => false) {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const bytes = crypto.randomBytes(CODE_LENGTH);
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i += 1) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!exists(code)) {
      return code;
    }
  }
  throw new ApiError(500, 'CODE_GENERATION_FAILED', 'Unable to allocate unique room code');
}

function validateMode(mode) {
  if (!VALID_MODES.includes(mode)) {
    throw new ApiError(400, 'INVALID_MODE', `Mode must be one of: ${VALID_MODES.join(', ')}`);
  }
}

function clampMaxPlayers(requested, limit) {
  if (requested === undefined || requested === null) {
    return limit;
  }
  const num = Number(requested);
  if (!Number.isInteger(num) || num < 2 || num > limit) {
    throw new ApiError(400, 'INVALID_MAX_PLAYERS', `maxPlayers must be an integer between 2 and ${limit}`);
  }
  return num;
}

function selectLongestPresentHost(racers) {
  if (!racers.length) return null;
  const connected = racers.filter((r) => r.connected);
  const pool = connected.length ? connected : racers;
  const sorted = [...pool].sort((a, b) => a.joinedAt - b.joinedAt);
  return sorted[0].userId;
}

/**
 * Projects an internal room object into the public `room:state` payload.
 * Never includes the race text body before `race:start`.
 * @param {object} room
 */
export function serializeRoomState(room) {
  if (!room) return null;
  const serialized = {
    code: room.code,
    type: room.type,
    mode: room.mode,
    maxPlayers: room.maxPlayers,
    status: room.status,
    startAt: room.startAt,
    textId: room.textId,
    hostId: room.hostId,
    waitingSince: room.waitingSince,
    racers: room.racers.map((r) => {
      const base = {
        userId: r.userId,
        name: r.name,
        isGuest: Boolean(r.isGuest),
        connected: Boolean(r.connected),
        joinedAt: r.joinedAt,
      };
      if (r.isGhost) base.isGhost = true;
      if (!r.connected && !r.isGhost) base.disconnected = true;
      return base;
    }),
  };
  if (room.tournament) {
    serialized.tournament = {
      enabled: Boolean(room.tournament.enabled),
      totalRounds: room.tournament.totalRounds,
      currentRound: room.tournament.currentRound,
      standings: room.tournament.standings || [],
      champion: room.tournament.champion || null,
    };
  }
  return serialized;
}

/**
 * Creates an in-memory room manager instance.
 * @param {{ maxRoomSize?: number }} [options]
 */
export function createRoomManager({ maxRoomSize = env.maxRoomSize } = {}) {
  const rooms = new Map();
  const socketIndex = new Map();
  const userIndex = new Map();

  function getRoom(code) {
    if (!code || typeof code !== 'string') return null;
    return rooms.get(code.trim().toUpperCase()) || null;
  }

  function getRoomBySocket(socketId) {
    const code = socketIndex.get(socketId);
    return code ? rooms.get(code) || null : null;
  }

  function getRoomByUser(userId) {
    const code = userIndex.get(userId);
    return code ? rooms.get(code) || null : null;
  }

  function createRoom({
    type = 'PUBLIC',
    mode = 'QUOTE',
    hostId = null,
    maxPlayers,
    code,
    now = Date.now(),
  } = {}) {
    if (!['PUBLIC', 'PRIVATE'].includes(type)) {
      throw new ApiError(400, 'INVALID_ROOM_TYPE', 'Room type must be PUBLIC or PRIVATE');
    }
    validateMode(mode);
    const resolvedMax = clampMaxPlayers(maxPlayers, maxRoomSize);
    const roomCode = code
      ? code.trim().toUpperCase()
      : generateRoomCode((candidate) => rooms.has(candidate));

    if (rooms.has(roomCode)) {
      throw new ApiError(409, 'ROOM_EXISTS', `Room ${roomCode} already exists`);
    }

    const room = {
      code: roomCode,
      type,
      mode,
      maxPlayers: resolvedMax,
      hostId,
      status: 'WAITING',
      startAt: null,
      textId: null,
      currentRaceId: null,
      waitingSince: null,
      racers: [],
      timers: {},
      race: null,
      tournament: null,
      createdAt: now,
    };

    rooms.set(roomCode, room);
    return room;
  }

  function joinRoom({ code, user, socketId = null, now = Date.now() }) {
    if (!user || !user.userId) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authenticated user is required to join a room');
    }

    const room = getRoom(code);
    if (!room) {
      throw new ApiError(404, 'ROOM_NOT_FOUND', `Room ${code} was not found`);
    }

    const previousCode = userIndex.get(user.userId);
    if (previousCode && previousCode !== room.code) {
      leaveRoom({ code: previousCode, userId: user.userId });
    }

    const existing = room.racers.find((r) => r.userId === user.userId);
    if (existing) {
      if (existing.socketId && existing.socketId !== socketId) {
        socketIndex.delete(existing.socketId);
      }
      existing.socketId = socketId ?? existing.socketId;
      existing.name = user.name || existing.name;
      existing.connected = true;
      existing.disconnectedAt = null;
      if (existing.socketId) {
        socketIndex.set(existing.socketId, room.code);
      }
      userIndex.set(user.userId, room.code);
      return { room, racer: existing, rejoined: true };
    }

    if (room.status !== 'WAITING') {
      throw new ApiError(409, 'RACE_IN_PROGRESS', 'Cannot join a room while a race is in progress');
    }

    if (room.racers.length >= room.maxPlayers) {
      throw new ApiError(409, 'ROOM_FULL', 'Room has reached maximum capacity');
    }

    const racer = {
      userId: user.userId,
      name: user.name || 'Racer',
      isGuest: Boolean(user.isGuest),
      socketId,
      joinedAt: now,
      connected: true,
      disconnectedAt: null,
    };

    room.racers.push(racer);
    if (!room.hostId) {
      room.hostId = racer.userId;
    }
    if (room.waitingSince === null) {
      room.waitingSince = now;
    }

    if (socketId) {
      socketIndex.set(socketId, room.code);
    }
    userIndex.set(user.userId, room.code);

    return { room, racer, rejoined: false };
  }

  function quickMatch({ user, socketId = null, mode = 'QUOTE', now = Date.now() }) {
    validateMode(mode);

    const existingCode = userIndex.get(user?.userId);
    if (existingCode) {
      const currentRoom = rooms.get(existingCode);
      if (
        currentRoom &&
        currentRoom.type === 'PUBLIC' &&
        currentRoom.mode === mode &&
        currentRoom.status === 'WAITING'
      ) {
        return joinRoom({ code: currentRoom.code, user, socketId, now });
      }
    }

    let targetRoom = null;
    for (const room of rooms.values()) {
      if (
        room.type === 'PUBLIC' &&
        room.mode === mode &&
        room.status === 'WAITING' &&
        room.racers.length < room.maxPlayers
      ) {
        targetRoom = room;
        break;
      }
    }

    if (!targetRoom) {
      targetRoom = createRoom({ type: 'PUBLIC', mode, now });
    }

    return joinRoom({ code: targetRoom.code, user, socketId, now });
  }

  function leaveRoom({ code, userId, socketId } = {}) {
    const resolvedCode =
      (code && code.trim().toUpperCase()) ||
      (socketId && socketIndex.get(socketId)) ||
      (userId && userIndex.get(userId));

    if (!resolvedCode) {
      return { room: null, deleted: false, code: null, removedRacer: null };
    }

    const room = rooms.get(resolvedCode);
    if (!room) {
      if (socketId) socketIndex.delete(socketId);
      if (userId) userIndex.delete(userId);
      return { room: null, deleted: false, code: resolvedCode, removedRacer: null };
    }

    const idx = room.racers.findIndex(
      (r) => (userId && r.userId === userId) || (socketId && r.socketId === socketId)
    );
    if (idx === -1) {
      return { room, deleted: false, code: room.code, removedRacer: null };
    }

    const [removed] = room.racers.splice(idx, 1);
    if (removed.socketId) {
      socketIndex.delete(removed.socketId);
    }
    if (userIndex.get(removed.userId) === room.code) {
      userIndex.delete(removed.userId);
    }

    if (room.racers.length === 0) {
      deleteRoom(room.code);
      return { room: null, deleted: true, code: room.code, removedRacer: removed };
    }

    if (room.hostId === removed.userId) {
      room.hostId = selectLongestPresentHost(room.racers);
    }

    return { room, deleted: false, code: room.code, removedRacer: removed };
  }

  function markDisconnected({ socketId, now = Date.now() } = {}) {
    if (!socketId) return null;
    const code = socketIndex.get(socketId);
    if (!code) return null;
    const room = rooms.get(code);
    socketIndex.delete(socketId);
    if (!room) return null;

    const racer = room.racers.find((r) => r.socketId === socketId);
    if (!racer) return null;

    racer.connected = false;
    racer.disconnectedAt = now;
    racer.socketId = null;
    return { room, racer };
  }

  function deleteRoom(code) {
    const normalized = code?.trim().toUpperCase();
    const room = rooms.get(normalized);
    if (!room) return false;

    for (const timer of Object.values(room.timers || {})) {
      if (timer) clearTimeout(timer);
    }
    for (const racer of room.racers) {
      if (racer.socketId) socketIndex.delete(racer.socketId);
      if (userIndex.get(racer.userId) === room.code) userIndex.delete(racer.userId);
    }
    rooms.delete(normalized);
    return true;
  }

  function getRoomState(code) {
    return serializeRoomState(getRoom(code));
  }

  function listRooms() {
    return Array.from(rooms.values()).map(serializeRoomState);
  }

  function getMetrics() {
    let totalRacers = 0;
    let activeRaces = 0;
    for (const room of rooms.values()) {
      totalRacers += room.racers.filter((r) => r.connected).length;
      if (room.status === 'COUNTDOWN' || room.status === 'RUNNING') {
        activeRaces += 1;
      }
    }
    return {
      liveRooms: rooms.size,
      totalRacers,
      activeRaces,
    };
  }

  function clear() {
    for (const code of Array.from(rooms.keys())) {
      deleteRoom(code);
    }
    socketIndex.clear();
    userIndex.clear();
  }

  return {
    get maxRoomSize() {
      return maxRoomSize;
    },
    getRoom,
    getRoomBySocket,
    getRoomByUser,
    getRoomState,
    createRoom,
    joinRoom,
    quickMatch,
    leaveRoom,
    markDisconnected,
    deleteRoom,
    listRooms,
    getMetrics,
    clear,
  };
}

export const roomManager = createRoomManager();
export default roomManager;
