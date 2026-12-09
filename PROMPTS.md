# PROMPTS.md — Key Prompts & Decisions Log

> Keep the 10–20 most important prompts/decisions in order, with a one-line note on what each produced.

1. **Bootstrap (D):** Initialized `SPEC.md`, `AGENTS.md`, `STATUS.md`, `TEAM.md`, `PROMPTS.md`, and `handoffs/` from the Master Build Prompt and PS 03 specification.
2. **Monorepo Scaffold (D, Stage 1.1):** Created root, `client/` (Vite React, Tailwind, Zustand, Recharts, Framer Motion, socket.io-client), and `server/` (Express, Socket.io, Mongoose, zod) with ESLint + Prettier, `.gitignore`, and commented `server/.env.example`.
3. **Room Manager (A, Stage 2.3):** Implemented in-memory `room.manager.js` with 6-char code generator, `MAX_ROOM_SIZE` cap, quick-match, longest-present host reassignment, empty-room cleanup, and 6 unit tests.
4. **Socket Auth (A, Stage 2.1):** Added `attachRealtime(io)` with `verifyToken` handshake auth, banned-user rejection, per-socket user context, and Socket.io auth integration tests.
5. **Clock Sync (A, Stage 2.2):** Implemented `time:ping` / `time:pong` handler in `time.handlers.js` replying `{ t0, serverNow }` with integration test.
6. **Matchmaking (A, Stage 2.4):** Implemented `room:quick` and `room:join` in `rooms.handlers.js`, emitting `room:state` without text body and tested up to 8-player cap.
7. **Rooms REST API (A, Stage 2.5):** Added `POST /api/v1/rooms` (Racer-only, persisted) and `GET /api/v1/rooms/:code` (Auth) in `rooms.routes.js` with tests and `REQUESTS.md` mount request.
8. **Leave & Disconnect (A, Stage 2.6):** Wired `room:leave` and `disconnect` handlers in `rooms.handlers.js` to broadcast updated `room:state`, reassign host, and delete empty rooms.
3. **Server Core (D, Stage 1.2):** Implemented env loader, Mongo connector, helmet/cors/mongo-sanitize/rate-limit, central error middleware, `GET /api/v1/health`, and `http+socket.io` server bootstrap.
4. **Database Models (D, Stage 1.3):** Added all 8 Mongoose models (`users`, `texts`, `rooms`, `races`, `keystrokes`, `personalbests`, `keystats`, `flags`) with history, PB uniqueness, and TTL indexes.
5. **Authentication (D, Stage 1.4):** Built `/auth/register`, `/auth/login`, `/auth/guest`, `/auth/me`, `requireAuth`/`requireRole`/`requireRacer`, banned-user rejection, and `verifyToken` for sockets.
6. **Seed Skeleton (D, Stage 1.5):** Added idempotent `server/scripts/seed.js` creating `admin@demo.com`, `racer@demo.com`, and 10 starter texts across all 4 modes.
