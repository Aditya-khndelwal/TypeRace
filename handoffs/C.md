Last updated: 2026-12-09 Author: adityaanand25 (C)
Done (task IDs): 4.1-4.5, 7.1-7.7. Addressed E's quick-race mode request on `stage-7/quick-route-mode`, merged to main in PR #2; `RaceRoom.test.jsx` covers valid, normalized, missing, and invalid mode query values. Live checks passed for CODE-mode solo matchmaking, two-player HINGLISH matchmaking, a verified Practice result, Text top-run ghost playback, and Tab+Enter restart.
In progress (branch, files, what is left): No C-owned code changes in progress. Live E2E found a backend seed/replay mismatch, recorded as an OPEN D request; remaining server, load-test, and deployment work is owned by other teammates.
Next task (exact, with task ID): Resume remaining live E2E after D repairs seeded top-run replay data and A/D close the metrics requests.
Gotchas / decisions made:
- Quick race mode comes from the `mode` query parameter; supported values are `QUOTE`, `CODE`, `HINGLISH`, and `NUMBERS`. Missing or invalid values default to `QUOTE`.
- The Supabase seed succeeded twice (10 users and 62 active texts each); `JWT_SECRET` is still pending for production.
- Practice verified successfully end-to-end: completed a run, confirmed the verified result, restarted with Tab+Enter, and loaded a seeded Text top-run ghost. The personal recent-run ghost was correctly empty for the selected text because no eligible racer run existed for that exact text.
- Seeded quote replay audit: 14 of 15 `top_run` records returned `REPLAY_NOT_FOUND`; the remaining replay loaded. `seed.js` only persists replay keys periodically while selecting `top_run` from all races, and the existing-seed guard may prevent repair on rerun. D owns the requested fix.
- Live metrics are blocked by existing requests: A must add `GET /rooms/metrics`; A and D must wire the realtime metrics provider. Home currently requests the missing endpoint and Admin live counters have a response-shape gap.
- Keep using Supabase HTTP API values in `SUPABASE_URL`; the session pooler URI is not consumed by this backend.
Waiting on (other stage / REQUESTS.md item): A (`GET /rooms/metrics`); A + D (realtime provider); D (personal-bests endpoint and seeded replay data); B (authenticated load-test); E (deployment URLs and demo video).
Next prompt to paste: "Create/merge stage-7/quick-route-mode, then continue remaining live E2E after D repairs seeded top-run replays and A/D close metrics requests. Keep changes within C-owned paths."
