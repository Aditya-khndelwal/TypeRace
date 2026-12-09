| Date | From | To (owner) | File / area | Exact change needed | Status (OPEN/DONE) |
|------|------|------------|-------------|---------------------|--------------------|
| 2026-12-09 | A | D | `server/src/server.js` | Import `{ attachRealtime } from './realtime/index.js'` and call `attachRealtime(io);` inside `createServer()`. | OPEN |
| 2026-12-09 | A | D | `server/src/app.js` | Import `roomsRoutes from './routes/rooms.routes.js'` and mount `app.use('/api/v1/rooms', roomsRoutes);` before `testRoutes`. | OPEN |
| 2026-12-09 | B | D | `server/src/app.js` | Import `practiceRoutes` from `./routes/practice.routes.js` and mount `app.use('/api/v1/practice', practiceRoutes)` before `notFoundHandler`. | OPEN |
