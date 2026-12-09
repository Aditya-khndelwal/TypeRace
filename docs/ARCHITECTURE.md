# TypeRace Architecture & Contracts

## Room State Machine (`server/src/realtime/race.lifecycle.js`)
1. `WAITING` -> `COUNTDOWN`: triggered when 2+ racers wait 10 s, 1 racer in a `PUBLIC` room waits 10 s (spawns Ghost opponent), room reaches `maxPlayers`, or host emits `room:start`.
2. `COUNTDOWN` -> `RUNNING`: 5 s server-timed countdown; `race:start` is emitted ~400 ms before `startAt`.
3. `RUNNING` -> `FINISHED`: triggered when all human racers finish/DNF or 120 s after the first finisher.
4. `FINISHED` -> `WAITING`: after 8 s results display, room resets for the next race.

## Finalization Pipeline (`server/src/services/race.finalize.js`)
1. Flush late keystroke batches up to 2 s (`tracker.flushPending`).
2. Replay keystrokes against target text (`computeResult`) for `grossWpm`, `netWpm`, `accuracy`, `series[]`, `keyStats{}`.
3. Run 6-signal anti-cheat (`analyse`) using keystroke timings, `race:meta` events, and `seqGaps`.
4. Persist `Race`, `Keystroke` (compressed + SHA-256 checksum, 30-day TTL unless PB), `Flag` (if flagged), and update `User.stats`, `PersonalBest`, `KeyStat`, and `Text.topRun` via `stats.service.applyRace`.
