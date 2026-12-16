import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createCache } from '../src/services/cache.service.js';
import { setShuttingDown } from '../src/config/metrics.js';
import { signAccessToken } from '../src/services/auth.service.js';
import { generateUuid, getSupabase, resetTestDB } from '../src/config/db.js';

describe('System Design primitives (Cache, Readiness, Observability)', () => {
  let server;
  let baseUrl;
  let adminToken;

  beforeAll(async () => {
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    setShuttingDown(false);
    await resetTestDB();
    const adminId = generateUuid();
    await getSupabase().from('users').insert({
      id: adminId,
      username: 'sysadmin',
      email: 'sysadmin@demo.com',
      password_hash: 'x',
      role: 'ADMIN',
    });
    adminToken = signAccessToken({ _id: adminId, username: 'sysadmin', role: 'ADMIN' });
  });

  afterAll(async () => {
    setShuttingDown(false);
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('LRU + TTL cache evicts oldest entries, expires TTL, and tracks hitRate', () => {
    const cache = createCache({ maxEntries: 2, defaultTtlMs: 1000 });
    cache.set('a', 1, 1000, 100);
    cache.set('b', 2, 1000, 100);
    // Access 'a' so 'b' becomes LRU
    expect(cache.get('a', 200)).toBe(1);
    cache.set('c', 3, 1000, 200);
    expect(cache.get('b', 200)).toBeUndefined();
    expect(cache.get('c', 200)).toBe(3);

    // TTL expiration
    expect(cache.get('c', 1500)).toBeUndefined();

    // Prefix invalidation
    cache.set('lb:daily', [1], 5000, 100);
    cache.set('other:1', [2], 5000, 100);
    expect(cache.invalidatePrefix('lb:')).toBe(1);
    expect(cache.get('lb:daily', 200)).toBeUndefined();
    expect(cache.get('other:1', 200)).toEqual([2]);

    const stats = cache.getStats();
    expect(stats.hits).toBeGreaterThan(0);
    expect(stats.misses).toBeGreaterThan(0);
    expect(stats.hitRate).toBeGreaterThan(0);
  });

  it('GET /api/v1/ready returns 200 when ready and 503 when shutting down', async () => {
    const okRes = await fetch(`${baseUrl}/api/v1/ready`);
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.data.status).toBe('ready');

    setShuttingDown(true);
    const downRes = await fetch(`${baseUrl}/api/v1/ready`);
    expect(downRes.status).toBe(503);
    const downJson = await downRes.json();
    expect(downJson.error.code).toBe('SHUTTING_DOWN');
  });

  it('GET /api/v1/admin/metrics includes process observability and cache stats', async () => {
    const res = await fetch(`${baseUrl}/api/v1/admin/metrics`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.process).toHaveProperty('uptimeSec');
    expect(json.data.process).toHaveProperty('rssMb');
    expect(json.data.process).toHaveProperty('eventLoopP95Ms');
    expect(json.data.process.cache).toHaveProperty('hitRate');
  });
});
