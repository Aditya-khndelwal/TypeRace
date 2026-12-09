import { Router } from 'express';
import { Keystroke } from '../models/Keystroke.model.js';
import { Race } from '../models/Race.model.js';
import { requireAuth, requireRacer } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { decompressKeystrokes } from '../services/anticheat.service.js';

const router = Router();

/**
 * GET /api/v1/races/:id/replay/:userId
 * Returns decompressed keystroke timings for ghost racing or admin flag replay.
 */
router.get(
  '/:id/replay/:userId',
  requireAuth,
  requireRacer,
  asyncHandler(async (req, res) => {
    const { id, userId } = req.params;

    const [keystrokeDoc, raceDoc] = await Promise.all([
      Keystroke.findOne({ raceId: id, userId }).lean(),
      Race.findById(id).populate('textId', 'body mode').lean(),
    ]);

    if (!keystrokeDoc) {
      throw new ApiError(404, 'REPLAY_NOT_FOUND', 'Keystroke replay not found');
    }

    const keys = decompressKeystrokes(keystrokeDoc.keys);

    res.status(200).json({
      success: true,
      data: {
        raceId: id,
        userId,
        text: raceDoc?.textId?.body || '',
        mode: raceDoc?.textId?.mode || raceDoc?.mode || null,
        keys,
        checksum: keystrokeDoc.checksum,
      },
    });
  })
);

export default router;
