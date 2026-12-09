Last updated: 2026-12-09 Author: Abhay Verma (A)
Done (task IDs): 2.1, 2.2, 2.3, 2.4, 2.5, 2.6
In progress (branch, files, what is left): none (all Stage 2 tasks merged to local main; awaiting collaborator write permission on GitHub to push)
Next task (exact, with task ID): 6.1 Race state machine with timers (WAITING -> COUNTDOWN -> RUNNING -> FINISHED -> WAITING; `race:start` ~400 ms before `startAt`)
Gotchas / decisions made:
- Did not touch D's owned `server/src/server.js` or `server/src/app.js`; logged wiring requests for `attachRealtime(io)` and `app.use('/api/v1/rooms', roomsRoutes)` in `handoffs/REQUESTS.md`.
- Added `socket.io-client` to `server/package.json` `devDependencies` for realtime Vitest integration tests.
- `git push origin main` returned 403 (`Permission to Aditya-khndelwal/TypeRace.git denied to abv-v5`) — accept collaborator invite before pushing.
Waiting on (other stage / REQUESTS.md item):
- `handoffs/REQUESTS.md` wiring in `server/src/server.js` and `server/src/app.js` (Owner D)
- Stage 3 (`scoring.service.js`, `batch.service.js`, rate limiter) from Owner B for Stage 6.3–6.6 (can mock until ready)
Next prompt to paste: "Follow the MASTER BUILD PROMPT in the attached PDF. Start at Section 2 (Operating Protocol). Identify me from TEAM.md or ask me, audit the repo, show what is DONE and what is LEFT for all 10 stages, then continue with the next unfinished task of MY two stages only."
