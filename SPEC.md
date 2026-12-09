# TypeRace — Technical Specification (PS 03)

> Condensed from Sections 3–9 of the TypeRace Master Build Prompt & Problem Statement 03.
> **Rule:** Do not deviate from Section 4 contracts. Cross-owner changes must be requested in `handoffs/REQUESTS.md`.

---

## 1. Product Spec & Stack
TypeRace is a multiplayer typing arena: up to 8 racers per room, one paragraph, one synced countdown, live progress cars, server-verified WPM, ghost replays, 4 text modes (`QUOTE`, `CODE`, `HINGLISH`, `NUMBERS`), daily/weekly/all-time leaderboards, and a server-side anti-cheat.

**Core rule:** The client sends keystroke events, **never** a WPM or progress number. The server rebuilds typed text, computes WPM/accuracy, and runs plausibility checks.

- **Frontend:** React (Vite), Tailwind CSS, Zustand, Framer Motion, Recharts, `socket.io-client`
- **Backend:** Node.js, Express, Socket.io, Mongoose, `zod`, `helmet`, `cors`, `express-mongo-sanitize`, `express-rate-limit`, `bcrypt`, `jsonwebtoken`, `node-cron`
- **Database:** MongoDB Atlas (Redis optional bonus for room state)
- **Load test:** Artillery (socket.io) or k6

### Roles & Permissions
| Action | Admin | Racer | Guest |
|---|---|---|---|
| Quick race (public room) | - | yes | yes |
| Create private room | - | yes | no |
| Join private room | - | yes | yes |
| Start race early | - | host only | no |
| Practice and ghost races | - | yes | no |
| Appear on leaderboard | - | yes (unflagged) | no |
| Submit a text | - | yes | no |
| Approve / disable texts | yes | - | - |
| Review flags / ban users | yes | - | - |

### Priorities
- **P0 (mandatory):** AUTH-1, ROOM-1, ROOM-2, RACE-1..5, CHEAT-1, TXT-1, STAT-1, LB-1
- **P1:** CHEAT-2, STAT-2 (heatmap), GHOST-1, PRAC-1, PERF-1
- **P2 (bonus):** THEME-1, TOUR-1, Redis room state

---

## 2. Formulas, Reference Case & Anti-Cheat

### Formulas (implement exactly)
```js
minutes     = finishT / 60000                       // finishT = ms since startAt
grossWpm    = (typedChars / 5) / minutes
netWpm      = max(0, grossWpm - uncorrectedErrors / minutes)
accuracy    = correctKeystrokes / totalKeystrokes * 100 // Backspace not counted; corrected errors still count as errors
offset      = serverNow - (t0 + rtt / 2)            // median of 5 pings
clientStart = startAt - offset
```

**Reference test case (must pass):**
- Text length `230`, `239` character keystrokes (`230` correct + `9` wrong later corrected), time `40.6 s`
- Expected: `grossWpm = 67.98` -> `netWpm = 68`, `accuracy = 96.2%`, `uncorrectedErrors = 0`

### Anti-Cheat Signals (server)
Flag if **any hard flag fires** OR **weighted score >= 0.8**:

| Signal | Rule | Weight |
|---|---|---|
| `SPEED_CEILING` | `netWpm > SPEED_CEILING_WPM` (220), or any 2-second window > 300 WPM | Hard flag |
| `LOW_VARIANCE` | Std-dev of inter-key intervals < 12 ms over 50+ keys | 0.6 |
| `PASTE` | Client reports paste event, or > 20 chars arrive with identical timestamps | Hard flag |
| `BLUR` | Tab lost focus during race while progress kept increasing | 0.4 |
| `IMPOSSIBLE_FIRST_KEY` | First key < 120 ms after start | 0.3 |
| `SEQ_GAP` | Missing or reordered batch sequence numbers | 0.5 |

Flagged results are saved, shown to the racer, and **hidden from leaderboards** until an admin dismisses the flag. Thresholds must be documented in `README.md` and read from env where noted.

### Edge Cases & Room State Machine
- **Disconnect mid-race:** Show `"disconnected"`; can rejoin within 15 s and continue; else DNF.
- **One racer in public room after 10 s:** Start anyway with a ghost of the text's top run as opponent.
- **Client clock 5 min wrong:** Countdown still correct (offset-based).
- **Batch late / out of order:** Reorder by `seq`; reject duplicates; final result waits up to 2 s for missing batches.
- **Hinglish / Unicode text:** Normalise to NFC; reject characters not on a standard keyboard at submission.
- **Guest finishes 1st:** Shown in results, not stored on leaderboards; prompt to sign up.
- **Host leaves private room:** Host passes to the longest-present racer.

