import { Router } from 'express';
import { z } from 'zod';
import { Flag } from '../models/Flag.model.js';
import { Race } from '../models/Race.model.js';
import { User } from '../models/User.model.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

const router = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().trim().default('-createdAt'),
  status: z.enum(['OPEN', 'CONFIRMED', 'DISMISSED']).optional(),
});

const patchFlagSchema = z.object({
  action: z.enum(['CONFIRM', 'DISMISS']),
  banUser: z.boolean().optional().default(false),
});

router.use(requireAuth, requireRole('ADMIN'));

/**
 * GET /api/v1/admin/flags
 * Paginated list of anti-cheat flags for admin review.
 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, sort, status } = listQuerySchema.parse(req.query);
    const filter = status ? { status } : {};
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Flag.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('userId', 'username email isBanned role')
        .populate('raceId', 'mode startAt textId')
        .lean(),
      Flag.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        items,
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  })
);

/**
 * PATCH /api/v1/admin/flags/:id
 * Confirm (with optional ban) or dismiss a flag. Dismissing clears participant.flagged.
 */
router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { action, banUser } = patchFlagSchema.parse(req.body);

    const flag = await Flag.findById(id);
    if (!flag) {
      throw new ApiError(404, 'FLAG_NOT_FOUND', 'Flag not found');
    }

    flag.status = action === 'CONFIRM' ? 'CONFIRMED' : 'DISMISSED';
    flag.reviewedBy = req.user.userId;
    await flag.save();

    if (action === 'DISMISS') {
      await Race.updateOne(
        { _id: flag.raceId, 'participants.userId': flag.userId },
        { $set: { 'participants.$.flagged': false } }
      );
    } else if (action === 'CONFIRM' && banUser) {
      await User.updateOne({ _id: flag.userId }, { $set: { isBanned: true } });
    }

    res.status(200).json({
      success: true,
      data: flag,
    });
  })
);

export default router;
