import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAuth, requireRacer } from '../middlewares/auth.middleware.js';
import { Room } from '../models/Room.model.js';
import { roomManager, serializeRoomState, VALID_MODES } from '../services/room.manager.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const createRoomSchema = z.object({
  mode: z.enum(VALID_MODES).default('QUOTE'),
  maxPlayers: z.coerce.number().int().min(2).max(env.maxRoomSize).default(env.maxRoomSize),
});

/**
 * Creates the Express router for `/api/v1/rooms`.
 * @param {{ manager?: object, RoomModel?: object }} [deps]
 */
export function createRoomsRouter({ manager = roomManager, RoomModel = Room } = {}) {
  const router = Router();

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
        await RoomModel.create({
          code: room.code,
          type: 'PRIVATE',
          hostId: req.user.userId,
          mode: room.mode,
          maxPlayers: room.maxPlayers,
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
    '/:code',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rawCode = typeof req.params.code === 'string' ? req.params.code.trim().toUpperCase() : '';
      if (!rawCode) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Room code is required');
      }

      let room = manager.getRoom(rawCode);
      if (!room) {
        const persisted = await RoomModel.findOne({ code: rawCode }).lean();
        if (!persisted) {
          throw new ApiError(404, 'ROOM_NOT_FOUND', `Room ${rawCode} was not found`);
        }
        room = manager.createRoom({
          code: persisted.code,
          type: persisted.type,
          mode: persisted.mode,
          maxPlayers: persisted.maxPlayers,
          hostId: persisted.hostId ? persisted.hostId.toString() : null,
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

const roomsRoutes = createRoomsRouter();
export default roomsRoutes;
