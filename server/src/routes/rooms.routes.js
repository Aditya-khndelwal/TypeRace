import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { getSupabase } from '../config/db.js';
import { requireAuth, requireRacer } from '../middlewares/auth.middleware.js';
import { roomManager, serializeRoomState, VALID_MODES } from '../services/room.manager.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const createRoomSchema = z.object({
  mode: z.enum(VALID_MODES).default('QUOTE'),
  maxPlayers: z.coerce.number().int().min(2).max(env.maxRoomSize).default(env.maxRoomSize),
});

/**
 * Creates the Express router for `/api/v1/rooms`.
 * @param {{ manager?: object, persistRoom?: Function, findRoomByCode?: Function }} [deps]
 */
export function createRoomsRouter({
  manager = roomManager,
  persistRoom = null,
  findRoomByCode = null,
} = {}) {
  const router = Router();

  const saveRoom =
    persistRoom ||
    (async (payload) => {
      const supabase = getSupabase();
      const { data, error } = await supabase.from('rooms').insert(payload).select('*').single();
      if (error) throw new Error(error.message);
      return data;
    });

  const loadRoom =
    findRoomByCode ||
    (async (code) => {
      const supabase = getSupabase();
      const { data } = await supabase.from('rooms').select('*').eq('code', code).maybeSingle();
      return data;
    });

  router.post(
    '/',
    requireAuth,
    requireRacer,
    asyncHandler(async (req, res) => {
      const parsed = createRoomSchema.safeParse(req.body || {});
      if (!parsed.success) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid room options', parsed.error.flatten());
      }

      const { mode, maxPlayers } = parsed.data;
      const room = manager.createRoom({
        type: 'PRIVATE',
        mode,
        maxPlayers,
        hostId: req.user.userId,
      });

      try {
        await saveRoom({
          code: room.code,
          type: 'PRIVATE',
          host_id: req.user.userId,
          mode: room.mode,
          max_players: room.maxPlayers,
          status: room.status,
        });
      } catch (err) {
        manager.deleteRoom(room.code);
        throw err;
      }

      res.status(201).json({
        success: true,
        data: serializeRoomState(room),
      });
    })
  );

  router.get(
    '/metrics',
    asyncHandler(async (_req, res) => {
      const metrics = manager.getMetrics();
      res.status(200).json({
        success: true,
        data: {
          totalRacers: metrics.totalRacers,
        },
      });
    })
  );

  router.get(
    '/:code',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rawCode = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
      if (!rawCode) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Room code is required');
      }

      let room = manager.getRoom(rawCode);
      if (!room) {
        const persisted = await loadRoom(rawCode);
        if (!persisted) {
          throw new ApiError(404, 'ROOM_NOT_FOUND', `Room ${rawCode} was not found`);
        }
        room = manager.createRoom({
          code: persisted.code,
          type: persisted.type,
          mode: persisted.mode,
          maxPlayers: persisted.max_players ?? persisted.maxPlayers,
          hostId: persisted.host_id || persisted.hostId || null,
        });
      }

      res.status(200).json({
        success: true,
        data: serializeRoomState(room),
      });
    })
  );

  return router;
}

export default createRoomsRouter();
