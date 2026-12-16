import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

if (
  isProd &&
  (!process.env.SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY ||
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET === 'change_me')
) {
  throw new Error(
    'Missing required production environment variables (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET)'
  );
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceKey:
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '',
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_change_me',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  redisUrl: process.env.REDIS_URL || '',
  maxRoomSize: Number(process.env.MAX_ROOM_SIZE) || 8,
  speedCeilingWpm: Number(process.env.SPEED_CEILING_WPM) || 220,
};

const configuredOrigins = env.clientUrl
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export function corsOriginCheck(origin, callback) {
  if (!origin) {
    return callback(null, true);
  }
  if (configuredOrigins.includes(origin)) {
    return callback(null, true);
  }
  if (env.nodeEnv !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
    return callback(null, true);
  }
  return callback(new Error(`Origin ${origin} not allowed by CORS`));
}
