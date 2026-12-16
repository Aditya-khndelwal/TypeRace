import { generateUuid, isDbConnected, isValidUuid } from '../config/db.js';
import { getRandomText, getTopRun } from '../services/text.service.js';
import { createSocketRateLimiter, createTracker } from '../services/batch.service.js';
import { decompressKeystrokes } from '../services/anticheat.service.js';
import { finalizeRace } from '../services/race.finalize.js';
import { applyTournamentRound, createTournamentState } from '../services/tournament.service.js';
import { serializeRoomState, VALID_MODES } from '../services/room.manager.js';

const FALLBACK_TEXT =
  'The quick brown fox jumps over the lazy dog while practicing steady typing rhythm and accuracy.';

function roomChannel(code) {
  return `room:${code}`;
}

function sendAck(ack, payload) {
  if (typeof ack === 'function') {
    ack(payload);
  }
}

function emitRoomError(socket, ack, code, message) {
  const err = { code, message };
  socket.emit('room:error', err);
  sendAck(ack, { ok: false, error: err });
}

function buildGhostTimeline(text, topRun) {
  const targetLen = Math.max(1, text.length);
  if (topRun && Array.isArray(topRun.keys) && topRun.keys.length > 0) {
    const rawKeys = Array.isArray(topRun.keys[0])
      ? decompressKeystrokes(topRun.keys)
      : topRun.keys;

    const steps = [];
    let typed = 0;
    for (const ev of rawKeys) {
      if (!ev || typeof ev.k !== 'string') continue;
      if (ev.k === 'Backspace') {
        typed = Math.max(0, typed - 1);
      } else if ([...ev.k.normalize('NFC')].length === 1) {
        typed = Math.min(targetLen, typed + 1);
      }
      steps.push({
        t: Math.max(0, Number(ev.t) || 0),
        pos: typed / targetLen,
      });
    }
    if (steps.length > 0) {
      return {
        wpm: Number(topRun.wpm) || 65,
        steps,
        durationMs: steps[steps.length - 1].t || targetLen * 185,
      };
    }
  }

  // Synthetic 65 WPM ghost (~185 ms per character) when text has no recorded top run yet
  const msPerChar = 185;
  const steps = [];
  for (let i = 1; i <= targetLen; i += 1) {
    steps.push({
      t: i * msPerChar,
      pos: i / targetLen,
    });
  }
  return {
    wpm: 65,
    steps,
    durationMs: targetLen * msPerChar,
  };
}

function sampleGhostProgress(ghost, elapsedMs) {
  if (!ghost || !ghost.steps.length) {
    return { pos: 0, wpm: 0, done: false };
  }
  let pos = 0;
  for (let i = 0; i < ghost.steps.length; i += 1) {
    if (ghost.steps[i].t <= elapsedMs) {
      pos = ghost.steps[i].pos;
    } else {
      break;
    }
  }
  const done = elapsedMs >= ghost.durationMs || pos >= 1;
  return {
    pos: done ? 1 : Math.min(1, pos),
    wpm: elapsedMs > 0 ? Math.round(ghost.wpm) : 0,
    done,
  };
}

function clearRoomTimers(room) {
  if (!room?.timers) return;
  for (const [key, timer] of Object.entries(room.timers)) {
    if (!timer) continue;
    if (key === 'progressInterval') {
      clearInterval(timer);
    } else {
      clearTimeout(timer);
    }
    room.timers[key] = null;
  }
  if (room.race?.reconnectTimers) {
    for (const timer of room.race.reconnectTimers.values()) {
      clearTimeout(timer);
    }
    room.race.reconnectTimers.clear();
  }
}

/**
 * Creates the Stage 6 race lifecycle controller attached to a Socket.io server and RoomManager.
 */
