import { ApiError } from '../utils/ApiError.js';
import { verifyToken } from '../services/auth.service.js';

export { verifyToken };

export async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Missing Bearer token');
    }
    const token = authHeader.slice(7).trim();
    req.user = await verifyToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      req.user = await verifyToken(token);
    }
  } catch {
    req.user = undefined;
  }
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (req.user.isGuest || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission for this action'));
    }
    return next();
  };
}

export function requireRacer(req, _res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
  if (req.user.isGuest || !['RACER', 'ADMIN'].includes(req.user.role)) {
    return next(new ApiError(403, 'FORBIDDEN', 'Registered racer account required'));
  }
  return next();
}
