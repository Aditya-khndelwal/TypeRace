# PROMPTS.md — Key Prompts & Decisions Log

> Keep the 10–20 most important prompts/decisions in order, with a one-line note on what each produced.

1. **Bootstrap (D):** Initialized `SPEC.md`, `AGENTS.md`, `STATUS.md`, `TEAM.md`, `PROMPTS.md`, and `handoffs/` from the Master Build Prompt and PS 03 specification.
2. **Monorepo Scaffold (D, Stage 1.1):** Created root, `client/` (Vite React, Tailwind, Zustand, Recharts, Framer Motion, socket.io-client), and `server/` (Express, Socket.io, Mongoose, zod) with ESLint + Prettier, `.gitignore`, and commented `server/.env.example`.
3. **Server Core (D, Stage 1.2):** Implemented env loader, Mongo connector, helmet/cors/mongo-sanitize/rate-limit, central error middleware, `GET /api/v1/health`, and `http+socket.io` server bootstrap.
4. **Database Models (D, Stage 1.3):** Added all 8 Mongoose models (`users`, `texts`, `rooms`, `races`, `keystrokes`, `personalbests`, `keystats`, `flags`) with history, PB uniqueness, and TTL indexes.
5. **Authentication (D, Stage 1.4):** Built `/auth/register`, `/auth/login`, `/auth/guest`, `/auth/me`, `requireAuth`/`requireRole`/`requireRacer`, banned-user rejection, and `verifyToken` for sockets.
6. **Seed Skeleton (D, Stage 1.5):** Added idempotent `server/scripts/seed.js` creating `admin@demo.com`, `racer@demo.com`, and 10 starter texts across all 4 modes.
7. **Client Scaffold (D, Stage 1.6):** Configured Tailwind with the 6 Section 5 color tokens, folder layout (`components/`, `hooks/`, `pages/`, `api/`, `store/`), and env-based API config.
8. **Room Manager & Socket Auth (A, Stage 2.1–2.3):** Implemented in-memory `room.manager.js` (6-char codes, `MAX_ROOM_SIZE`, longest-present host reassignment), `verifyToken` handshake auth, and `time:ping`/`time:pong` clock sync.
9. **Matchmaking, Rooms API & Disconnects (A, Stage 2.4–2.6):** Added `room:quick`, `room:join`, `room:leave`, `disconnect` cleanup, and `POST /api/v1/rooms` + `GET /api/v1/rooms/:code`.
10. **Scoring & Batch Ingestion (B, Stage 3.1–3.5):** Implemented pure `computeResult`, `createTracker`, `createSocketRateLimiter`, and `POST /api/v1/practice/result` with unit tests incl. Neha's reference case.
11. **Typing Engine UI (C, Stage 4.1–4.5):** Built memoised `TypingArea.jsx`, `useTyping.js` (error-stop + IME), paste/blur integrity capture, 200 ms keystroke batcher, and `RaceTypingLab.jsx`.
12. **Race UI (C, Stage 7.1–7.5):** Implemented `useClockSync.js`, `socket.js` + `useRace.js`, server-synced `Countdown.jsx`, Framer Motion `Track.jsx`, and `Results.jsx` with Recharts chart.
13. **Anti-Cheat & Replay/Flags API (B, Stage 8.1–8.2, 8.4):** Implemented 6-signal `anticheat.service.js`, keystroke compression/checksum, and `/races/:id/replay/:userId` + `/admin/flags` endpoints.
14. **Texts & Moderation API (D, Stage 9.1):** Implemented `text.service.js` (`getRandomText`, `getTopRun`, NFC/charset validation), `GET/POST /texts`, and `GET/PATCH /admin/texts`.
15. **Stats, Leaderboard, Admin & Seed (D, Stage 9.2–9.6):** Implemented `stats.service.applyRace`, `/users/:username/stats`, `/users/me/weak-keys`, `/leaderboard` with daily cron, `/admin/users` + `/admin/metrics`, and full idempotent `seed.js`.
16. **Race Lifecycle & Finalization (A, Stage 6.1–6.6):** Implemented `race.lifecycle.js` (countdown, lone-racer ghost, 10 Hz `race:progress`, 120 s DNF cutoff, 15 s reconnect grace) and `race.finalize.js` calling `computeResult`, `analyse`, and `stats.service.applyRace`.
17. **App Shell & Core Pages (E, Stage 5.1–5.5):** Built `App.jsx` router (incl. `/race/:roomId` and `/typing-lab`), `authStore.js`, `api/client.js`, `Layout.jsx`, `Login`/`Register`, `Home`, `CreateRoom`, and `Practice` (`Tab+Enter` restart).
18. **Profile, Leaderboard, Admin, Ghost Practice & Ship (E, Stage 10.1–10.7):** Built `KeyHeatmap.jsx`, `Profile.jsx`, `Leaderboard.jsx`, `SubmitText.jsx`, `Admin.jsx`, ghost toggle on `Practice.jsx`, `README.md`, `postman/TypeRace.postman_collection.json`, and `docs/ARCHITECTURE.md`.
19. **Person E review (Stages 5 and 10):** Compared the pages to both PDFs, tightened route and form behavior, wired playback to recorded keys and documented deployment, demo checks and API gaps.
20. **Supabase rebase (E):** Updated local setup and deployment for the migrated backend and checked the Person E patch against the new baseline.
