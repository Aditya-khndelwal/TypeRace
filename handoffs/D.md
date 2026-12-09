Last updated: 2026-12-09 Author: Aditya Khandelwal (D)
Done (task IDs): 1.1, 1.2, 1.3, 1.4, 1.6, 9.1, 9.2, 9.3, 9.4, 9.5 (1.5 and 9.6 code & unit tests merged; PARTIAL pending live MongoDB connection)
In progress (branch, files, what is left): Run `npm --prefix server run seed` twice once MongoDB Atlas (port 27017) or local Docker MongoDB is reachable to verify 1.5 & 9.6 live.
Next task (exact, with task ID): 9.6 live DB verification (run `npm --prefix server run seed` against MongoDB and verify non-empty leaderboards)
Gotchas / decisions made:
- Mounted B's `practiceRoutes`, `replayRoutes`, and `adminFlagsRoutes` in `server/src/app.js` and marked both B->D entries DONE in `handoffs/REQUESTS.md`.
- Added `server/src/config/metrics.js` (`setRealtimeMetricsProvider` / `getRealtimeMetrics`) so `GET /api/v1/admin/metrics` works with defaults now and reads live room/socket/latency data as soon as A registers a provider (logged in `handoffs/REQUESTS.md`).
- Added `optionalAuth` middleware so `GET /api/v1/leaderboard` remains public while computing `myRank` when a Bearer token is supplied.
- Outbound TCP port 27017 to MongoDB Atlas timed out on this machine/network; use mobile hotspot/unblocked network or local Docker MongoDB to run `npm run seed`.
Waiting on (other stage / REQUESTS.md item): A's `room.manager.js` metrics provider (`REQUESTS.md`) and `race.finalize.js` calling `stats.service.applyRace()` (Stage 6.6).
Next prompt to paste: "Follow the MASTER BUILD PROMPT in the attached PDF. Start at Section 2 (Operating Protocol). Identify me from TEAM.md or ask me, audit the repo, show what is DONE and what is LEFT for all 10 stages, then continue with the next unfinished task of MY two stages only."
