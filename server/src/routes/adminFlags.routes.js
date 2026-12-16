import { Router } from 'express';
import { z } from 'zod';
import { getSupabase, isValidUuid } from '../config/db.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { appCache } from '../services/cache.service.js';
import { mapFlag, parseSortParam } from '../utils/dbHelpers.js';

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
    const { column, ascending } = parseSortParam(sort, { createdAt: 'created_at' }, 'created_at');

    const supabase = getSupabase();
    let query = supabase.from('flags').select('*', { count: 'exact' });
    if (status) {
      query = query.eq('status', status);
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const { data: rows, count } = await query.order(column, { ascending }).range(from, to);

    const userIds = [...new Set((rows || []).map((r) => r.user_id).filter(Boolean))];
    const raceIds = [...new Set((rows || []).map((r) => r.race_id).filter(Boolean))];

    const [usersRes, racesRes] = await Promise.all([
      userIds.length
        ? supabase.from('users').select('id, username, email, is_banned, role').in('id', userIds)
        : { data: [] },
      raceIds.length
        ? supabase.from('races').select('id, mode, start_at, text_id').in('id', raceIds)
        : { data: [] },
    ]);

    const userMap = new Map(
      (usersRes.data || []).map((u) => [
        u.id,
        { _id: u.id, id: u.id, username: u.username, email: u.email, isBanned: u.is_banned, role: u.role },
      ])
    );
    const raceMap = new Map(
      (racesRes.data || []).map((r) => [
        r.id,
        { _id: r.id, id: r.id, mode: r.mode, startAt: r.start_at, textId: r.text_id },
      ])
    );

    const items = (rows || []).map((row) => {
      const mapped = mapFlag(row);
      if (userMap.has(row.user_id)) mapped.userId = userMap.get(row.user_id);
      if (raceMap.has(row.race_id)) mapped.raceId = raceMap.get(row.race_id);
      return mapped;
    });

    const total = count ?? items.length;
    appCache.invalidatePrefix('lb:');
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

    if (!isValidUuid(id)) {
      throw new ApiError(404, 'FLAG_NOT_FOUND', 'Flag not found');
    }

    const supabase = getSupabase();
    const { data: flag } = await supabase.from('flags').select('*').eq('id', id).maybeSingle();
    if (!flag) {
      throw new ApiError(404, 'FLAG_NOT_FOUND', 'Flag not found');
    }

    const nextStatus = action === 'CONFIRM' ? 'CONFIRMED' : 'DISMISSED';
    const { data: updatedFlag } = await supabase
      .from('flags')
      .update({ status: nextStatus, reviewed_by: req.user.userId })
      .eq('id', id)
      .select('*')
      .single();

    if (action === 'DISMISS') {
      const { data: raceRow } = await supabase
        .from('races')
        .select('id, participants')
        .eq('id', flag.race_id)
        .maybeSingle();

      if (raceRow) {
        const updatedParticipants = (raceRow.participants || []).map((p) =>
          String(p.userId) === String(flag.user_id) ? { ...p, flagged: false } : p
        );
        await supabase
          .from('races')
          .update({ participants: updatedParticipants })
          .eq('id', raceRow.id);
      }
    } else if (action === 'CONFIRM' && banUser) {
      await supabase.from('users').update({ is_banned: true }).eq('id', flag.user_id);
    }

    appCache.invalidatePrefix('lb:');
    res.status(200).json({
      success: true,
      data: mapFlag(updatedFlag),
    });
  })
);

export default router;