| From | To | Trigger |
|---|---|---|
| `WAITING` | `COUNTDOWN` | 2+ racers and 10 s passed, or room full, or host starts |
| `COUNTDOWN` | `RUNNING` | `startAt` reached (server time); 5 s countdown |
| `RUNNING` | `FINISHED` | All finished/DNF, or 120 s after first finisher |
| `FINISHED` | `WAITING` | After 8 s results screen the room resets for next race |

---

## 3. Contracts Between Stages

### 3.1 REST API (base `/api/v1`)
- **Success:** `{ success: true, data, message? }`
- **Error:** `{ success: false, error: { code, message, details? } }`
- **Codes:** `200`, `201`, `400`, `401`, `403`, `404`, `409`, `429`, `500`
- **Lists:** `?page&limit&sort&search` -> `{ items, page, limit, total, totalPages }`
- **Auth:** `Authorization: Bearer <accessToken>`

| Method | Endpoint | Access | Owner |
|---|---|---|---|
| `POST` | `/auth/register`, `/auth/login`, `/auth/guest` | Public | D (1) |
| `POST` | `/rooms` (create private room -> `{code}`) | Racer | A (2) |
| `GET` | `/rooms/:code` | Auth | A (2) |
| `POST` | `/practice/result` (`{textId, keys}` -> server `computeResult`) | Racer | B (3) |
| `GET` | `/races/:id` | Public | D (9) |
| `GET` | `/races/:id/replay/:userId` | Racer/Admin | B (8) |
| `GET` | `/users/:username/stats` | Public | D (9) |
| `GET` | `/users/me/weak-keys` | Racer | D (9) |
| `GET` | `/leaderboard?period=daily\|weekly\|alltime&mode=` | Public | D (9) |
| `GET` / `POST` | `/texts` (active by mode / submit, `PENDING`) | Racer | D (9) |
| `GET` / `PATCH` | `/admin/texts[/:id]` | Admin | D (9) |
| `GET` / `PATCH` | `/admin/flags[/:id]` (confirm -> optional ban, dismiss) | Admin | B (8) |
| `GET` / `PATCH` | `/admin/users[/:id]` (ban/unban) | Admin | D (9) |
| `GET` | `/admin/metrics` (live rooms, sockets, latency) | Admin | D (9) |

### 3.2 Socket.io Events (handshake auth with JWT or guest token)
| Dir | Event | Payload / Meaning |
|---|---|---|
| `C>S` | `time:ping` | `{ t0 }` -> `S` replies `time:pong { t0, serverNow }`. Client does 5 pings, keeps median offset |
| `C>S` | `room:quick` | `{ mode }` join/create public room (max 8; wait up to 10 s or until full) |
| `C>S` | `room:join` | `{ code }` join private room |
| `C>S` | `room:start` / `room:kick` / `room:settings` / `room:leave` | Host controls `{ mode, maxPlayers }`, `{ userId }`. Documented in README |
| `S>C` | `room:state` | `{ code, racers[], status, startAt (server ms), textId, hostId }` (never text body before `race:start`) |
| `S>C` | `race:start` | `{ raceId, text, startAt }`. Sent ~400 ms before `startAt`; client reveals text at `startAt - offset` |
| `C>S` | `race:keys` | `{ raceId, seq, keys:[{k:'a',t:1532},{k:'Backspace',t:1610}] }` every 200 ms; max 60 keys/batch; max 10 batches/s |
| `C>S` | `race:meta` | `{ raceId, type:'blur'\|'focus'\|'paste', t }` integrity events |
| `S>C` | `race:progress` | `[{ userId, pos, wpm, done }]` at 10 Hz, only changed racers. `pos` derived server-side |
| `S>C` | `race:result` | `{ place, netWpm, acc, timeMs, flagged, reasons[], verified:true, series[] }` per racer |

### 3.3 Internal Module Contracts
- `scoring.service.js`: `computeResult(text, keys) -> { typedChars, correctKeystrokes, totalKeystrokes, uncorrectedErrors, finishT, grossWpm, netWpm, accuracy, series[], keyStats{} }`
- `batch.service.js`: `createTracker(text) -> { ingest(batch) -> {accepted,rejected}, position(), isDone(), allKeys(), seqGaps, flushPending(timeoutMs) }`
- `anticheat.service.js`: `analyse(keys, result, meta) -> { flagged, reasons[], score }` (pure function)
- `race.finalize.js` (A): `finalizeRace(room, race)` -> calls `computeResult`, `analyse`, persists `races` doc, `keystrokes`, `flags`, and D's `stats.service.applyRace()`
- `text.service.js` (D): `getRandomText(mode) -> text doc`; `getTopRun(textId) -> { keys, wpm, userId }`

