import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import {
  loginUser,
  registerUser,
  signGuestToken,
} from '../services/auth.service.js';
import { getSupabase } from '../config/db.js';
import { mapUser } from '../utils/dbHelpers.js';

const router = Router();

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(24, 'Username must be at most 24 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores'),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const guestSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(2, 'Nickname must be at least 2 characters')
    .max(20, 'Nickname must be at most 20 characters'),
});

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const payload = registerSchema.parse(req.body);
    const data = await registerUser(payload);
    res.status(201).json({ success: true, data });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const payload = loginSchema.parse(req.body);
    const data = await loginUser(payload);
    res.status(200).json({ success: true, data });
  })
);

router.post(
  '/guest',
  asyncHandler(async (req, res) => {
    const rawNickname =
      req.body?.nickname ??
      req.body?.guestName ??
      `Guest_${Math.floor(1000 + Math.random() * 9000)}`;
    const { nickname } = guestSchema.parse({ nickname: rawNickname });
    const data = signGuestToken(nickname);
    res.status(201).json({ success: true, data });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user.isGuest) {
      return res.status(200).json({
        success: true,
        data: {
          user: {
            id: req.user.userId,
            name: req.user.name,
            role: 'GUEST',
            isGuest: true,
          },
        },
      });
    }
    const supabase = getSupabase();
    const { data: row } = await supabase
      .from('users')
      .select('id, username, email, role, is_banned, settings, stats')
      .eq('id', req.user.userId)
      .maybeSingle();
    const user = mapUser(row);
    return res.status(200).json({
      success: true,
      data: {
        user: {
          id: user.id.toString(),
          username: user.username,
          email: user.email,
          role: user.role,
          isBanned: user.isBanned,
          settings: user.settings,
          stats: user.stats,
          isGuest: false,
        },
      },
    });
  })
);

export default router;
