import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import mongoSanitize from 'express-mongo-sanitize';
import { env } from './config/env.js';
import { authRateLimiter } from './middlewares/rateLimit.middleware.js';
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
      origin: env.clientUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(mongoSanitize());

  app.get('/api/v1/health', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/v1/auth', authRateLimiter, authRoutes);
  app.use('/api/v1/practice', practiceRoutes);
  app.use('/api/v1/texts', textsRoutes);
  app.use('/api/v1/admin/flags', adminFlagsRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/users', usersRoutes);
  app.use('/api/v1/races', replayRoutes);
  app.use('/api/v1/races', racesRoutes);
  app.use('/api/v1/leaderboard', leaderboardRoutes);
  app.use('/api/v1/rooms', roomsRoutes);

  if (typeof testRoutes === 'function') {
    testRoutes(app);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
