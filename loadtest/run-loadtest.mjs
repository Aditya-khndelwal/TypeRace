/**
 * 50-racer / 7-room Socket.io load test (Stage 8.6)
 * Verifies p95 latency < 150 ms and error rate < 1% against the running server.
 */
import { createRequire } from 'node:module';

const require = createRequire(new URL('../server/package.json', import.meta.url));
const { io } = require('socket.io-client');

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:5000';
const RACER_COUNT = Number(process.env.RACER_COUNT) || 50;
const BATCH_COUNT = Number(process.env.BATCH_COUNT) || 10;

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Math.round(sorted[idx] * 100) / 100;
}

async function getGuestToken(index) {
  const res = await fetch(`${SERVER_URL}/api/v1/auth/guest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nickname: `LoadRacer_${index}` }),
  });
  if (!res.ok) throw new Error(`Guest auth failed (${res.status})`);
  const json = await res.json();
  return json.data.token;
}

async function runRacer(index, latencies, roomsSeen) {
  const token = await getGuestToken(index);

  return new Promise((resolve, reject) => {
    const socket = io(SERVER_URL, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
    });

    let done = false;
    const finish = (err = null) => {
      if (done) return;
      done = true;
      socket.disconnect();
      if (err) reject(err);
      else resolve();
    };

    const timeout = setTimeout(() => finish(new Error(`Racer ${index} timed out`)), 30000);

    socket.on('connect_error', (err) => {
      clearTimeout(timeout);
      finish(err);
    });

    socket.on('connect', () => {
      const t0 = performance.now();
      socket.emit('time:ping', { t0: Date.now() });
      socket.once('time:pong', () => {
        latencies.push(performance.now() - t0);
      });

      socket.emit('room:quick', { mode: 'QUOTE' }, (ack) => {
        if (ack?.data?.code) {
          roomsSeen.add(ack.data.code);
        }
      });
    });

    socket.on('race:start', ({ raceId }) => {
      let seq = 0;
      const sendNext = () => {
        if (seq >= BATCH_COUNT) {
          clearTimeout(timeout);
          finish();
          return;
        }
        const t0 = performance.now();
        socket.emit(
          'race:keys',
          {
            raceId,
            seq,
            keys: [
              { k: 'T', t: 250 + seq * 800 },
              { k: 'h', t: 430 + seq * 800 },
              { k: 'e', t: 610 + seq * 800 },
              { k: ' ', t: 790 + seq * 800 },
            ],
          },
          () => {
            latencies.push(performance.now() - t0);
          }
        );
        seq += 1;
        setTimeout(sendNext, 200);
      };
      setTimeout(sendNext, 100);
    });
  });
}

async function main() {
  const latencies = [];
  const roomsSeen = new Set();
  const startedAt = Date.now();

  const results = await Promise.allSettled(
    Array.from({ length: RACER_COUNT }, (_, i) => runRacer(i + 1, latencies, roomsSeen))
  );

  const failed = results.filter((r) => r.status === 'rejected');
  const sorted = [...latencies].sort((a, b) => a - b);
  const p50 = percentile(sorted, 50);
  const p95 = percentile(sorted, 95);
  const p99 = percentile(sorted, 99);
  const errorRate = Math.round((failed.length / RACER_COUNT) * 1000) / 10;

  console.log('\n=== TypeRace 50-Racer Load Test Report ===');
  console.log(`Racers:      ${RACER_COUNT}`);
  console.log(`Rooms used:  ${roomsSeen.size} (${Array.from(roomsSeen).join(', ')})`);
  console.log(`Samples:     ${sorted.length}`);
  console.log(`p50 latency: ${p50} ms`);
  console.log(`p95 latency: ${p95} ms (SLO < 150 ms)`);
  console.log(`p99 latency: ${p99} ms`);
  console.log(`Errors:      ${failed.length}/${RACER_COUNT} (${errorRate}%, SLO < 1%)`);
  console.log(`Duration:    ${((Date.now() - startedAt) / 1000).toFixed(1)}s\n`);

  if (p95 >= 150 || errorRate >= 1) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Load test failed:', err);
  process.exit(1);
});
