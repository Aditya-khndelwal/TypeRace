Last updated: 2026-12-09 Author: adityaanand25 (C)
Done (task IDs): 4.1, 4.2, 4.3, 4.4 (4.5 PARTIAL — waiting on E to mount /typing-lab in App.jsx)
In progress (branch, files, what is left): none (Stage 4 merged to main)
Next task (exact, with task ID): 7.1 (hooks/useClockSync.js — 5 time:ping, RTT/offset median, serverNow())
Gotchas / decisions made:
- Batcher `seq` is 0-indexed (`0, 1, 2...`) to match server `batch.service.js` (`createTracker`).
- `useTyping` error-stop mode keeps cursorIndex frozen on wrong char and ignores further printable keys until `Backspace` clears the error, keeping client `keys` 100% aligned with `scoring.service.js`.
- `RaceTypingLab.jsx` is ready under `client/src/pages/RaceTypingLab.jsx` with a `REQUESTS.md` entry for E to mount `/typing-lab` in `App.jsx`.
Waiting on (other stage / REQUESTS.md item): E to mount `/typing-lab` in `client/src/App.jsx`; A's Stage 2/6 (will mock socket in Stage 7 until ready).
Next prompt to paste: "Follow the MASTER BUILD PROMPT in the attached PDF. Start at Section 2 (Operating Protocol). Identify me from TEAM.md or ask me, audit the repo, show what is DONE and what is LEFT for all 10 stages, then continue with the next unfinished task of MY two stages only."
