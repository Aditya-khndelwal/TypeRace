import { Router } from 'express';
import { requireAuth, requireRacer } from '../middlewares/auth.middleware.js';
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
