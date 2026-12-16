import { verifyToken } from '../middlewares/auth.middleware.js';
import { setRealtimeMetricsProvider } from '../config/metrics.js';
import { roomManager } from '../services/room.manager.js';
import { registerTimeHandlers } from './time.handlers.js';
import { registerRoomHandlers } from './rooms.handlers.js';
import { createRaceLifecycle } from './race.lifecycle.js';

/**
 * Extracts raw JWT or guest token from Socket.io handshake.
 * @param {import('socket.io').Socket} socket
 * @returns {string}
 */
export function extractSocketToken(socket) {
  const authToken = socket.handshake?.auth?.token;
  const headerAuth = socket.handshake?.headers?.authorization;
  const queryToken = socket.handshake?.query?.token;

  const raw =
    (typeof authToken === 'string' && authToken) ||
    (typeof headerAuth === 'string' && headerAuth) ||
    (typeof queryToken === 'string' && queryToken) ||
    '';

  return raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw.trim();
}

/**
 * Creates Socket.io middleware that verifies JWT/guest token and rejects banned users.
 * Populates `socket.user` and `socket.data.user` with `{ userId, name, role, isGuest }`.
 * @param {{ verifyTokenFn?: (token: string) => Promise<object> }} [options]
 */
export function createSocketAuthMiddleware({ verifyTokenFn = verifyToken } = {}) {
  return async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      const verified = await verifyTokenFn(token);
      const userContext = {
        userId: verified.userId,
        name: verified.name,
        role: verified.role,
        isGuest: Boolean(verified.isGuest),
      };

      socket.user = userContext;
      socket.data.user = userContext;
      next();
    } catch (err) {
      const rejection = new Error(err?.message || 'Unauthorized socket connection');
      rejection.data = {
        code: err?.code || 'UNAUTHORIZED',
      };
      next(rejection);
    }
  };
}

/**
 * Attaches authentication middleware and realtime event handlers to a Socket.io server.
 * @param {import('socket.io').Server} io
 * @param {{ manager?: object, verifyTokenFn?: Function }} [options]
 */
export function attachRealtime(
  io,
  { manager = roomManager, verifyTokenFn = verifyToken, lifecycleOptions = {} } = {}
) {
  io.use(createSocketAuthMiddleware({ verifyTokenFn }));
  const lifecycle = createRaceLifecycle({ io, manager, options: lifecycleOptions });

  setRealtimeMetricsProvider(() => {
    const m = manager.getMetrics();
    return {
      liveRooms: m.liveRooms,
      activeRaces: m.activeRaces,
      totalRacers: m.totalRacers,
      activeSockets: io.engine?.clientsCount ?? io.sockets?.sockets?.size ?? 0,
      avgLatencyMs: 0,
      rooms: manager.listRooms(),
    };
  });

  io.on('connection', (socket) => {
    socket.data.manager = manager;
    registerTimeHandlers(socket);
    registerRoomHandlers(io, socket, { manager, lifecycle });
    lifecycle.registerRaceHandlers(socket);
  });

  return io;
}
