import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

if (isProd && (!process.env.MONGO_URI || !process.env.JWT_SECRET || process.env.JWT_SECRET === 'change_me')) {
  throw new Error('Missing required production environment variables (MONGO_URI, JWT_SECRET)');
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/typerace',
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_change_me',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  redisUrl: process.env.REDIS_URL || '',
  maxRoomSize: Number(process.env.MAX_ROOM_SIZE) || 8,
  speedCeilingWpm: Number(process.env.SPEED_CEILING_WPM) || 220,
};