### 3.4 Data Model (MongoDB Collections)
1. `users`: `username` (unique), `email`, `passwordHash`, `role` (`RACER|ADMIN`), `isBanned`, `settings{theme,sound}`, `stats{races,avgWpm,bestWpm,avgAcc}`
2. `texts`: `body`, `mode` (`QUOTE|CODE|HINGLISH|NUMBERS`), `source`, `length`, `difficulty`, `status` (`PENDING|ACTIVE|DISABLED`), `submittedBy`, `timesRaced`, `topRun{userId,wpm,raceId}`
3. `rooms`: `code` (unique), `type` (`PUBLIC|PRIVATE`), `hostId`, `mode`, `maxPlayers`, `status`, `currentRaceId` (live state in memory; private rooms persisted)
4. `races`: `roomId`, `textId`, `startAt`, `endedAt`, `participants[{userId|guestName, place, netWpm, grossWpm, acc, timeMs, dnf, flagged, reasons[]}]`. Index `{ "participants.userId": 1, startAt: -1 }`
5. `keystrokes`: `raceId`, `userId`, `keys` (compressed `[charCode, tMs]`), `checksum`; TTL 30 days except personal bests
6. `personalbests`: `userId`, `textId`, `netWpm`, `raceId`; unique `{ userId: 1, textId: 1 }`
7. `keystats`: `userId`, `key`, `presses`, `errors` (upsert with `$inc` after each race)
8. `flags`: `raceId`, `userId`, `reasons[]`, `scores{}`, `status` (`OPEN|CONFIRMED|DISMISSED`), `reviewedBy`

---

## 4. UI / UX Design System
| Token | Hex | Use |
|---|---|---|
| Background | `#0F1115` | App shell |
| Surface | `#1A1D24` | Cards |
| Correct | `#E8EAF0` | Typed correctly |
| Pending | `#5B6170` | Not yet typed |
| Error | `#F43F5E` | Wrong chars (underlined + red) |
| Accent | `#FACC15` | Caret, buttons, 1st place |

- **Typing area:** Monospace 22–26 px, 3 visible lines, auto-scroll, smooth caret, error-stop mode.
- **Race track:** One lane per racer, own lane highlighted, finish flag, CSS transform animations only, translucent car for ghost.
- **Countdown:** Full-screen 3-2-1-GO driven by server time; auto-focus input at GO.
- **Results:** Medals, WPM, accuracy, flagged & `"verified"` badges, WPM-per-second Recharts line chart, confetti on PB.
- **Performance & States:** Zero input lag; per-character memoised spans; loading/empty/error/success states on all data screens; responsive at `360px`, tablet, desktop; `Tab+Enter` instant restart in practice; high-contrast, adjustable font size, no flashing.

---

## 5. Security, Seed Data & Deliverables

### Security Checklist & `server/.env.example`
- `bcrypt` password hashing, JWT access token, short-lived limited guest tokens (no leaderboard, no text submission).
- Server validates every body with `zod`; central error middleware (no stack traces); `helmet`, `cors`, `express-mongo-sanitize`, rate limit on `/auth`.
- Socket handshake auth; per-socket limit 10 `race:keys` batches/s, max 60 keys/batch, whitelist key names. Never send text before `race:start`.
- Role middleware on all admin routes; banned users cannot log in or connect.
- Env vars (`server/.env.example`): `PORT=5000`, `MONGO_URI=`, `JWT_SECRET=change_me`, `CLIENT_URL=http://localhost:5173`, `REDIS_URL=`, `MAX_ROOM_SIZE=8`, `SPEED_CEILING_WPM=220`.

### Seed Data (`npm run seed`, idempotent)
- `admin@demo.com` / `Admin@123` (`ADMIN`), `racer@demo.com` / `Racer@123` (`RACER`), `8+` users total.
- `60+` texts across all 4 modes (public-domain quotes, own code snippets, own Hinglish sentences; no copyrighted lyrics/books); submission rules: 80–400 chars, NFC normalized, standard keyboard characters only.
- `150+` past races with keystrokes and personal bests, and `2` `OPEN` flags.

### Final Deliverables & Rubric (100 + 10 bonus)
- Public GitHub repo with every member in commit history, exam-template `README.md`, commented `server/.env.example`, live deployment, 3–5 min demo video (Neha walkthrough), test credentials, `PROMPTS.md` (10–20 key prompts), load test (`50` racers / `7` rooms, `p95 < 150 ms` + screenshot), `400 WPM` cheatbot demo, Postman collection + socket event table.
- **Rubric:** Rooms & matchmaking (12) | Synced race (15) | Server-verified scoring (15) | Anti-cheat (13) | Typing UX (10) | Stats & leaderboards (10) | Performance (7) | Code, deploy, docs (6) | Viva & `PROMPTS.md` (12) | Bonus (+10: ghosts, tournaments, themes, Redis).
