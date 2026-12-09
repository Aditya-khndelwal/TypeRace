# PROMPTS.md — Key Prompts & Decisions Log

> Keep the 10–20 most important prompts/decisions in order, with a one-line note on what each produced.

1. **Bootstrap (D):** Initialized `SPEC.md`, `AGENTS.md`, `STATUS.md`, `TEAM.md`, `PROMPTS.md`, and `handoffs/` from the Master Build Prompt and PS 03 specification.
2. **Monorepo Scaffold (D, Stage 1.1):** Created root, `client/` (Vite React, Tailwind, Zustand, Recharts, Framer Motion, socket.io-client), and `server/` (Express, Socket.io, Mongoose, zod) with ESLint + Prettier, `.gitignore`, and commented `server/.env.example`.
3. **Server Core (D, Stage 1.2):** Implemented env loader, Mongo connector, helmet/cors/mongo-sanitize/rate-limit, central error middleware, `GET /api/v1/health`, and `http+socket.io` server bootstrap.
4. **Database Models (D, Stage 1.3):** Added all 8 Mongoose models (`users`, `texts`, `rooms`, `races`, `keystrokes`, `personalbests`, `keystats`, `flags`) with history, PB uniqueness, and TTL indexes.
5. **Authentication (D, Stage 1.4):** Built `/auth/register`, `/auth/login`, `/auth/guest`, `/auth/me`, `requireAuth`/`requireRole`/`requireRacer`, banned-user rejection, and `verifyToken` for sockets.
6. **Seed Skeleton (D, Stage 1.5):** Added idempotent `server/scripts/seed.js` creating `admin@demo.com`, `racer@demo.com`, and 10 starter texts across all 4 modes.
7. **Client Scaffold (D, Stage 1.6):** Configured Tailwind with the 6 Section 5 color tokens, folder layout (`components/`, `hooks/`, `pages/`, `api/`, `store/`), and env-based API config.
8. **Texts & Moderation API (D, Stage 9.1):** Implemented `text.service.js` (`getRandomText`, `getTopRun`, NFC/charset validation), `GET/POST /texts`, and `GET/PATCH /admin/texts`.
8. **Scoring Engine (B, Stage 3.1-3.2):** Implemented pure `computeResult(text, keys)` in `scoring.service.js` with Backspace/NFC/modifier handling, per-second WPM series, keyStats, and 7 unit tests including the Neha reference case.
9. **Batch Ingestion (B, Stage 3.3-3.4):** Built `createTracker(text)` (size/key validation, seq reordering, duplicate rejection, `seqGaps`, `flushPending`) and `createSocketRateLimiter` (10 batches/s) with 5 unit tests.
10. **Practice Endpoint (B, Stage 3.5):** Added `POST /api/v1/practice/result` with zod validation, `requireAuth`/`requireRacer` guards, server-side `computeResult`, 3 route tests, and `REQUESTS.md` mount request for D.
11. **TypingArea Component (C, Stage 4.1):** Built `TypingArea.jsx` with `React.memo` per-character spans, CSS `translate3d` caret, and 3-line auto-scroll viewport, verified with 2 unit tests.
12. **useTyping Hook (C, Stage 4.2):** Implemented `useTyping.js` with error-stop mode, Backspace, IME composition safety, and `performance.now()` timestamps, verified with 2 unit tests.
13. **Integrity Capture (C, Stage 4.3):** Added paste blocking and `paste`/`blur`/`focus` integrity event reporting to `useTyping.js` for `race:meta`, verified with unit tests.
14. **Keystroke Batcher (C, Stage 4.4):** Built `createKeystrokeBatcher` and `useKeystrokeBatcher` emitting `{seq, keys[]}` every 200 ms (max 60 keys, flush on finish), verified with fake-timer unit tests.
15. **Live Readout & TypingLab (C, Stage 4.5):** Added display-only `computeLocalReadout` and `RaceTypingLab.jsx` with `TypingLab` tests + `REQUESTS.md` route mount request for E.
16. **Clock Sync Hook (C, Stage 7.1):** Implemented `useClockSync.js` (5 `time:ping` samples, median RTT/offset, `serverNow()`) verified with a 5-minute clock-skew fake-socket test.
17. **Race Socket & Hook (C, Stage 7.2):** Built `socket.js` and `useRace.js` handling room events, delayed text reveal at `startAt`, `race:progress` merging, and `race:keys`/`race:meta` emitters.
18. **Countdown Overlay (C, Stage 7.3):** Created `Countdown.jsx` full-screen `3-2-1-GO` overlay driven by `serverNow()` vs `startAt` with `onGo` auto-focus callback.
19. **Race Track (C, Stage 7.4):** Built `Track.jsx` with up to 8 memoised racer lanes, highlighted own lane, translucent ghost car, and GPU-composited Framer Motion transform animation.
20. **Results & WPM Chart (C, Stage 7.5):** Built `Results.jsx` with place medals, server-verified/flagged badges, Recharts WPM-per-second line chart, PB confetti, next-race timer, and guest sign-up prompt.
21. **RaceRoom & WaitingRoom (C, Stage 7.6):** Implemented `WaitingRoom.jsx` and `RaceRoom.jsx` wiring full `WAITING -> COUNTDOWN -> RUNNING -> FINISHED` flow with `REQUESTS.md` route mount for E.
22. **Anti-Cheat Engine (B, Stage 8.1-8.2):** Implemented pure 6-signal `analyse(keys, result, meta)` + keystroke compression/checksum in `anticheat.service.js` with 6 unit tests.
23. **Replay & Admin Flags API (B, Stage 8.4):** Added `GET /races/:id/replay/:userId` and `GET/PATCH /admin/flags` (confirm/ban/dismiss) with 6 route tests and `REQUESTS.md` mount request for D.
24. **Cheat-Bot & Load Test (B, Stage 8.5-8.6):** Added `server/scripts/cheatbot.js` (400 WPM, 30 ms intervals) and `loadtest/race.yml` (Artillery 50-racer scenario, p95 < 150 ms).
25. **Stats Hook & Profile APIs (D, Stage 9.2-9.3):** Built `stats.service.applyRace()` (stats, PBs, `topRun`, `$inc keystats`, skips guests/flagged), `GET /users/:username/stats`, `GET /users/me/weak-keys`, and `GET /races/:id`.
26. **Leaderboard Service & Cron (D, Stage 9.4):** Built `leaderboard.service.js` (daily/weekly/all-time, min 10 races for all-time, excludes flagged/guests/banned, pinned `myRank`, `node-cron` daily job) and `GET /leaderboard`.
27. **Admin Users & Metrics + Route Mounts (D, Stage 9.5):** Added `GET/PATCH /admin/users`, `GET /admin/metrics` with `metrics.js` live provider, and mounted B's `replayRoutes` & `adminFlagsRoutes`.
28. **Full Seed (D, Stage 9.6):** Expanded `seed.js` + `seedTexts.js` to 10 users, 64 texts across 4 modes, 160 races with compressed keystrokes, PBs, and 2 `OPEN` flags (idempotent).
29. **Themes, Font Size & Sound (C, Stage 7.7):** Added 4 high-contrast themes (`themes.js`), `useRaceSettings.js` persistence, font-size selector, and Web Audio keypress click toggle in `RaceRoom.jsx`.
