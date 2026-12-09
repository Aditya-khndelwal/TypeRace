# TypeRace — Multiplayer Typing Arena

A real-time multiplayer typing arena where up to 8 racers compete on the same paragraph with a server-synced countdown, live progress cars, server-verified WPM, ghost replays, and a 6-signal anti-cheat engine.

---

## Core Architecture & Security Rule
- **Never trust client WPM or progress:** The client streams raw keystroke batches (`race:keys`) every 200 ms. The server (`batch.service.js`, `scoring.service.js`, `anticheat.service.js`) rebuilds the typed text, computes gross/net WPM and accuracy, and runs plausibility checks.
- **Clock-offset sync:** Clients run 5 `time:ping` / `time:pong` probes (`offset = serverNow - (t0 + rtt / 2)`), keeping the median offset so countdowns (`startAt - offset`) are accurate even if the client clock is skewed.

---

## Tech Stack
- **Frontend (`client/`):** React 18 (Vite), Tailwind CSS, Zustand, Framer Motion, Recharts, `socket.io-client`, React Router v7
- **Backend (`server/`):** Node.js, Express, Socket.io, Supabase (`@supabase/supabase-js` + Postgres), `zod`, `helmet`, `cors`, `express-rate-limit`, `bcrypt`, `jsonwebtoken`, `node-cron`
- **Load Testing (`loadtest/`):** Artillery (`socket.io` scenario for 50 racers / 7 rooms)

---

## Quick Start

### 1. Environment Setup
Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `JWT_SECRET` in `server/.env`, then run `server/supabase/schema.sql` in the Supabase SQL Editor.

### 2. Install & Seed
```bash
cd server && npm install && npm run seed
cd ../client && npm install
```

### 3. Run Development Servers
```bash
# Terminal 1 (Server on :5000)
cd server && npm run dev

# Terminal 2 (Client on :5173)
cd client && npm run dev
```

### Demo Credentials (from `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.com` | `Admin@123` |
| Racer | `racer@demo.com` | `Racer@123` |
| Guest | Use "Play as Guest" on `/login` | — |

---

## Anti-Cheat Thresholds (`server/src/services/anticheat.service.js`)
A run is **flagged** if any **hard flag** fires OR the total weighted score is **`>= 0.8`**:

| Signal | Rule | Weight |
|---|---|---|
| `SPEED_CEILING` | `netWpm > SPEED_CEILING_WPM` (default `220`) or any 2s window > 300 WPM | Hard flag |
| `PASTE` | Client reports `paste` meta event or > 20 chars share an identical timestamp | Hard flag |
| `LOW_VARIANCE` | Inter-key interval std-dev < 12 ms over 50+ keys | `0.6` |
| `SEQ_GAP` | Missing or reordered batch sequence numbers | `0.5` |
| `BLUR` | Tab lost focus (`blur`) while keystrokes continued before `focus` | `0.4` |
| `IMPOSSIBLE_FIRST_KEY` | First keystroke `< 120 ms` after race start | `0.3` |

Flagged results are saved for audit, shown to the racer, and **excluded from leaderboards** until an admin dismisses the flag (`PATCH /api/v1/admin/flags/:id`).

---

## Socket.io Events
| Direction | Event | Payload / Purpose |
|---|---|---|
| `C -> S` | `time:ping` | `{ t0 }` -> server replies `time:pong { t0, serverNow }` |
| `C -> S` | `room:quick` | `{ mode }` join/create public room (starts at 10 s; lone racer gets ghost) |
| `C -> S` | `room:join` | `{ code }` join or rejoin private/active room (15 s disconnect grace) |
| `C -> S` | `room:start` / `room:kick` / `room:settings` / `room:leave` | Host controls & room exit |
| `S -> C` | `room:state` | `{ code, racers[], status, startAt, textId, hostId, mode, maxPlayers }` |
| `S -> C` | `race:start` | `{ raceId, text, startAt }` emitted ~400 ms before `startAt` |
| `C -> S` | `race:keys` | `{ raceId, seq, keys: [{ k, t }] }` (max 60 keys/batch, 10 batches/s) |
| `C -> S` | `race:meta` | `{ raceId, type: 'blur' \| 'focus' \| 'paste', t }` |
| `S -> C` | `race:progress` | `[{ userId, pos, wpm, done }]` at 10 Hz for changed racers |
| `S -> C` | `race:result` | `{ place, netWpm, acc, timeMs, flagged, reasons[], verified, series[], results[] }` |

---

## Verification, Load Test & Cheatbot
```bash
# Server lint & tests
cd server && npm run lint && npm test

# Client lint, tests & production build
cd client && npm run lint && npm test -- --run && npm run build

# 400 WPM Anti-Cheat Demo Bot
node server/scripts/cheatbot.js

# Artillery Load Test (50 racers / 7 rooms)
npx artillery run loadtest/race.yml
```
