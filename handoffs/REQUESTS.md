| Date | From | To (owner) | File / area | Exact change needed | Status (OPEN/DONE) |
|------|------|------------|-------------|---------------------|--------------------|
| 2026-12-09 | A | D | `server/src/server.js` | Import `{ attachRealtime } from './realtime/index.js'` and call `attachRealtime(io);` inside `createServer()`. | OPEN |
| 2026-12-09 | A | D | `server/src/app.js` | Import `roomsRoutes from './routes/rooms.routes.js'` and mount `app.use('/api/v1/rooms', roomsRoutes);` before `testRoutes`. | OPEN |
| 2026-12-09 | C | E | `client/src/App.jsx` / router | Mount `<Route path="/typing-lab" element={<RaceTypingLab />} />` (from `pages/RaceTypingLab.jsx`) when setting up Stage 5.1 router | OPEN |
| 2026-12-09 | B | D | `server/src/app.js` | Import `practiceRoutes` from `./routes/practice.routes.js` and mount `app.use('/api/v1/practice', practiceRoutes)` before `notFoundHandler`. | DONE |
| 2026-12-09 | B | D | `server/src/app.js` | Mount `replayRoutes` (`./routes/replay.routes.js`) at `/api/v1/races` and `adminFlagsRoutes` (`./routes/adminFlags.routes.js`) at `/api/v1/admin/flags` before `notFoundHandler`. | OPEN |
| 2026-12-09 | B | A | `server/src/services/race.finalize.js` | Call `analyse(keys, result, meta)` from `anticheat.service.js`; set `participant.flagged` and `participant.reasons`; if `flagged`, create `Flag` doc (`status: 'OPEN'`); save `Keystroke` doc with `compressKeystrokes(keys)` + `computeKeystrokeChecksum(compressed)` (30d TTL via `isPersonalBest: false`). | OPEN |
