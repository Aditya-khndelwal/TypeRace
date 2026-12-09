# STATUS (AI refreshes this from a repo audit at every session start)
Last audit: 2026-12-09 16:08 IST by C Overall: 28/59 tasks (7 partial, 1 blocked)

| Stage | Owner | Task | Status (TODO/PARTIAL/DONE/BLOCKED) | Evidence / branch / note |
|-------|-------|------|-------------------------------------|--------------------------|
| 1 | D | 1.1 | DONE | stage-1/monorepo-scaffold merged to main; lint/test/build pass |
| 1 | D | 1.2 | DONE | stage-1/server-core merged to main; health.test.js (3/3) + lint pass |
| 1 | D | 1.3 | DONE | stage-1/models merged to main; 8 models + required indexes verified |
| 1 | D | 1.4 | DONE | stage-1/auth merged to main; auth.test.js (3/3) + lint pass |
| 1 | D | 1.5 | PARTIAL | seed.js + seed.test.js (2/2) merged to main; needs MONGO_URI in .env to run npm run seed twice against live DB |
| 1 | D | 1.6 | DONE | stage-1/client-scaffold merged to main; 6 Tailwind tokens + Vite build pass |
| 2 | A | 2.1 | TODO | Depends on 1.4 verifyToken |
| 2 | A | 2.2 | TODO | Depends on 1.4 / 2.1 |
| 2 | A | 2.3 | TODO | Depends on 1.1 |
| 2 | A | 2.4 | TODO | Depends on 2.1, 2.3 |
| 2 | A | 2.5 | TODO | Depends on 1.4, 2.3 |
| 2 | A | 2.6 | TODO | Depends on 2.3, 2.4 |
| 3 | B | 3.1 | DONE | stage-3/scoring-engine merged to main; pure computeResult + lint pass |
| 3 | B | 3.2 | DONE | stage-3/scoring-engine merged to main; scoring.test.js (7/7) incl. Neha case pass |
| 3 | B | 3.3 | DONE | stage-3/batch-ingestion merged to main; createTracker + batch.test.js (5/5) pass |
| 3 | B | 3.4 | DONE | stage-3/batch-ingestion merged to main; createSocketRateLimiter + series/keyStats verified |
| 3 | B | 3.5 | DONE | stage-3/practice-route merged; mounted in app.js per REQUESTS.md; practice.test.js (3/3) pass |
| 4 | C | 4.1 | DONE | stage-4/typing-area merged to main; TypingArea + TypingArea.test.jsx (2/2), lint, build pass |
| 4 | C | 4.2 | DONE | stage-4/use-typing merged to main; useTyping.js + useTyping.test.js (2/2) + lint pass |
| 4 | C | 4.3 | DONE | stage-4/integrity-capture merged to main; paste block + blur/focus callbacks tested (3/3) |
| 4 | C | 4.4 | DONE | stage-4/keystroke-batcher merged to main; 200ms batcher + fake-timer tests (2/2) + lint pass |
| 4 | C | 4.5 | PARTIAL | stage-4/typing-lab merged to main; RaceTypingLab.jsx + tests (2/2) pass; waiting on E to mount /typing-lab in App.jsx (REQUESTS.md) |
| 5 | E | 5.1 | TODO | Depends on 1.6 |
| 5 | E | 5.2 | TODO | Depends on 1.4, 5.1 |
| 5 | E | 5.3 | TODO | Depends on 5.1 (mock until D/A ship) |
| 5 | E | 5.4 | TODO | Depends on 5.1, 2.5 (mock until A ships) |
| 5 | E | 5.5 | TODO | Depends on 3.5, 4.x, 5.1 |
| 6 | A | 6.1 | TODO | Depends on Stage 2, 3 |
| 6 | A | 6.2 | TODO | Depends on 6.1, 9.1 getTopRun (mock if missing) |
| 6 | A | 6.3 | TODO | Depends on 3.3, 3.4, 6.1 |
| 6 | A | 6.4 | TODO | Depends on 3.1, 6.3 |
| 6 | A | 6.5 | TODO | Depends on 6.1-6.4 |
| 6 | A | 6.6 | TODO | Depends on 3.1, 8.1, 9.2 (hook) |
| 7 | C | 7.1 | DONE | stage-7/clock-sync merged to main; useClockSync.js + 5-min offset test pass |
| 7 | C | 7.2 | DONE | stage-7/socket-and-race-hook merged to main; socket.js + useRace.js + useRace.test.js pass |
| 7 | C | 7.3 | DONE | stage-7/countdown merged to main; Countdown.jsx + Countdown.test.jsx + lint pass |
| 7 | C | 7.4 | DONE | stage-7/track merged to main; Track.jsx (Framer Motion CSS transform) + Track.test.jsx pass |
| 7 | C | 7.5 | DONE | stage-7/results merged to main; Results.jsx + Recharts chart + Results.test.jsx pass |
| 7 | C | 7.6 | PARTIAL | stage-7/race-room merged to main; WaitingRoom + RaceRoom.jsx + test pass; awaiting E route mount & A live server |
<<<<<<< HEAD
| 7 | C | 7.7 | TODO | P2 bonus; depends on 7.6 |
| 8 | B | 8.1 | DONE | stage-8/anticheat-engine merged to main; pure 6-signal analyse + compression helpers |
| 8 | B | 8.2 | DONE | stage-8/anticheat-engine merged to main; anticheat.test.js (6/6) + lint pass |
| 8 | B | 8.3 | BLOCKED | Blocked on A Stage 6.6 (race.finalize.js); integration contract logged in REQUESTS.md; compression/checksum helpers ready |
| 8 | B | 8.4 | DONE | stage-8/replay-admin-flags merged; mounted in app.js per REQUESTS.md; replay & adminFlags tests (6/6) pass |
| 8 | B | 8.5 | PARTIAL | stage-8/cheatbot-loadtest merged to main; server/scripts/cheatbot.js ready; awaiting A Stage 2/6 live server |
| 8 | B | 8.6 | PARTIAL | stage-8/cheatbot-loadtest merged to main; loadtest/race.yml (50 racers, p95 < 150ms) ready; awaiting A Stage 2/6 live server |
=======
| 7 | C | 7.7 | DONE | stage-7/themes-and-sound merged to main; 4 themes, fontSize, Web Audio click + persistence test pass |
| 8 | B | 8.1 | TODO | Depends on Stage 3 |
| 8 | B | 8.2 | TODO | Depends on 8.1 |
| 8 | B | 8.3 | TODO | Depends on 6.6 (REQUESTS.md with A), 8.1 |
| 8 | B | 8.4 | TODO | Depends on 1.4, 8.3 |
| 8 | B | 8.5 | TODO | Depends on Stage 2, 6, 8.1 |
| 8 | B | 8.6 | TODO | Depends on Stage 2, 6 |
>>>>>>> stage-7/themes-and-sound
| 9 | D | 9.1 | DONE | stage-9/texts merged to main; texts.test.js (3/3) + lint pass |
| 9 | D | 9.2 | DONE | stage-9/stats-hook merged to main; stats.test.js (3/3) + lint pass |
| 9 | D | 9.3 | DONE | stage-9/profile-races merged to main; profileAndRaces.test.js (3/3) + lint pass |
| 9 | D | 9.4 | DONE | stage-9/leaderboard merged to main; leaderboard.test.js (3/3) + lint pass |
| 9 | D | 9.5 | DONE | stage-9/admin-api merged to main; admin.test.js (2/2) + lint pass; metrics provider ready for A |
| 9 | D | 9.6 | PARTIAL | seed.js + seedTexts.js + seed.test.js (2/2) merged; needs live MongoDB connectivity to run npm run seed |
| 10 | E | 10.1 | TODO | Depends on 5.1, 9.3 |
| 10 | E | 10.2 | TODO | Depends on 5.1, 9.4 |
| 10 | E | 10.3 | TODO | Depends on 5.1, 9.1 |
| 10 | E | 10.4 | TODO | Depends on 5.1, 8.4, 9.1, 9.5 |
| 10 | E | 10.5 | TODO | Depends on 5.5, 7.4, 8.4 |
| 10 | E | 10.6 | TODO | Depends on all P0/P1 features |
| 10 | E | 10.7 | TODO | Depends on 10.6 |
