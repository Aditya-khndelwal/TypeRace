# TypeRace Load Test (Stage 8.6)

Simulates **50 concurrent racers** across **7 public rooms** (`MAX_ROOM_SIZE=8`) sending `time:ping`, `room:quick`, and `race:keys` batches every 200 ms.

## Target SLO
- **p95 progress / emit latency:** `< 150 ms`
- **Max error rate:** `< 1%`

## Run
```bash
npx artillery run loadtest/race.yml
```
Save the terminal summary screenshot to `docs/loadtest-result.png` after running against the live server (once Stages 2 and 6 are merged).
