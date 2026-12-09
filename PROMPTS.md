# PROMPTS.md — Key Prompts & Decisions Log

> Keep the 10–20 most important prompts/decisions in order, with a one-line note on what each produced.

1. **Bootstrap (D):** Initialized `SPEC.md`, `AGENTS.md`, `STATUS.md`, `TEAM.md`, `PROMPTS.md`, and `handoffs/` from the Master Build Prompt and PS 03 specification.
2. **Monorepo Scaffold (D, Stage 1.1):** Created root, `client/` (Vite React, Tailwind, Zustand, Recharts, Framer Motion, socket.io-client), and `server/` (Express, Socket.io, Mongoose, zod) with ESLint + Prettier, `.gitignore`, and commented `server/.env.example`.
3. **Server Core (D, Stage 1.2):** Implemented env loader, Mongo connector, helmet/cors/mongo-sanitize/rate-limit, central error middleware, `GET /api/v1/health`, and `http+socket.io` server bootstrap.
4. **Database Models (D, Stage 1.3):** Added all 8 Mongoose models (`users`, `texts`, `rooms`, `races`, `keystrokes`, `personalbests`, `keystats`, `flags`) with history, PB uniqueness, and TTL indexes.
5. **Authentication (D, Stage 1.4):** Built `/auth/register`, `/auth/login`, `/auth/guest`, `/auth/me`, `requireAuth`/`requireRole`/`requireRacer`, banned-user rejection, and `verifyToken` for sockets.
6. **Seed Skeleton (D, Stage 1.5):** Added idempotent `server/scripts/seed.js` creating `admin@demo.com`, `racer@demo.com`, and 10 starter texts across all 4 modes.
7. **Client Scaffold (D, Stage 1.6):** Configured Tailwind with the 6 Section 5 color tokens, folder layout (`components/`, `hooks/`, `pages/`, `api/`, `store/`), and env-based API config.
8. **Room Manager (A, Stage 2.3):** Implemented in-memory `room.manager.js` with 6-char code generator, `MAX_ROOM_SIZE` cap, quick-match, longest-present host reassignment, empty-room cleanup, and 6 unit tests.
9. **Socket Auth & Clock Sync (A, Stage 2.1–2.2):** Added `attachRealtime(io)` with `verifyToken` handshake auth, banned-user rejection, and `time:ping` / `time:pong` clock sync handler.
10. **Matchmaking, Rooms API & Disconnects (A, Stage 2.4–2.6):** Added `room:quick`, `room:join`, `room:leave`, `disconnect` cleanup, and `POST /api/v1/rooms` + `GET /api/v1/rooms/:code`.
11. **Scoring & Batch Ingestion (B, Stage 3.1–3.4):** Implemented pure `computeResult(text, keys)`, `createTracker(text)`, and `createSocketRateLimiter` (10 batches/s) with unit tests including Neha's reference case.
12. **Practice Endpoint (B, Stage 3.5):** Added `POST /api/v1/practice/result` with zod validation, `requireAuth`/`requireRacer` guards, and server-side `computeResult`.
