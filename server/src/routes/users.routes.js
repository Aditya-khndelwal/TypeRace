import { Router } from 'express';
import { getSupabase, isValidUuid } from '../config/db.js';
import { requireAuth, requireRacer } from '../middlewares/auth.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getUserStatsProfile, getUserWeakKeys } from '../services/stats.service.js';

const router = Router();

router.get(
  '/me/weak-keys',
  requireAuth,
  requireRacer,
  asyncHandler(async (req, res) => {
    const keys = await getUserWeakKeys(req.user.userId);
    res.status(200).json({
      success: true,
      data: { keys },
    });
  })
);

router.get(
  '/me/personal-bests/:textId',
  requireAuth,
  requireRacer,
  asyncHandler(async (req, res) => {
    const { textId } = req.params;
    if (!isValidUuid(textId)) {
      throw new ApiError(404, 'PB_NOT_FOUND', 'Personal best not found for this text');
    }

    const supabase = getSupabase();
    const { data: row } = await supabase
      .from('personalbests')
      .select('race_id, user_id, net_wpm')
      .eq('user_id', req.user.userId)
      .eq('text_id', textId)
      .maybeSingle();

    if (!row) {
      throw new ApiError(404, 'PB_NOT_FOUND', 'Personal best not found for this text');
    }

    res.status(200).json({
      success: true,
      data: {
        raceId: String(row.race_id),
        userId: String(row.user_id),
        wpm: Number(row.net_wpm) || 0,
      },
    });
  })
);

router.get(
  '/:username/stats',
  asyncHandler(async (req, res) => {
    const profile = await getUserStatsProfile(req.params.username, {
      limit: req.query.limit,
    });
    res.status(200).json({
      success: true,
      data: profile,
    });
  })
);

export default router;
