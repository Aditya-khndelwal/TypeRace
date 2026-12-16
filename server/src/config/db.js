import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';
import { appCache } from '../services/cache.service.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(id) {
  return typeof id === 'string' && UUID_REGEX.test(id);
}

export function generateUuid() {
  return crypto.randomUUID();
}

const TABLE_DEFAULTS = {
  users: () => ({
    role: 'RACER',
    is_banned: false,
    settings: { theme: 'dark', sound: false },
    stats: { races: 0, avgWpm: 0, bestWpm: 0, avgAcc: 0 },
  }),
  texts: () => ({
    source: 'Community',
    difficulty: 'MEDIUM',
    status: 'PENDING',
    submitted_by: null,
    times_raced: 0,
    top_run: { userId: null, wpm: 0, raceId: null },
  }),
  rooms: () => ({
    type: 'PRIVATE',
    host_id: null,
    mode: 'QUOTE',
    max_players: 8,
    status: 'WAITING',
    current_race_id: null,
  }),
  races: () => ({
    mode: 'QUOTE',
    ended_at: null,
    participants: [],
  }),
  keystrokes: () => ({
    keys: [],
    is_personal_best: false,
  }),
  personalbests: () => ({
    mode: 'QUOTE',
    net_wpm: 0,
    acc: 0,
  }),
  keystats: () => ({
    presses: 0,
    errors: 0,
  }),
  flags: () => ({
    reasons: [],
    scores: {},
    status: 'OPEN',
    reviewed_by: null,
  }),
};

const UNIQUE_KEYS = {
  users: [['username'], ['email']],
  rooms: [['code']],
  keystrokes: [['race_id', 'user_id']],
  personalbests: [['user_id', 'text_id']],
  keystats: [['user_id', 'key']],
};

function matchesCondition(row, cond) {
  const val = row[cond.col];
  switch (cond.op) {
    case 'eq':
      return val === cond.val;
    case 'neq':
      return val !== cond.val;
    case 'in':
      return Array.isArray(cond.val) && cond.val.includes(val);
    case 'gte':
      return val >= cond.val;
    case 'lte':
      return val <= cond.val;
    case 'ilike': {
      const pattern = String(cond.val || '').replace(/%/g, '').toLowerCase();
      return String(val || '').toLowerCase().includes(pattern);
    }
    case 'or':
      return cond.clauses.some((c) => matchesCondition(row, c));
    default:
      return true;
  }
}

function parseOrString(expr) {
  return expr.split(',').map((part) => {
    const [col, op, ...rest] = part.trim().split('.');
    return { col, op, val: rest.join('.') };
  });
}

/**
 * Lightweight in-memory Supabase client for Vitest runs without network calls.
 */
