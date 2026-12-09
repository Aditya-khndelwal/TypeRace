import { Router } from 'express';
import { z } from 'zod';
import { getSupabase, isValidUuid } from '../config/db.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { getRealtimeMetrics } from '../config/metrics.js';
import { mapText, mapUser, parseSortParam } from '../utils/dbHelpers.js';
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
    const { column, ascending } = parseSortParam(sort, { createdAt: 'created_at' }, 'created_at');

    const supabase = getSupabase();
    let query = supabase.from('texts').select('*', { count: 'exact' });

    if (req.query.status && TEXT_STATUSES.includes(req.query.status)) {
      query = query.eq('status', req.query.status);
    }
    if (req.query.mode && TEXT_MODES.includes(req.query.mode)) {
      query = query.eq('mode', req.query.mode);
    }
    if (search) {
      query = query.or(`body.ilike.%${search}%,source.ilike.%${search}%`);
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const { data: rows, count } = await query.order(column, { ascending }).range(from, to);

    const submitterIds = [...new Set((rows || []).map((r) => r.submitted_by).filter(Boolean))];
    const userMap = new Map();
    if (submitterIds.length > 0) {
      const { data: users } = await supabase
        .from('users')
        .select('id, username, email')
        .in('id', submitterIds);
      for (const u of users || []) {
        userMap.set(u.id, { _id: u.id, id: u.id, username: u.username, email: u.email });
      }
    }

    const items = (rows || []).map((r) => {
      const mapped = mapText(r);
      if (r.submitted_by && userMap.has(r.submitted_by)) {
        mapped.submittedBy = userMap.get(r.submitted_by);
      }
      return mapped;
    });

    const total = count ?? items.length;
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
    if (!isValidUuid(req.params.id)) {
      throw new ApiError(404, 'TEXT_NOT_FOUND', 'Text not found');
    }

    const supabase = getSupabase();
    const { data: updated, error } = await supabase
      .from('texts')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();

    if (error || !updated) {
      throw new ApiError(404, 'TEXT_NOT_FOUND', 'Text not found');
    }

    res.status(200).json({
      success: true,
      data: mapText(updated),
    });
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const { page, limit, sort, search } = buildPaginationQuery(req.query);
    const { column, ascending } = parseSortParam(sort, { createdAt: 'created_at' }, 'created_at');

    const supabase = getSupabase();
    let query = supabase
      .from('users')
      .select('id, username, email, role, is_banned, settings, stats, created_at, updated_at', {
        count: 'exact',
      });

    if (req.query.role === 'RACER' || req.query.role === 'ADMIN') {
      query = query.eq('role', req.query.role);
    }
    if (req.query.isBanned === 'true' || req.query.isBanned === 'false') {
      query = query.eq('is_banned', req.query.isBanned === 'true');
    }
    if (search) {
      query = query.or(`username.ilike.%${search}%,email.ilike.%${search}%`);
    }

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const { data: rows, count } = await query.order(column, { ascending }).range(from, to);

    const items = (rows || []).map((r) => {
      const m = mapUser(r);
      delete m.passwordHash;
      return m;
    });
    const total = count ?? items.length;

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
    if (!isValidUuid(req.params.id)) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const supabase = getSupabase();
    const { data: updated, error } = await supabase
      .from('users')
      .update({ is_banned: isBanned })
      .eq('id', req.params.id)
      .select('id, username, email, role, is_banned, settings, stats, created_at, updated_at')
      .maybeSingle();

    if (error || !updated) {
      throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const mapped = mapUser(updated);
    delete mapped.passwordHash;

    res.status(200).json({
      success: true,
      data: mapped,
    });
  })
);

router.get(
  '/metrics',
  asyncHandler(async (_req, res) => {
    const realtime = getRealtimeMetrics();
    const supabase = getSupabase();
    const [usersRes, textsRes, racesRes, flagsRes] = await Promise.all([
      supabase.from('users').select('id', { head: true, count: 'exact' }),
      supabase.from('texts').select('id', { head: true, count: 'exact' }).eq('status', 'ACTIVE'),
      supabase.from('races').select('id', { head: true, count: 'exact' }),
      supabase.from('flags').select('id', { head: true, count: 'exact' }).eq('status', 'OPEN'),
    ]);

    res.status(200).json({
      success: true,
      data: {
        ...realtime,
        totals: {
          users: usersRes.count ?? 0,
          texts: textsRes.count ?? 0,
          races: racesRes.count ?? 0,
          openFlags: flagsRes.count ?? 0,
        },
      },
    });
  })
);

export default router;
