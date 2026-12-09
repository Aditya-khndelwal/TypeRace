import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getSupabase } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { mapUser } from '../utils/dbHelpers.js';

const SALT_ROUNDS = 10;

export function signAccessToken(user) {
  const id = (user._id || user.id).toString();
  return jwt.sign(
    {
      sub: id,
      name: user.username,
      role: user.role,
      isGuest: false,
    },
    env.jwtSecret,
    { expiresIn: '7d' }
  );
}

export function signGuestToken(nickname) {
  const guestId = `guest_${crypto.randomUUID()}`;
  const token = jwt.sign(
    {
      sub: guestId,
      name: nickname,
      role: 'GUEST',
      isGuest: true,
    },
    env.jwtSecret,
    { expiresIn: '2h' }
  );
  return {
    token,
    user: {
      id: guestId,
      name: nickname,
      role: 'GUEST',
      isGuest: true,
    },
  };
}

export async function verifyToken(token) {
  if (!token || typeof token !== 'string') {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication token is required');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired token');
  }

  if (decoded.isGuest) {
    return {
      userId: decoded.sub,
      name: decoded.name || 'Guest',
      role: 'GUEST',
      isGuest: true,
    };
  }

  const supabase = getSupabase();
  const { data: row, error } = await supabase
    .from('users')
    .select('id, username, role, is_banned')
    .eq('id', decoded.sub)
    .maybeSingle();

  if (error || !row) {
    throw new ApiError(401, 'UNAUTHORIZED', 'User account not found');
  }
  if (row.is_banned) {
    throw new ApiError(403, 'ACCOUNT_BANNED', 'Your account has been banned');
  }

  return {
    userId: row.id.toString(),
    name: row.username,
    role: row.role,
    isGuest: false,
  };
}

export function sanitizeUser(user) {
  const id = (user._id || user.id).toString();
  return {
    id,
    username: user.username,
    email: user.email,
    role: user.role,
    isBanned: Boolean(user.isBanned ?? user.is_banned),
    settings: user.settings || { theme: 'arcade-clean', sound: false },
    stats: user.stats || { races: 0, avgWpm: 0, bestWpm: 0, avgAcc: 0 },
  };
}

export async function registerUser({ username, email, password }) {
  const supabase = getSupabase();
  const normalizedEmail = email.toLowerCase();

  const { data: existing } = await supabase
    .from('users')
    .select('id, username, email')
    .or(`email.eq.${normalizedEmail},username.eq.${username}`)
    .maybeSingle();

  if (existing) {
    const field = existing.email === normalizedEmail ? 'Email' : 'Username';
    throw new ApiError(409, 'CONFLICT', `${field} is already taken`);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const { data: created, error } = await supabase
    .from('users')
    .insert({
      username,
      email: normalizedEmail,
      password_hash: passwordHash,
      role: 'RACER',
    })
    .select('*')
    .single();

  if (error || !created) {
    throw new ApiError(500, 'DB_ERROR', error?.message || 'Failed to create user');
  }

  const user = mapUser(created);
  const token = signAccessToken(user);
  return { token, user: sanitizeUser(user) };
}

export async function loginUser({ email, password }) {
  const supabase = getSupabase();
  const { data: row } = await supabase
    .from('users')
    .select('*')
    .eq('email', email.toLowerCase())
    .maybeSingle();

  if (!row) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const user = mapUser(row);
  if (user.isBanned) {
    throw new ApiError(403, 'ACCOUNT_BANNED', 'Your account has been banned');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const token = signAccessToken(user);
  return { token, user: sanitizeUser(user) };
}
