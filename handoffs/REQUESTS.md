| Date | From | To (owner) | File / area | Exact change needed | Status (OPEN/DONE) |
|------|------|------------|-------------|---------------------|--------------------|
| 2026-12-09 | C | E | `client/src/App.jsx` / router | Mount `<Route path="/typing-lab" element={<RaceTypingLab />} />` (from `pages/RaceTypingLab.jsx`) when setting up Stage 5.1 router | OPEN |
| 2026-12-09 | B | D | server/src/app.js | Import `practiceRoutes` from `./routes/practice.routes.js` and mount `app.use('/api/v1/practice', practiceRoutes)` before `notFoundHandler`. | OPEN |
