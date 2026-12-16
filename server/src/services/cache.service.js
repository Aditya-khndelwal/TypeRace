/**
 * Self-contained in-memory LRU + TTL read-through cache with hit/miss observability.
 * Requires no external Redis process.
 */
export function createCache({ maxEntries = 250, defaultTtlMs = 15000 } = {}) {
  const store = new Map();
  let hits = 0;
  let misses = 0;

  function isExpired(entry, now) {
    return entry.expiresAt !== null && now >= entry.expiresAt;
  }

  function get(key, now = Date.now()) {
    const entry = store.get(key);
    if (!entry) {
      misses += 1;
      return undefined;
    }
    if (isExpired(entry, now)) {
      store.delete(key);
      misses += 1;
      return undefined;
    }
    // Refresh LRU order
    store.delete(key);
    store.set(key, entry);
    hits += 1;
    return entry.value;
  }

  function set(key, value, ttlMs = defaultTtlMs, now = Date.now()) {
    if (store.has(key)) {
      store.delete(key);
    } else if (store.size >= maxEntries) {
      const oldestKey = store.keys().next().value;
      if (oldestKey !== undefined) {
        store.delete(oldestKey);
      }
    }
    const expiresAt = ttlMs > 0 ? now + ttlMs : null;
    store.set(key, { value, expiresAt });
    return value;
  }

  function del(key) {
    return store.delete(key);
  }

  function invalidatePrefix(prefix) {
    let removed = 0;
    for (const key of Array.from(store.keys())) {
      if (String(key).startsWith(prefix)) {
        store.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  function clear() {
    store.clear();
    hits = 0;
    misses = 0;
  }

  function getStats() {
    const total = hits + misses;
    return {
      size: store.size,
      maxEntries,
      hits,
      misses,
      hitRate: total > 0 ? Math.round((hits / total) * 1000) / 10 : 0,
    };
  }

  return {
    get,
    set,
    del,
    invalidatePrefix,
    clear,
    getStats,
  };
}

export const appCache = createCache();
