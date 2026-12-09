import { getSupabase, isDbConnected } from '../config/db.js';
import { serializeRoomState } from '../services/room.manager.js';

export function roomChannel(code) {
  return `room:${code}`;
}

function sendAck(ack, payload) {
  if (typeof ack === 'function') {
    ack(payload);
  }
}

function handleRoomError(socket, ack, err) {
  const errorPayload = {
    code: err?.code || 'ROOM_ERROR',
    message: err?.message || 'Room operation failed',
  };
  socket.emit('room:error', errorPayload);
  sendAck(ack, { ok: false, error: errorPayload });
}

async function hydratePrivateRoomIfNeeded(manager, rawCode) {
  const code = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
  if (!code) return null;

  const existing = manager.getRoom(code);
  if (existing) return existing;

  if (!isDbConnected()) {
    return null;
  }

  const supabase = getSupabase();
  const { data: persisted } = await supabase
    .from('rooms')
    .select('*')
    .eq('code', code)
    .maybeSingle();

  if (!persisted) return null;

  return manager.createRoom({
    code: persisted.code,
    type: persisted.type,
    mode: persisted.mode,
    maxPlayers: persisted.max_players,
    hostId: persisted.host_id ? String(persisted.host_id) : null,
  });
}

/**
 * Emits the current `room:state` snapshot to all sockets in the room channel.
 * @param {import('socket.io').Server} io
 * @param {object} room
 */
export function broadcastRoomState(io, room) {
  if (!room) return;
  io.to(roomChannel(room.code)).emit('room:state', serializeRoomState(room));
}

/**
 * Registers matchmaking and room membership socket handlers.
 * @param {import('socket.io').Server} io
 * @param {import('socket.io').Socket} socket
 * @param {{ manager: object, lifecycle?: object|null }} deps
 */
export function registerRoomHandlers(io, socket, { manager, lifecycle = null }) {
  async function leavePreviousSocketRoom(targetCode = null) {
    const current = manager.getRoomBySocket(socket.id);
    if (!current || (targetCode && current.code === targetCode)) {
      return;
    }
    socket.leave(roomChannel(current.code));
    const result = manager.leaveRoom({ code: current.code, socketId: socket.id });
    if (result.room && !result.deleted) {
      broadcastRoomState(io, result.room);
      lifecycle?.onRoomLeft(result.room);
    }
  }

  socket.on('room:quick', async (payload = {}, ack) => {
    try {
      const mode = typeof payload?.mode === 'string' ? payload.mode.trim().toUpperCase() : 'QUOTE';
      await leavePreviousSocketRoom();

      const { room, rejoined } = manager.quickMatch({
        user: socket.user,
        socketId: socket.id,
        mode,
      });

      socket.join(roomChannel(room.code));
      const state = serializeRoomState(room);
      io.to(roomChannel(room.code)).emit('room:state', state);
      lifecycle?.onRoomJoined(room, { socket, rejoined: Boolean(rejoined) });
      sendAck(ack, { ok: true, data: state });
    } catch (err) {
      handleRoomError(socket, ack, err);
    }
  });

  socket.on('room:join', async (payload = {}, ack) => {
    try {
      const rawCode = typeof payload?.code === 'string' ? payload.code.trim().toUpperCase() : '';
      if (!rawCode) {
        handleRoomError(socket, ack, { code: 'INVALID_CODE', message: 'Room code is required' });
        return;
      }

      await leavePreviousSocketRoom(rawCode);
      await hydratePrivateRoomIfNeeded(manager, rawCode);

      const { room, rejoined } = manager.joinRoom({
        code: rawCode,
        user: socket.user,
        socketId: socket.id,
      });

      socket.join(roomChannel(room.code));
      const state = serializeRoomState(room);
      io.to(roomChannel(room.code)).emit('room:state', state);
      lifecycle?.onRoomJoined(room, { socket, rejoined: Boolean(rejoined) });
      sendAck(ack, { ok: true, data: state });
    } catch (err) {
      handleRoomError(socket, ack, err);
    }
  });

  socket.on('room:leave', async (_payload, ack) => {
    try {
      await leavePreviousSocketRoom();
      sendAck(ack, { ok: true });
    } catch (err) {
      handleRoomError(socket, ack, err);
    }
  });

  socket.on('disconnect', async () => {
    if (lifecycle?.onSocketDisconnect(socket)) {
      return;
    }
    await leavePreviousSocketRoom();
  });
}