export function createRaceLifecycle({ io, manager, options = {} }) {
  const {
    publicWaitMs = 10000,
    countdownMs = 5000,
    preStartLeadMs = 400,
    progressIntervalMs = 100,
    dnfTimeoutMs = 120000,
    resultsDurationMs = 8000,
    reconnectGraceMs = 15000,
    flushTimeoutMs = 2000,
    getRandomTextFn = null,
    getTopRunFn = null,
    finalizeRaceFn = finalizeRace,
  } = options;

  const rateLimiter = createSocketRateLimiter();

  function broadcastState(room) {
    if (!room) return;
    io.to(roomChannel(room.code)).emit('room:state', serializeRoomState(room));
  }

  async function resolveText(mode) {
    if (typeof getRandomTextFn === 'function') {
      const custom = await getRandomTextFn(mode);
      if (custom?.body) return custom;
    }
    if (isDbConnected()) {
      const dbText = await getRandomText(mode);
      if (dbText?.body) return dbText;
    }
    return {
      _id: generateUuid(),
      body: FALLBACK_TEXT,
      mode,
    };
  }

  async function resolveTopRun(textId) {
    if (typeof getTopRunFn === 'function') {
      return getTopRunFn(textId);
    }
    if (isDbConnected() && isValidUuid(String(textId))) {
      return getTopRun(textId);
    }
    return null;
  }

  function allHumanRacersFinished(room) {
    const humanRacers = room.racers.filter((r) => !r.isGhost);
    if (humanRacers.length === 0) return true;
    return humanRacers.every((r) => {
      const st = room.race?.racers?.get(r.userId);
      return Boolean(st && (st.done || st.dnf));
    });
  }

  async function finishRace(room) {
    if (!room?.race || room.race.finalizing) {
      return;
    }
    room.race.finalizing = true;
    clearRoomTimers(room);

    room.status = 'FINISHED';
    const currentRace = room.race;

    let finalized = { raceDoc: null, results: [] };
    try {
      finalized = await finalizeRaceFn(room, currentRace, { flushTimeoutMs });
    } catch (err) {
      console.error('finalizeRace error:', err);
    }

    let tournamentSnapshot = null;
    if (room.tournament?.enabled) {
      applyTournamentRound(room.tournament, finalized.results);
      tournamentSnapshot = {
        enabled: true,
        totalRounds: room.tournament.totalRounds,
        currentRound: room.tournament.currentRound,
        standings: room.tournament.standings,
        champion: room.tournament.champion,
      };
    }

    const resultMap = new Map(finalized.results.map((r) => [r.userId, r]));
    for (const racer of room.racers) {
      if (racer.isGhost || !racer.socketId) continue;
      const own = resultMap.get(racer.userId) || {};
      io.to(racer.socketId).emit('race:result', {
        ...own,
        results: finalized.results,
        ...(tournamentSnapshot ? { tournament: tournamentSnapshot } : {}),
      });
    }

    broadcastState(room);

    room.timers.resetTimer = setTimeout(() => {
      const activeRoom = manager.getRoom(room.code);
      if (!activeRoom) return;

      activeRoom.status = 'WAITING';
      activeRoom.startAt = null;
      activeRoom.textId = null;
      activeRoom.currentRaceId = null;
      activeRoom.race = null;
      if (
        activeRoom.tournament?.enabled &&
        activeRoom.tournament.currentRound >= activeRoom.tournament.totalRounds
      ) {
        activeRoom.tournament = createTournamentState(activeRoom.tournament.totalRounds);
      }
      activeRoom.racers = activeRoom.racers.filter((r) => !r.isGhost && r.connected);

      if (activeRoom.racers.length === 0) {
        manager.deleteRoom(activeRoom.code);
        return;
      }

      if (!activeRoom.racers.some((r) => r.userId === activeRoom.hostId)) {
        activeRoom.hostId = activeRoom.racers[0].userId;
      }
      activeRoom.waitingSince = Date.now();
      broadcastState(activeRoom);

      if (activeRoom.type === 'PUBLIC') {
        schedulePublicWaitTimer(activeRoom);
      }
    }, resultsDurationMs);
  }

  function startProgressLoop(room) {
    if (room.timers.progressInterval) {
      clearInterval(room.timers.progressInterval);
    }

    room.timers.progressInterval = setInterval(() => {
      if (!room.race || room.status !== 'RUNNING') {
        clearInterval(room.timers.progressInterval);
        room.timers.progressInterval = null;
        return;
      }

      const elapsedMs = Math.max(1, Date.now() - room.race.startAt);
      const textLen = Math.max(1, room.race.text.length);
      const updates = [];

      for (const racer of room.racers) {
        if (racer.isGhost) continue;
        const st = room.race.racers.get(racer.userId);
        if (!st) continue;

        const pos = Math.min(1, st.tracker.position() / textLen);
        const minutes = elapsedMs / 60000;
        const wpm = minutes > 0 ? Math.round(st.tracker.position() / 5 / minutes) : 0;
        const done = Boolean(st.done);

        if (pos !== st.lastSentPos || wpm !== st.lastSentWpm || done !== st.lastSentDone) {
          st.lastSentPos = pos;
          st.lastSentWpm = wpm;
          st.lastSentDone = done;
          updates.push({ userId: racer.userId, pos, wpm, done });
        }
      }

      if (room.race.ghost) {
        const g = room.race.ghost;
        const sample = sampleGhostProgress(g, elapsedMs);
        if (
          sample.pos !== g.lastSentPos ||
          sample.wpm !== g.lastSentWpm ||
          sample.done !== g.lastSentDone
        ) {
          g.lastSentPos = sample.pos;
          g.lastSentWpm = sample.wpm;
          g.lastSentDone = sample.done;
          updates.push({ userId: 'ghost', ...sample });
        }
      }

      if (updates.length > 0) {
        io.to(roomChannel(room.code)).emit('race:progress', updates);
      }
    }, progressIntervalMs);
  }

  async function startCountdown(room, { withGhost = false } = {}) {
    if (!room || room.status !== 'WAITING' || room.racers.length === 0) {
      return;
    }

    if (room.timers.waitTimer) {
      clearTimeout(room.timers.waitTimer);
      room.timers.waitTimer = null;
    }

    room.status = 'COUNTDOWN';
    const textDoc = await resolveText(room.mode);
    const activeRoom = manager.getRoom(room.code);
    if (!activeRoom || activeRoom.racers.length === 0) {
      return;
    }

    const raceId = generateUuid();
    const startAt = Date.now() + countdownMs;

    activeRoom.textId = String(textDoc._id || textDoc.id);
    activeRoom.currentRaceId = raceId;
    activeRoom.startAt = startAt;

    let ghost = null;
    if (withGhost) {
      const topRun = await resolveTopRun(textDoc._id);
      ghost = {
        ...buildGhostTimeline(textDoc.body, topRun),
        lastSentPos: -1,
        lastSentWpm: -1,
        lastSentDone: false,
      };
      if (!activeRoom.racers.some((r) => r.isGhost)) {
        activeRoom.racers.push({
          userId: 'ghost',
          name: 'Ghost (Top Run)',
          isGuest: false,
          isGhost: true,
          socketId: null,
          joinedAt: Date.now(),
          connected: true,
          disconnectedAt: null,
        });
      }
    }

    const racerStates = new Map();
    for (const racer of activeRoom.racers) {
      if (racer.isGhost) continue;
      racerStates.set(racer.userId, {
        tracker: createTracker(textDoc.body),
        metaEvents: [],
        done: false,
        dnf: false,
        finishT: null,
        lastSentPos: -1,
        lastSentWpm: -1,
        lastSentDone: false,
      });
    }

    activeRoom.race = {
      raceId,
      textId: activeRoom.textId,
      text: textDoc.body,
      mode: activeRoom.mode,
      startAt,
      racers: racerStates,
      ghost,
      firstFinisherAt: null,
      finalizing: false,
      reconnectTimers: new Map(),
    };

    broadcastState(activeRoom);

    const emitDelay = Math.max(0, countdownMs - preStartLeadMs);
    activeRoom.timers.raceStartTimer = setTimeout(() => {
      const liveRoom = manager.getRoom(activeRoom.code);
      if (!liveRoom?.race || liveRoom.race.raceId !== raceId) return;
      io.to(roomChannel(liveRoom.code)).emit('race:start', {
        raceId,
        text: liveRoom.race.text,
        startAt: liveRoom.race.startAt,
      });
    }, emitDelay);

    activeRoom.timers.runTimer = setTimeout(() => {
      const liveRoom = manager.getRoom(activeRoom.code);
      if (!liveRoom?.race || liveRoom.race.raceId !== raceId) return;
      liveRoom.status = 'RUNNING';
      broadcastState(liveRoom);
      startProgressLoop(liveRoom);
    }, countdownMs);
  }

  function schedulePublicWaitTimer(room) {
    if (!room || room.type !== 'PUBLIC' || room.status !== 'WAITING') {
      return;
    }
    if (room.racers.length >= room.maxPlayers) {
      void startCountdown(room, { withGhost: false });
      return;
    }
    if (room.timers.waitTimer) {
      return;
    }
    room.timers.waitTimer = setTimeout(() => {
      room.timers.waitTimer = null;
      const liveRoom = manager.getRoom(room.code);
      if (!liveRoom || liveRoom.status !== 'WAITING' || liveRoom.racers.length === 0) {
        return;
      }
      const humanCount = liveRoom.racers.filter((r) => !r.isGhost).length;
      if (humanCount >= 2) {
        void startCountdown(liveRoom, { withGhost: false });
      } else if (humanCount === 1) {
        void startCountdown(liveRoom, { withGhost: true });
      }
    }, publicWaitMs);
  }

  function onRoomJoined(room, { socket, rejoined }) {
    if (!room) return;

    if (rejoined && room.race && (room.status === 'COUNTDOWN' || room.status === 'RUNNING')) {
      const timer = room.race.reconnectTimers.get(socket.user.userId);
      if (timer) {
        clearTimeout(timer);
        room.race.reconnectTimers.delete(socket.user.userId);
      }
      socket.emit('race:start', {
        raceId: room.race.raceId,
        text: room.race.text,
        startAt: room.race.startAt,
      });
      return;
    }

    if (room.type === 'PUBLIC' && room.status === 'WAITING') {
      schedulePublicWaitTimer(room);
    }
  }

  function onRoomLeft(room) {
    if (!room) return;
    if (room.status === 'RUNNING' && allHumanRacersFinished(room)) {
      void finishRace(room);
    }
  }

  function onSocketDisconnect(socket) {
    const current = manager.getRoomBySocket(socket.id);
    if (!current) return false;

    if (current.status === 'COUNTDOWN' || current.status === 'RUNNING') {
      const marked = manager.markDisconnected({ socketId: socket.id });
      if (!marked) return false;
      const { room, racer } = marked;
      broadcastState(room);

      if (room.race) {
        const timer = setTimeout(() => {
          room.race?.reconnectTimers.delete(racer.userId);
          if (racer.connected) return;
          const st = room.race?.racers.get(racer.userId);
          if (st) {
            st.dnf = true;
            st.done = true;
          }
          if (allHumanRacersFinished(room)) {
            void finishRace(room);
          }
        }, reconnectGraceMs);
        room.race.reconnectTimers.set(racer.userId, timer);
      }
      return true;
    }

    return false;
  }

  function registerRaceHandlers(socket) {
    socket.on('room:start', async (_payload, ack) => {
      try {
        const room = manager.getRoomBySocket(socket.id);
        if (!room) {
          emitRoomError(socket, ack, 'NOT_IN_ROOM', 'You are not in a room');
          return;
        }
        if (room.hostId !== socket.user.userId) {
          emitRoomError(socket, ack, 'FORBIDDEN', 'Only the host can start the race');
          return;
        }
        if (room.status !== 'WAITING') {
          emitRoomError(socket, ack, 'INVALID_STATE', 'Race already started');
          return;
        }
        const humanCount = room.racers.filter((r) => !r.isGhost).length;
        await startCountdown(room, { withGhost: room.type === 'PUBLIC' && humanCount === 1 });
        sendAck(ack, { ok: true });
      } catch (err) {
        emitRoomError(socket, ack, err?.code || 'START_FAILED', err?.message || 'Failed to start');
      }
    });

    socket.on('room:kick', (payload = {}, ack) => {
      const room = manager.getRoomBySocket(socket.id);
      if (!room) {
        emitRoomError(socket, ack, 'NOT_IN_ROOM', 'You are not in a room');
        return;
      }
      if (room.hostId !== socket.user.userId) {
        emitRoomError(socket, ack, 'FORBIDDEN', 'Only the host can kick racers');
        return;
      }
      if (room.status !== 'WAITING') {
        emitRoomError(socket, ack, 'INVALID_STATE', 'Cannot kick during an active race');
        return;
      }
      const targetId = payload?.userId;
      if (!targetId || targetId === socket.user.userId) {
        emitRoomError(socket, ack, 'INVALID_TARGET', 'Cannot kick yourself');
        return;
      }
      const target = room.racers.find((r) => r.userId === targetId);
      if (!target) {
        emitRoomError(socket, ack, 'NOT_FOUND', 'Racer not found in room');
        return;
      }

      const targetSocketId = target.socketId;
      const result = manager.leaveRoom({ code: room.code, userId: targetId });
      if (targetSocketId) {
        const targetSocket = io.sockets.sockets.get(targetSocketId);
        targetSocket?.leave(roomChannel(room.code));
        targetSocket?.emit('room:error', {
          code: 'KICKED',
          message: 'You were kicked from the room by the host',
        });
      }
      if (result.room && !result.deleted) {
        broadcastState(result.room);
      }
      sendAck(ack, { ok: true });
    });

    socket.on('room:settings', (payload = {}, ack) => {
      const room = manager.getRoomBySocket(socket.id);
      if (!room) {
        emitRoomError(socket, ack, 'NOT_IN_ROOM', 'You are not in a room');
        return;
      }
      if (room.hostId !== socket.user.userId) {
        emitRoomError(socket, ack, 'FORBIDDEN', 'Only the host can change room settings');
        return;
      }
      if (room.status !== 'WAITING') {
        emitRoomError(socket, ack, 'INVALID_STATE', 'Cannot change settings during an active race');
        return;
      }

      if (payload.mode !== undefined) {
        const nextMode = String(payload.mode).trim().toUpperCase();
        if (!VALID_MODES.includes(nextMode)) {
          emitRoomError(socket, ack, 'INVALID_MODE', 'Invalid text mode');
          return;
        }
        room.mode = nextMode;
      }

      if (payload.maxPlayers !== undefined) {
        const nextMax = Number(payload.maxPlayers);
        const minAllowed = Math.max(2, room.racers.length);
        if (!Number.isInteger(nextMax) || nextMax < minAllowed || nextMax > manager.maxRoomSize) {
          emitRoomError(
            socket,
            ack,
            'INVALID_MAX_PLAYERS',
            `maxPlayers must be between ${minAllowed} and ${manager.maxRoomSize}`
          );
          return;
        }
        room.maxPlayers = nextMax;
      }

      if (payload.tournament !== undefined) {
        room.tournament = payload.tournament ? createTournamentState(3) : null;
      }

      broadcastState(room);
      sendAck(ack, { ok: true, data: serializeRoomState(room) });
    });

    socket.on('race:keys', (payload = {}, ack) => {
      const room = manager.getRoomBySocket(socket.id);
      if (!room?.race) {
        sendAck(ack, { ok: false, reason: 'NO_ACTIVE_RACE' });
        return;
      }
      if (payload.raceId && payload.raceId !== room.race.raceId) {
        sendAck(ack, { ok: false, reason: 'RACE_ID_MISMATCH' });
        return;
      }
      if (room.status !== 'RUNNING' && Date.now() < room.race.startAt - 250) {
        sendAck(ack, { ok: false, reason: 'RACE_NOT_STARTED' });
        return;
      }
      if (!rateLimiter.allow(socket.id)) {
        sendAck(ack, { ok: false, reason: 'RATE_LIMITED' });
        return;
      }

      const st = room.race.racers.get(socket.user.userId);
      if (!st) {
        sendAck(ack, { ok: false, reason: 'NOT_A_RACER' });
        return;
      }

      const ingestRes = st.tracker.ingest({ seq: payload.seq, keys: payload.keys });
      if (ingestRes.accepted && st.tracker.isDone() && !st.done) {
        st.done = true;
        st.finishT = Math.max(1, Date.now() - room.race.startAt);
        if (!room.race.firstFinisherAt) {
          room.race.firstFinisherAt = Date.now();
          room.timers.dnfTimer = setTimeout(() => {
            const liveRoom = manager.getRoom(room.code);
            if (liveRoom?.race?.raceId === room.race?.raceId) {
              void finishRace(liveRoom);
            }
          }, dnfTimeoutMs);
        }
        if (allHumanRacersFinished(room)) {
          void finishRace(room);
        }
      }

      sendAck(ack, { ok: ingestRes.accepted, ...ingestRes });
    });

    socket.on('race:meta', (payload = {}, ack) => {
      const room = manager.getRoomBySocket(socket.id);
      if (!room?.race) {
        sendAck(ack, { ok: false });
        return;
      }
      if (payload.raceId && payload.raceId !== room.race.raceId) {
        sendAck(ack, { ok: false });
        return;
      }
      const type = payload.type;
      if (!['blur', 'focus', 'paste'].includes(type)) {
        sendAck(ack, { ok: false });
        return;
      }
      const st = room.race.racers.get(socket.user.userId);
      if (st) {
        st.metaEvents.push({ type, t: Number(payload.t) || 0 });
      }
      sendAck(ack, { ok: true });
    });
  }

  return {
    onRoomJoined,
    onRoomLeft,
    onSocketDisconnect,
    registerRaceHandlers,
    startCountdown,
    finishRace,
  };
}
