import { Router } from 'express';
import { z } from 'zod';
import { Text } from '../models/Text.model.js';
import { requireAuth, requireRacer } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import {
  buildPaginationQuery,
  TEXT_DIFFICULTIES,
  TEXT_MODES,
  validateAndNormalizeTextBody,
} from '../services/text.service.js';

const router = Router();

const submitTextSchema = z.object({
  body: z.string(),
  mode: z.enum(TEXT_MODES),
  source: z.string().trim().max(100).optional(),
  difficulty: z.enum(TEXT_DIFFICULTIES).optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, sort, search } = buildPaginationQuery(req.query);
    const filter = { status: 'ACTIVE' };

    if (req.query.mode && TEXT_MODES.includes(req.query.mode)) {
      filter.mode = req.query.mode;
    }
    if (req.query.difficulty && TEXT_DIFFICULTIES.includes(req.query.difficulty)) {
      filter.difficulty = req.query.difficulty;
    }
    if (search) {
      filter.$or = [
        { body: { $regex: search, $options: 'i' } },
        { source: { $regex: search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      Text.find(filter)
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

router.post(
  '/',
  requireAuth,
  requireRacer,
  asyncHandler(async (req, res) => {
    const parsed = submitTextSchema.parse(req.body);
    const check = validateAndNormalizeTextBody(parsed.body);
    if (!check.valid) {
      throw new ApiError(400, 'VALIDATION_ERROR', check.reason);
    }

    const text = await Text.create({
      body: check.body,
      mode: parsed.mode,
      source: parsed.source || 'Community',
      length: check.body.length,
      difficulty: parsed.difficulty || 'MEDIUM',
      status: 'PENDING',
      submittedBy: req.user.userId,
    });

    res.status(201).json({
      success: true,
      data: text,
      message: 'Text submitted for admin approval',
    });
  })
);

export default router;
