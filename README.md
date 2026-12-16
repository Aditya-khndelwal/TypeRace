# TypeRace — Multiplayer Typing Arena

A real-time multiplayer typing arena where up to 8 racers compete on the same paragraph with a server-synced countdown, live progress cars, server-verified WPM, ghost replays, and a 6-signal anti-cheat engine.

- **Live Frontend (Vercel):** https://typerace-client-xi.vercel.app
- **Live Backend (Render):** https://typerace-server-v68m.onrender.com

---

## Team

| Person | Stages | GitHub |
| --- | --- | --- |
| A · Abhay Verma | 2, 6 | [abv-v5](https://github.com/abv-v5) |
| B · abhishek14957 | 3, 8 | [abhishek14957](https://github.com/abhishek14957) |
| C · adityaanand25 | 4, 7 | [adityaanand25](https://github.com/adityaanand25) |
| D · Aditya Khandelwal | 1, 9 | [Aditya-khndelwal](https://github.com/Aditya-khndelwal) |
| E · Abhay Krishna Udainiya | 5, 10 | [lrklep](https://github.com/lrklep) |

## Links

- [Source repository](https://github.com/Aditya-khndelwal/TypeRace)
- [Architecture](docs/ARCHITECTURE.md), [REST collection](postman/TypeRace.postman_collection.json) and [Socket.io events](docs/SOCKET_EVENTS.md)
- [Deployment and smoke checks](docs/DEPLOYMENT.md), [demo script](docs/DEMO_SCRIPT.md) and [submission checklist](docs/SUBMISSION_CHECKLIST.md)

The hosted frontend, API and recorded demo links are pending.

## Features

- Public Quick Race and invite-only rooms for up to eight racers, with a server-synced countdown and live progress
- Server-verified typing results, four text modes, solo practice, and replays from stored keystroke events
- Daily, weekly and all-time leaderboards, racer profiles, speed and accuracy trends, and a personal key heatmap
- Community text submissions with admin approval and flag review with replay playback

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

Install Node.js 22 and create a Supabase project. Run [server/supabase/schema.sql](server/supabase/schema.sql) in the project's SQL Editor. Then run these PowerShell commands from the repository root.

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
npm ci
npm ci --prefix server
npm ci --prefix client
```

Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and a generated `JWT_SECRET` in `server/.env`. Keep the service role key on the backend, outside version control. For a separate demo database:

```powershell
npm run seed
npm run dev
```

Open [the app](http://localhost:5173) and [the API health endpoint](http://localhost:5000/api/v1/health). Use another browser profile for the second racer.

## Demo Credentials (from `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.com` | `Admin@123` |
| Racer | `racer@demo.com` | `Racer@123` |
| Guest | Use "Play as Guest" on `/login` | — |
| Racer (demo walkthrough) | `neha@example.com` | `Racer@123` |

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

## Verification

From the repository root:

```powershell
npm run lint
npm test
npm run build
```

Run the existing demo bot and load scenario on the isolated seeded environment described in the [demo script](docs/DEMO_SCRIPT.md) and [load-test guide](loadtest/README.md).

## Known limitations

- Personal practice ghosts use the racer’s best eligible run among the latest 50 races for the selected text. The API does not expose the stored all-time personal best by text yet.
- Home’s live racer counter and admin’s live metrics depend on backend integration. The app shows unavailable counts until the endpoints supply live data.
- Quick Race currently falls back to Quotes until the race page uses the mode selected on Home.
- Rooms live in one backend process. A server restart clears active races.
- The current practice endpoint verifies the score without persisting the run or updating personal bests.
