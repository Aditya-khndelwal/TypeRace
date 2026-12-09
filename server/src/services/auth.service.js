import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';

const SALT_ROUNDS = 10;

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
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

  const user = await User.findById(decoded.sub).select('username role isBanned').lean();
  if (!user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'User account not found');
  }
  if (user.isBanned) {
    throw new ApiError(403, 'ACCOUNT_BANNED', 'Your account has been banned');
  }

  return {
    userId: user._id.toString(),
    name: user.username,
    role: user.role,
    isGuest: false,
  };
}

export function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    role: user.role,
    isBanned: Boolean(user.isBanned),
    settings: user.settings || { theme: 'arcade-clean', sound: false },
    stats: user.stats || { races: 0, avgWpm: 0, bestWpm: 0, avgAcc: 0 },
  };
}

export async function registerUser({ username, email, password }) {
  const existing = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { username }],
  }).lean();

  if (existing) {
    const field = existing.email === email.toLowerCase() ? 'Email' : 'Username';
    throw new ApiError(409, 'CONFLICT', `${field} is already taken`);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({
    username,
    email: email.toLowerCase(),
    passwordHash,
    role: 'RACER',
  });

  const token = signAccessToken(user);
  return { token, user: sanitizeUser(user) };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (user.isBanned) {
    throw new ApiError(403, 'ACCOUNT_BANNED', 'Your account has been banned');
  }

  const token = signAccessToken(user);
  return { token, user: sanitizeUser(user) };
}
