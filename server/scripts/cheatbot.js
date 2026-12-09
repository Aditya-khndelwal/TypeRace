/**
 * Demo cheat-bot script (Stage 8.5).
 * Connects to the TypeRace server, joins a room, and types at ~400 WPM
 * with constant 30 ms inter-key intervals to trigger SPEED_CEILING + LOW_VARIANCE.
 *
 * Usage:
 *   node server/scripts/cheatbot.js
 *   SERVER_URL=http://localhost:5000 BOT_ROOM_CODE=ABC123 node server/scripts/cheatbot.js
 */

import { io } from 'socket.io-client';

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:5000';
const BOT_EMAIL = process.env.BOT_EMAIL || 'racer@demo.com';
const BOT_PASSWORD = process.env.BOT_PASSWORD || 'Racer@123';
const BOT_ROOM_CODE = process.env.BOT_ROOM_CODE || '';
const BOT_MODE = process.env.BOT_MODE || 'QUOTE';
const KEY_INTERVAL_MS = 30; // ~400 WPM (2000 chars/min = 30 ms per key)
const BATCH_INTERVAL_MS = 200;

async function getAuthToken() {
  if (process.env.BOT_TOKEN) {
    return process.env.BOT_TOKEN;
  }

  const loginRes = await fetch(`${SERVER_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: BOT_EMAIL, password: BOT_PASSWORD }),
  });

  if (loginRes.ok) {
    const json = await loginRes.json();
    const token = json?.data?.accessToken || json?.data?.token;
    if (token) {
      return token;
    }
  }

  // Fallback to guest token if demo user is not seeded
  const guestRes = await fetch(`${SERVER_URL}/api/v1/auth/guest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nickname: 'ArjunBot400' }),
  });

  if (!guestRes.ok) {
    throw new Error(`Failed to authenticate cheatbot (${guestRes.status})`);
  }

  const guestJson = await guestRes.json();
  return guestJson?.data?.accessToken || guestJson?.data?.token;
}

function measureClockOffset(socket) {
  return new Promise((resolve) => {
    const offsets = [];
    let count = 0;

    const onPong = ({ t0, serverNow }) => {
      const t1 = Date.now();
      const rtt = t1 - t0;
      offsets.push(serverNow - (t0 + rtt / 2));
      count += 1;

      if (count >= 5) {
        socket.off('time:pong', onPong);
        const sorted = [...offsets].sort((a, b) => a - b);
        resolve(sorted[Math.floor(sorted.length / 2)]);
      } else {
        socket.emit('time:ping', { t0: Date.now() });
      }
    };

    socket.on('time:pong', onPong);
    socket.emit('time:ping', { t0: Date.now() });
  });
}

async function main() {
  const token = await getAuthToken();
  const socket = io(SERVER_URL, {
    auth: { token },
    transports: ['websocket'],
  });

  socket.on('connect_error', (err) => {
    console.error('[cheatbot] connect_error:', err.message);
    process.exit(1);
  });

  socket.on('connect', async () => {
    console.log(`[cheatbot] connected as ${socket.id}`);
    const offset = await measureClockOffset(socket);
    console.log(`[cheatbot] clock offset = ${Math.round(offset)} ms`);

    if (BOT_ROOM_CODE) {
      console.log(`[cheatbot] joining private room ${BOT_ROOM_CODE}`);
      socket.emit('room:join', { code: BOT_ROOM_CODE });
    } else {
      console.log(`[cheatbot] quick-matching in mode ${BOT_MODE}`);
      socket.emit('room:quick', { mode: BOT_MODE });
    }

    socket.on('race:start', ({ raceId, text, startAt }) => {
      console.log(`[cheatbot] race:start ${raceId} (${text.length} chars)`);
      const clientStart = startAt - offset;
      const delay = Math.max(0, clientStart - Date.now());

      setTimeout(() => {
        const chars = [...text];
        let cursor = 0;
        let seq = 0;

        const timer = setInterval(() => {
          const keys = [];
          const keysPerBatch = Math.floor(BATCH_INTERVAL_MS / KEY_INTERVAL_MS);

          for (let i = 0; i < keysPerBatch && cursor < chars.length; i += 1) {
            const t = (cursor + 1) * KEY_INTERVAL_MS;
            keys.push({ k: chars[cursor], t });
            cursor += 1;
          }

          if (keys.length > 0) {
            socket.emit('race:keys', { raceId, seq, keys });
            seq += 1;
          }

          if (cursor >= chars.length) {
            clearInterval(timer);
            console.log('[cheatbot] finished sending all 400 WPM keystrokes');
          }
        }, BATCH_INTERVAL_MS);
      }, delay);
    });

    socket.on('race:result', (result) => {
      console.log('[cheatbot] race:result:', JSON.stringify(result));
      socket.disconnect();
      process.exit(0);
    });
  });
}

main().catch((err) => {
  console.error('[cheatbot] fatal:', err);
  process.exit(1);
});
