import { Router } from 'express';
import { z } from 'zod';
import { Text } from '../models/Text.model.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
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

export default router;
