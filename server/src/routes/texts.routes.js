import { Router } from 'express';
import { z } from 'zod';
import { getSupabase } from '../config/db.js';
import { requireAuth, requireRacer } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { mapText, parseSortParam } from '../utils/dbHelpers.js';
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

const TEXT_SORT_COLS = {
  createdAt: 'created_at',
  length: 'length',
  timesRaced: 'times_raced',
};

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, sort, search } = buildPaginationQuery(req.query);
    const { column, ascending } = parseSortParam(sort, TEXT_SORT_COLS, 'created_at');

    const supabase = getSupabase();
    let query = supabase.from('texts').select('*', { count: 'exact' }).eq('status', 'ACTIVE');

    if (req.query.mode && TEXT_MODES.includes(req.query.mode)) {
      query = query.eq('mode', req.query.mode);
    }
    if (req.query.difficulty && TEXT_DIFFICULTIES.includes(req.query.difficulty)) {
      query = query.eq('difficulty', req.query.difficulty);
    }
    if (search) {
      query = query.or(`body.ilike.%${search}%,source.ilike.%${search}%`);
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const { data: rows, count } = await query.order(column, { ascending }).range(from, to);

    const total = count ?? (rows || []).length;

    res.status(200).json({
      success: true,
      data: {
        items: (rows || []).map(mapText),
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

    const supabase = getSupabase();
    const { data: created, error } = await supabase
      .from('texts')
      .insert({
        body: check.body,
        mode: parsed.mode,
        source: parsed.source || 'Community',
        length: check.body.length,
        difficulty: parsed.difficulty || 'MEDIUM',
        status: 'PENDING',
        submitted_by: req.user.userId,
      })
      .select('*')
      .single();

    if (error || !created) {
      throw new ApiError(500, 'DB_ERROR', error?.message || 'Failed to submit text');
    }

    res.status(201).json({
      success: true,
      data: mapText(created),
      message: 'Text submitted for admin approval',
    });
  })
);

export default router;
