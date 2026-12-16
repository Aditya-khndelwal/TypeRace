import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { corsOriginCheck } from './config/env.js';
import { getSupabase, isDbConnected } from './config/db.js';
import { isShuttingDown } from './config/metrics.js';
import { apiRateLimiter, authRateLimiter, writeRateLimiter } from './middlewares/rateLimit.middleware.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import authRoutes from './routes/auth.routes.js';
import practiceRoutes from './routes/practice.routes.js';
import textsRoutes from './routes/texts.routes.js';
import adminRoutes from './routes/admin.routes.js';
import adminFlagsRoutes from './routes/adminFlags.routes.js';
import usersRoutes from './routes/users.routes.js';
import racesRoutes from './routes/races.routes.js';
import replayRoutes from './routes/replay.routes.js';
import leaderboardRoutes from './routes/leaderboard.routes.js';
import roomsRoutes from './routes/rooms.routes.js';

export function createApp({ testRoutes } = {}) {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: corsOriginCheck,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/v1', apiRateLimiter);

  app.get('/api/v1/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        uptimeSec: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.get('/api/v1/ready', async (_req, res) => {
    if (isShuttingDown()) {
      return res.status(503).json({
        success: false,
        error: { code: 'SHUTTING_DOWN', message: 'Server is draining connections' },
      });
    }
    try {
      const client = getSupabase();
      if (!client.__isMemory && isDbConnected()) {
        const { error } = await client.from('users').select('id', { head: true, count: 'exact' });
        if (error) {
          return res.status(503).json({
            success: false,
            error: { code: 'DB_NOT_READY', message: error.message || 'Database check failed' },
          });
        }
      }
      return res.status(200).json({
        success: true,
        data: { status: 'ready', db: client.__isMemory ? 'memory' : 'supabase' },
      });
    } catch (err) {
      return res.status(503).json({
        success: false,
        error: { code: 'NOT_READY', message: err?.message || 'Service unavailable' },
      });
    }
  });

  app.use('/api/v1/auth', authRateLimiter, authRoutes);
  app.use('/api/v1/practice', practiceRoutes);
  app.use('/api/v1/texts', (req, res, next) => (req.method === 'POST' ? writeRateLimiter(req, res, next) : next()), textsRoutes);
  app.use('/api/v1/admin/flags', adminFlagsRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/users', usersRoutes);
  app.use('/api/v1/races', replayRoutes);
  app.use('/api/v1/races', racesRoutes);
  app.use('/api/v1/leaderboard', leaderboardRoutes);
  app.use('/api/v1/rooms', (req, res, next) => (req.method === 'POST' ? writeRateLimiter(req, res, next) : next()), roomsRoutes);

  if (typeof testRoutes === 'function') {
    testRoutes(app);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
