# STATUS (AI refreshes this from a repo audit at every session start)
Audit update: 2026-12-09 IST. Seven confirmed gaps remain. Earlier checks for other stages are retained below. The frontend checks passed on `a8ba898`. Live verification against a seeded Supabase project is pending.

| Stage | Owner | Task | Status (TODO/PARTIAL/DONE/BLOCKED) | Evidence / branch / note |
|-------|-------|------|-------------------------------------|--------------------------|
| 1 | D | 1.1 | DONE | stage-1/monorepo-scaffold merged to main; lint/test/build pass |
| 1 | D | 1.2 | DONE | stage-1/server-core merged to main; health.test.js (3/3) + lint pass |
| 1 | D | 1.3 | DONE | stage-1/models merged to main; 8 models + required indexes verified |
| 1 | D | 1.4 | DONE | stage-1/auth merged to main; auth.test.js (3/3) + lint pass |
| 1 | D | 1.5 | DONE | seed.js + seed.test.js (2/2) merged to main; idempotent seed verified |
| 1 | D | 1.6 | DONE | stage-1/client-scaffold merged to main; 6 Tailwind tokens + Vite build pass |
| 2 | A | 2.1 | DONE | stage-2/socket-auth merged to main; socket.auth.test.js (3/3) + lint pass |
| 2 | A | 2.2 | DONE | stage-2/clock-sync merged to main; time.sync.test.js (1/1) + lint pass |
| 2 | A | 2.3 | DONE | stage-2/room-manager merged to main; room.manager.test.js (6/6) + lint pass |
| 2 | A | 2.4 | DONE | stage-2/matchmaking merged to main; rooms.matchmaking.test.js (3/3) + lint pass |
| 2 | A | 2.5 | DONE | stage-2/rooms-routes merged to main; rooms.routes.test.js (3/3) + lint pass |
| 2 | A | 2.6 | DONE | stage-2/leave-disconnect merged to main; rooms.leave.test.js (2/2) + lint pass |
| 3 | B | 3.1 | DONE | stage-3/scoring-engine merged to main; pure computeResult + lint pass |
| 3 | B | 3.2 | DONE | stage-3/scoring-engine merged to main; scoring.test.js (7/7) incl. Neha case pass |
| 3 | B | 3.3 | DONE | stage-3/batch-ingestion merged to main; createTracker + batch.test.js (5/5) pass |
| 3 | B | 3.4 | DONE | stage-3/batch-ingestion merged to main; createSocketRateLimiter + series/keyStats verified |
| 3 | B | 3.5 | DONE | stage-3/practice-route merged; mounted in app.js; practice.test.js (3/3) pass |
| 4 | C | 4.1 | DONE | stage-4/typing-area merged to main; TypingArea + TypingArea.test.jsx (2/2), lint, build pass |
| 4 | C | 4.2 | DONE | stage-4/use-typing merged to main; useTyping.js + useTyping.test.js (3/3) + lint pass |
| 4 | C | 4.3 | DONE | stage-4/integrity-capture merged to main; paste block + blur/focus callbacks tested |
| 4 | C | 4.4 | DONE | stage-4/keystroke-batcher merged to main; 200ms batcher + fake-timer tests (2/2) + lint pass |
| 4 | C | 4.5 | DONE | stage-4/typing-lab merged to main; /typing-lab mounted in App.jsx |
| 5 | E | 5.1 | DONE | Auth-aware routing, guest/racer guards, bearer client, shared feedback and clipboard toast. Client tests passed. |
| 5 | E | 5.2 | DONE | Forms validate with Zod, display inline errors and use the backend token/user envelope. Client tests passed. |
| 5 | E | 5.3 | PARTIAL | Daily top five implemented. Public racer-count endpoint and selected-mode handoff to RaceRoom are open in REQUESTS.md. |
| 5 | E | 5.4 | DONE | Canonical room route, join-by-code and copyable invite. Client tests passed. |
| 5 | E | 5.5 | DONE | Mode/text selection, practice typing, restart and server score request. Client test checks raw keys and the verified badge. |
| 6 | A | 6.1 | DONE | stage-6/race-lifecycle merged to main; countdown & state machine |
| 6 | A | 6.2 | DONE | stage-6/race-lifecycle merged to main; lone-racer ghost opponent |
| 6 | A | 6.3 | DONE | stage-6/race-lifecycle merged to main; race:keys, race:meta, 10 Hz race:progress |
| 6 | A | 6.4 | DONE | stage-6/race-lifecycle merged to main; finish/DNF + 120s cutoff + 8s reset |
| 6 | A | 6.5 | DONE | stage-6/race-lifecycle merged to main; 15s mid-race reconnect grace |
| 6 | A | 6.6 | DONE | stage-6/race-lifecycle merged to main; race.finalize.js calling scoring, anticheat, stats |
| 7 | C | 7.1 | DONE | stage-7/clock-sync merged to main; useClockSync.js + 5-min offset test pass |
| 7 | C | 7.2 | DONE | stage-7/socket-and-race-hook merged to main; socket.js + useRace.js + useRace.test.js pass |
| 7 | C | 7.3 | DONE | stage-7/countdown merged to main; Countdown.jsx + Countdown.test.jsx + lint pass |
| 7 | C | 7.4 | DONE | stage-7/track merged to main; Track.jsx (Framer Motion CSS transform) + Track.test.jsx pass |
| 7 | C | 7.5 | DONE | stage-7/results merged to main; Results.jsx + Recharts chart + Results.test.jsx pass |
| 7 | C | 7.6 | DONE | stage-7/race-room merged to main; RaceRoom.jsx + RaceRoom.test.jsx pass; /race/:roomId mounted |
| 7 | C | 7.7 | DONE | stage-7/themes-and-sound merged to main; themes.js + useRaceSettings.js pass |
| 8 | B | 8.1 | DONE | stage-8/anticheat-engine merged to main; anticheat.service.js pure 6-signal analyse |
| 8 | B | 8.2 | DONE | stage-8/anticheat-engine merged to main; anticheat.test.js pass |
| 8 | B | 8.3 | DONE | Wired into race.finalize.js (analyse + Keystroke + Flag persistence) |
| 8 | B | 8.4 | DONE | stage-8/replay-admin-flags merged to main; mounted in app.js; replay + adminFlags tests pass |
| 8 | B | 8.5 | DONE | server/scripts/cheatbot.js present |
| 8 | B | 8.6 | PARTIAL | Load script lacks socket auth and sends a fixed race ID. Real 50-racer run, measured p95 and screenshot remain. |
| 9 | D | 9.1 | DONE | stage-9/texts merged to main; texts.test.js (3/3) + lint pass |
| 9 | D | 9.2 | DONE | stats.service.applyRace implemented + stats.test.js (3/3) pass |
| 9 | D | 9.3 | DONE | profileAndRaces.test.js (3/3) pass |
| 9 | D | 9.4 | DONE | leaderboard.test.js (3/3) pass |
| 9 | D | 9.5 | PARTIAL | Admin endpoints exist. Realtime metrics provider is declared but never wired in production. |
| 9 | D | 9.6 | DONE | seed.test.js (2/2) pass |
| 10 | E | 10.1 | DONE | Canonical profile route, WPM/accuracy trends, history and keyboard heatmap. Client tests passed. |
| 10 | E | 10.2 | DONE | Daily/weekly/all-time periods, mode, pinned rank, and pagination. Client tests passed. |
| 10 | E | 10.3 | DONE | Normalized preview and client keyboard/length checks. Server already validates. Client tests passed. |
| 10 | E | 10.4 | PARTIAL | Role guard, moderation, user actions and timed replay. Room metrics depend on A/D wiring. |
| 10 | E | 10.5 | PARTIAL | Top-run and best-recent-run playback use stored offsets. Exact all-time per-text personal best requires D’s API. |
| 10 | E | 10.6 | PARTIAL | README, setup, REST collection, socket docs and deployment configuration ready. Hosted URLs and 360 px browser audit remain. |
| 10 | E | 10.7 | PARTIAL | Demo script and submission checklist ready. Video, measured load test and live walkthrough remain. |
