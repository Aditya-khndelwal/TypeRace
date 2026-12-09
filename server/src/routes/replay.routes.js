import { Router } from 'express';
import { getSupabase, isValidUuid } from '../config/db.js';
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

    if (!isValidUuid(id) || !isValidUuid(userId)) {
      throw new ApiError(404, 'REPLAY_NOT_FOUND', 'Keystroke replay not found');
    }

    const supabase = getSupabase();
    const [{ data: keystrokeRow }, { data: raceRow }] = await Promise.all([
      supabase
        .from('keystrokes')
        .select('keys, checksum')
        .eq('race_id', id)
        .eq('user_id', userId)
        .maybeSingle(),
      supabase.from('races').select('mode, text_id').eq('id', id).maybeSingle(),
    ]);

    if (!keystrokeRow) {
      throw new ApiError(404, 'REPLAY_NOT_FOUND', 'Keystroke replay not found');
    }

    let textRow = null;
    if (raceRow?.text_id) {
      const { data } = await supabase
        .from('texts')
        .select('body, mode')
        .eq('id', raceRow.text_id)
        .maybeSingle();
      textRow = data;
    }

    const keys = decompressKeystrokes(keystrokeRow.keys);

    res.status(200).json({
      success: true,
      data: {
        raceId: id,
        userId,
        text: textRow?.body || '',
        mode: textRow?.mode || raceRow?.mode || null,
        keys,
        checksum: keystrokeRow.checksum,
      },
    });
  })
);

export default router;
