# TypeRace — System Design & Scalability Architecture

## 1. High-Level Request & Realtime Flow

```mermaid
flowchart LR
  C["Clients (React + Socket.io)"] -->|HTTPS / WSS| LB["Reverse Proxy / Load Balancer"]
  LB --> API["Express REST API (/api/v1)"]
  LB --> WS["Socket.io Realtime Engine"]
  API --> RL["Layered Rate Limiters"]
  RL --> Cache["In-Memory LRU + TTL Cache"]
  Cache -->|Miss / Invalidate| DB[("Supabase Postgres")]
  WS --> RM["RoomManager + RaceLifecycle"]
  RM --> Fin["race.finalize (Score + Anti-Cheat)"]
  Fin -->|Invalidate lb: cache| Cache
  Fin --> DB
```

---

## 2. Core System Design Decisions

### A. Batched Ingestion & Delta Fan-Out (Bandwidth Optimization)
- **Client → Server (`race:keys`):** Keystrokes are buffered client-side and flushed every **200 ms** (`max 60 keys/batch`, `max 10 batches/s` per socket via `createSocketRateLimiter`), cutting socket frame overhead by ~10× compared to per-keystroke emits.
- **Server → Room (`race:progress`):** A **10 Hz** loop computes normalized positions (`0..1`) and only emits deltas for racers whose position, WPM, or `done` state changed since the previous tick.

### B. Read-Through LRU + TTL Caching (`server/src/services/cache.service.js`)
- Hot read queries (`GET /api/v1/leaderboard`) are cached in an **LRU + TTL cache** (`15 s` TTL, `maxEntries = 250`) with hit/miss telemetry.
- **Event-driven invalidation:** `appCache.invalidatePrefix('lb:')` runs automatically whenever `finalizeRace()` completes or an admin dismisses/confirms a flag (`PATCH /api/v1/admin/flags/:id`), preventing stale rankings after a race or moderation action.

### C. Layered Rate Limiting & Backpressure (`server/src/middlewares/rateLimit.middleware.js`)
| Layer | Scope | Production Limit | Purpose |
|---|---|---|---|
| `authRateLimiter` | `/api/v1/auth/*` | 60 req / 15 min | Credential stuffing protection |
| `writeRateLimiter` | `POST /rooms`, `POST /texts` | 20 req / min | Spam & DB write protection |
| `apiRateLimiter` | `/api/v1/*` | 300 req / min | Global API flood protection |
| `createSocketRateLimiter` | `race:keys` per socket | 10 batches / s | Realtime WebSocket backpressure |

### D. Liveness, Readiness & Graceful Shutdown (`app.js`, `server.js`)
- **`GET /api/v1/health`:** Fast liveness probe (`uptimeSec`, `timestamp`).
- **`GET /api/v1/ready`:** Readiness probe verifying database connectivity and returning `503 SHUTTING_DOWN` once `SIGTERM`/`SIGINT` begins draining connections.
- **Graceful Shutdown:** Stops cron jobs (`stopLeaderboardCron`), closes Socket.io, drains in-flight HTTP requests, and disconnects DB cleanly.

### E. Observability (`GET /api/v1/admin/metrics`)
Exposes live room/socket counters alongside process telemetry (`uptimeSec`, `rssMb`, `heapUsedMb`, `eventLoopP95Ms` via `node:perf_hooks`, and `cache` hit/miss rate).
