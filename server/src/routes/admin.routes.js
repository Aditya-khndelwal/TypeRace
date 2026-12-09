import { Router } from 'express';
import { z } from 'zod';
import { Text } from '../models/Text.model.js';
import { User } from '../models/User.model.js';
import { Race } from '../models/Race.model.js';
import { Flag } from '../models/Flag.model.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { getRealtimeMetrics } from '../config/metrics.js';
import {
  buildPaginationQuery,
  TEXT_DIFFICULTIES,
  TEXT_MODES,
  TEXT_STATUSES,
} from '../services/text.service.js';

const router = Router();

const patchTextSchema = z.object({
  status: z.enum(TEXT_STATUSES).optional(),
  difficulty: z.enum(TEXT_DIFFICULTIES).optional(),
  mode: z.enum(TEXT_MODES).optional(),
  source: z.string().trim().max(100).optional(),
});

const patchUserSchema = z.object({
  isBanned: z.boolean(),
});

router.use(requireAuth, requireRole('ADMIN'));

router.get(
  '/texts',
  asyncHandler(async (req, res) => {
    const { page, limit, sort, search } = buildPaginationQuery(req.query);
    const filter = {};

    if (req.query.status && TEXT_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.mode && TEXT_MODES.includes(req.query.mode)) {
      filter.mode = req.query.mode;
    }
    if (search) {
      filter.$or = [
        { body: { $regex: search, $options: 'i' } },
        { source: { $regex: search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      Text.find(filter)
        .populate('submittedBy', 'username email')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Text.countDocuments(filter),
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

router.patch(
  '/texts/:id',
  asyncHandler(async (req, res) => {
    const updates = patchTextSchema.parse(req.body);
    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'No valid update fields provided');
    }

    const updated = await Text.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      throw new ApiError(404, 'TEXT_NOT_FOUND', 'Text not found');
    }

    res.status(200).json({
      success: true,
      data: updated,
    });
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const { page, limit, sort, search } = buildPaginationQuery(req.query);
    const filter = {};

    if (req.query.role === 'RACER' || req.query.role === 'ADMIN') {
      filter.role = req.query.role;
    }
    if (req.query.isBanned === 'true' || req.query.isBanned === 'false') {
      filter.isBanned = req.query.isBanned === 'true';
    }
    if (search) {
      filter.$or = [
        { username: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      User.find(filter)
        .select('-passwordHash')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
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

router.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const { isBanned } = patchUserSchema.parse(req.body);

    if (req.params.id === req.user.userId && isBanned) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Admins cannot ban their own account');
    }

    const updated = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { isBanned } },
      { new: true }
    )
      .select('-passwordHash')
      .lean();

    if (!updated) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
    }

    res.status(200).json({
      success: true,
      data: updated,
    });
  })
);

router.get(
  '/metrics',
  asyncHandler(async (_req, res) => {
    const realtime = getRealtimeMetrics();
    const [users, texts, races, openFlags] = await Promise.all([
      User.countDocuments().catch(() => 0),
      Text.countDocuments({ status: 'ACTIVE' }).catch(() => 0),
      Race.countDocuments().catch(() => 0),
      Flag.countDocuments({ status: 'OPEN' }).catch(() => 0),
    ]);

    res.status(200).json({
      success: true,
      data: {
        ...realtime,
        totals: {
          users,
          texts,
          races,
          openFlags,
        },
      },
    });
  })
);

export default router;
