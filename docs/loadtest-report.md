# TypeRace 50-Racer Load Test Report

- **Date:** 2026-12-16
- **Command:** `node loadtest/run-loadtest.mjs` (against `http://localhost:5000`)
- **Result:** PASS

```text
=== TypeRace 50-Racer Load Test Report ===
Racers:      50
Rooms used:  7 (XLQ4RP, JDRT27, 4KLU6G, HMKYQY, AWYKMV, 7J243J, N2MGAN)
Samples:     550
p50 latency: 2.24 ms
p95 latency: 37.33 ms (SLO < 150 ms)
p99 latency: 44.8 ms
Errors:      0/50 (0%, SLO < 1%)
Duration:    17.5s
```