export function createInMemorySupabase() {
  const tables = new Map();
  for (const name of Object.keys(TABLE_DEFAULTS)) {
    tables.set(name, []);
  }

  function getTable(name) {
    if (!tables.has(name)) {
      tables.set(name, []);
    }
    return tables.get(name);
  }

  function buildRow(table, input) {
    const now = new Date().toISOString();
    const defaults = TABLE_DEFAULTS[table] ? TABLE_DEFAULTS[table]() : {};
    return {
      ...defaults,
      ...input,
      id: input.id && isValidUuid(input.id) ? input.id : generateUuid(),
      created_at: input.created_at || now,
      updated_at: now,
    };
  }

  function checkUnique(table, candidate, ignoreId = null) {
    const keys = UNIQUE_KEYS[table] || [];
    const rows = getTable(table);
    for (const cols of keys) {
      const conflict = rows.find(
        (r) => r.id !== ignoreId && cols.every((c) => r[c] !== undefined && r[c] === candidate[c])
      );
      if (conflict) {
        return { message: `duplicate key value violates unique constraint (${cols.join(',')})`, code: '23505' };
      }
    }
    return null;
  }

  function createQuery(table) {
    const state = {
      op: 'select',
      filters: [],
      orders: [],
      rangeBounds: null,
      limitCount: null,
      payload: null,
      upsertOpts: null,
      headOnly: false,
      wantCount: false,
      expectSingle: false,
      expectMaybeSingle: false,
    };

    const builder = {
      select(_cols = '*', opts = {}) {
        if (state.op === 'select') {
          state.op = 'select';
        }
        if (opts?.head) state.headOnly = true;
        if (opts?.count) state.wantCount = true;
        return builder;
      },
      insert(rows) {
        state.op = 'insert';
        state.payload = Array.isArray(rows) ? rows : [rows];
        return builder;
      },
      update(patch) {
        state.op = 'update';
        state.payload = patch;
        return builder;
      },
      upsert(rows, opts = {}) {
        state.op = 'upsert';
        state.payload = Array.isArray(rows) ? rows : [rows];
        state.upsertOpts = opts;
        return builder;
      },
      delete() {
        state.op = 'delete';
        return builder;
      },
      eq(col, val) {
        state.filters.push({ col, op: 'eq', val });
        return builder;
      },
      neq(col, val) {
        state.filters.push({ col, op: 'neq', val });
        return builder;
      },
      in(col, val) {
        state.filters.push({ col, op: 'in', val });
        return builder;
      },
      gte(col, val) {
        state.filters.push({ col, op: 'gte', val });
        return builder;
      },
      lte(col, val) {
        state.filters.push({ col, op: 'lte', val });
        return builder;
      },
      ilike(col, val) {
        state.filters.push({ col, op: 'ilike', val });
        return builder;
      },
      or(expr) {
        state.filters.push({ op: 'or', clauses: parseOrString(expr) });
        return builder;
      },
      order(col, { ascending = true } = {}) {
        state.orders.push({ col, ascending });
        return builder;
      },
      range(from, to) {
        state.rangeBounds = [from, to];
        return builder;
      },
      limit(n) {
        state.limitCount = n;
        return builder;
      },
      single() {
        state.expectSingle = true;
        return builder;
      },
      maybeSingle() {
        state.expectMaybeSingle = true;
        return builder;
      },
      then(resolve, reject) {
        try {
          const rows = getTable(table);
          const filterFn = (r) => state.filters.every((f) => matchesCondition(r, f));

          if (state.op === 'insert') {
            const inserted = [];
            for (const item of state.payload) {
              const row = buildRow(table, item);
              const err = checkUnique(table, row);
              if (err) return resolve({ data: null, error: err });
              rows.push(row);
              inserted.push(structuredClone(row));
            }
            const data = state.expectSingle || state.expectMaybeSingle ? inserted[0] || null : inserted;
            return resolve({ data, error: null });
          }

          if (state.op === 'upsert') {
            const conflictCols = (state.upsertOpts?.onConflict || 'id')
              .split(',')
              .map((s) => s.trim());
            const out = [];
            for (const item of state.payload) {
              const existingIdx = rows.findIndex((r) =>
                conflictCols.every((c) => item[c] !== undefined && r[c] === item[c])
              );
              if (existingIdx >= 0) {
                const updated = {
                  ...rows[existingIdx],
                  ...item,
                  updated_at: new Date().toISOString(),
                };
                rows[existingIdx] = updated;
                out.push(structuredClone(updated));
              } else {
                const row = buildRow(table, item);
                rows.push(row);
                out.push(structuredClone(row));
              }
            }
            const data = state.expectSingle || state.expectMaybeSingle ? out[0] || null : out;
            return resolve({ data, error: null });
          }

          if (state.op === 'update') {
            const updated = [];
            for (let i = 0; i < rows.length; i += 1) {
              if (filterFn(rows[i])) {
                const next = {
                  ...rows[i],
                  ...state.payload,
                  updated_at: new Date().toISOString(),
                };
                const err = checkUnique(table, next, rows[i].id);
                if (err) return resolve({ data: null, error: err });
                rows[i] = next;
                updated.push(structuredClone(next));
              }
            }
            if (state.expectSingle && updated.length === 0) {
              return resolve({ data: null, error: { message: 'Row not found', code: 'PGRST116' } });
            }
            const data = state.expectSingle || state.expectMaybeSingle ? updated[0] || null : updated;
            return resolve({ data, error: null });
          }

          if (state.op === 'delete') {
            const kept = [];
            const deleted = [];
            for (const r of rows) {
              if (filterFn(r)) {
                deleted.push(structuredClone(r));
              } else {
                kept.push(r);
              }
            }
            tables.set(table, kept);
            return resolve({ data: deleted, error: null });
          }

          // select
          let matched = rows.filter(filterFn).map((r) => structuredClone(r));
          for (const { col, ascending } of state.orders) {
            matched.sort((a, b) => {
              if (a[col] === b[col]) return 0;
              if (a[col] === null || a[col] === undefined) return 1;
              if (b[col] === null || b[col] === undefined) return -1;
              return ascending ? (a[col] > b[col] ? 1 : -1) : a[col] < b[col] ? 1 : -1;
            });
          }

          const totalCount = matched.length;
          if (state.rangeBounds) {
            const [from, to] = state.rangeBounds;
            matched = matched.slice(from, to + 1);
          } else if (state.limitCount !== null) {
            matched = matched.slice(0, state.limitCount);
          }

          if (state.headOnly) {
            return resolve({ data: null, count: totalCount, error: null });
          }
          if (state.expectSingle) {
            if (matched.length === 0) {
              return resolve({ data: null, error: { message: 'Row not found', code: 'PGRST116' } });
            }
            return resolve({ data: matched[0], error: null });
          }
          if (state.expectMaybeSingle) {
            return resolve({ data: matched[0] || null, error: null });
          }
          return resolve({
            data: matched,
            count: state.wantCount ? totalCount : undefined,
            error: null,
          });
        } catch (err) {
          if (reject) reject(err);
          return undefined;
        }
      },
    };

    return builder;
  }

  return {
    __isMemory: true,
    from: (table) => createQuery(table),
    reset() {
      for (const name of tables.keys()) {
        tables.set(name, []);
      }
    },
  };
}

let activeClient = null;
let connected = false;

export function setSupabaseClient(client) {
  activeClient = client;
  connected = Boolean(client);
}

export function isDbConnected() {
  return connected && Boolean(activeClient);
}

export function getSupabase() {
  if (!activeClient) {
    if (env.nodeEnv === 'test' && process.env.USE_LIVE_SUPABASE !== 'true') {
      activeClient = createInMemorySupabase();
      connected = true;
    } else if (env.supabaseUrl && env.supabaseServiceKey) {
      activeClient = createClient(env.supabaseUrl, env.supabaseServiceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      connected = true;
    } else {
      throw new Error(
        'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in server/.env.'
      );
    }
  }
  return activeClient;
}

export async function connectDB() {
  const client = getSupabase();
  if (!client.__isMemory) {
    const { error } = await client.from('users').select('id', { head: true, count: 'exact' });
    if (error) {
      const detail =
        error.message || error.details || error.hint || error.code || JSON.stringify(error);
      throw new Error(`Supabase connection failed: ${detail}`);
    }
  }
  connected = true;
  return client;
}

export async function disconnectDB() {
  if (activeClient?.__isMemory) {
    activeClient.reset();
  }
  connected = false;
  activeClient = null;
}

export async function resetTestDB() {
  appCache.clear();
  const client = getSupabase();
  if (client.__isMemory) {
    client.reset();
  }
}
