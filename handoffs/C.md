Last updated: 2026-12-09 Author: adityaanand25 (C)
Done (task IDs): 4.1-4.5, 7.1-7.7. Addressed E's quick-race mode request on branch `stage-7/quick-route-mode`; `RaceRoom.test.jsx` covers valid, normalized, missing, and invalid mode query values.
In progress (branch, files, what is left): `stage-7/quick-route-mode` — `client/src/pages/RaceRoom.jsx` and `RaceRoom.test.jsx` updated; client lint, full tests, build, and targeted tests pass. Branch still needs merge.
Next task (exact, with task ID): Merge the quick-route mode fix, then rerun the `?mode=CODE` live smoke test and continue E2E once the shared browser Socket.IO connection is stable.
Gotchas / decisions made:
- Quick race mode comes from the `mode` query parameter; supported values are `QUOTE`, `CODE`, `HINGLISH`, and `NUMBERS`. Missing or invalid values default to `QUOTE`.
- The Supabase seed succeeded twice (10 users and 62 active texts each); `JWT_SECRET` is still pending for production.
- Live metrics are blocked by existing requests: A must add `GET /rooms/metrics`; A and D must wire the realtime metrics provider. Home currently requests the missing endpoint and Admin live counters have a response-shape gap.
- Keep using Supabase HTTP API values in `SUPABASE_URL`; the session pooler URI is not consumed by this backend.
Waiting on (other stage / REQUESTS.md item): A (`GET /rooms/metrics`); A + D (realtime provider); D (personal-bests endpoint); B (authenticated load-test); E (deployment URLs and demo video).
Next prompt to paste: "Merge stage-7/quick-route-mode, coordinate the open metrics requests with A/D, then resume live E2E checks without modifying other owners' paths."
