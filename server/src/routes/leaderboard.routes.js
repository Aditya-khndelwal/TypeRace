import { Router } from 'express';
import { optionalAuth } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getLeaderboard } from '../services/leaderboard.service.js';

const router = Router();

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const data = await getLeaderboard({
      period: req.query.period,
      mode: req.query.mode,
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
      viewerUserId: req.user?.isGuest ? null : req.user?.userId || null,
    });

    res.status(200).json({
      success: true,
      data,
    });
  })
);

export default router;
