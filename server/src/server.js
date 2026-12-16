import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import app from './app.js';
import { corsOriginCheck, env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { setShuttingDown } from './config/metrics.js';
import { startLeaderboardCron, stopLeaderboardCron } from './services/leaderboard.service.js';
import { attachRealtime } from './realtime/index.js';

export function createServer({ realtime = env.nodeEnv !== 'test' } = {}) {
  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: corsOriginCheck,
      credentials: true,
    },
  });

  if (realtime) {
    attachRealtime(io);
  }
  return { app, httpServer, io };
}

export async function startServer() {
  await connectDB();
  if (env.nodeEnv !== 'test') {
    startLeaderboardCron();
  }
  const { httpServer, io } = createServer({ realtime: true });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    setShuttingDown(true);
    stopLeaderboardCron();
    io.close();
    await new Promise((resolve) => httpServer.close(resolve));
    await disconnectDB();
    process.exit(0);
  };

  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  process.once('SIGINT', () => void shutdown('SIGINT'));

  return new Promise((resolve) => {
    httpServer.listen(env.port, () => {
      console.log(`TypeRace server listening on port ${env.port}`);
      resolve(httpServer);
    });
  });
}

const isMainModule =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isMainModule) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
