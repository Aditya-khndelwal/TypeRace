import { Router } from 'express';
import { z } from 'zod';
import { getSupabase, isValidUuid } from '../config/db.js';
import { requireAuth, requireRacer } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { computeResult } from '../services/scoring.service.js';
import { isAllowedKeyName } from '../services/batch.service.js';

const router = Router();

const practiceResultSchema = z.object({
  textId: z.string().trim().min(1, 'textId is required'),
  keys: z
    .array(
      z.object({
        k: z.string().refine(isAllowedKeyName, 'Invalid key name'),
        t: z.number().finite().min(0),
      })
    )
    .min(1, 'At least one keystroke is required')
    .max(5000, 'Too many keystrokes'),
});

/**
 * POST /api/v1/practice/result
 * Computes solo practice WPM/accuracy on the server from keystrokes.
 */
router.post(
  '/result',
  requireAuth,
  requireRacer,
  asyncHandler(async (req, res) => {
    const { textId, keys } = practiceResultSchema.parse(req.body);

    if (!isValidUuid(textId)) {
      throw new ApiError(404, 'TEXT_NOT_FOUND', 'Practice text not found');
    }

    const supabase = getSupabase();
    const { data: textRow } = await supabase
      .from('texts')
      .select('id, body, status')
      .eq('id', textId)
      .maybeSingle();

    if (!textRow || textRow.status === 'DISABLED') {
      throw new ApiError(404, 'TEXT_NOT_FOUND', 'Practice text not found');
    }

    const result = computeResult(textRow.body, keys);

    res.status(200).json({
      success: true,
      data: {
        textId: String(textRow.id),
        ...result,
        verified: true,
      },
    });
  })
);

export default router;
