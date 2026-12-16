import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

function makeRateLimitHandler(message) {
  return (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message,
      },
    });
  };
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === 'production' ? 60 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeRateLimitHandler('Too many authentication requests, please try again later'),
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.nodeEnv === 'production' ? 300 : 5000,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeRateLimitHandler('Too many API requests, please slow down'),
});

export const writeRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.nodeEnv === 'production' ? 20 : 500,
  standardHeaders: true,
  legacyHeaders: false,
  handler: makeRateLimitHandler('Too many write requests, please try again shortly'),
});
