# Submission checklist

| Deliverable | Evidence or remaining action |
| --- | --- |
| Shared GitHub repository and contributions | Public `main` reviewed at `dbaa5b0`. Person E’s GitHub identity is unfilled. Apply the patch on a feature branch and commit using Person E’s verified identity. |
| README, test credentials and local setup | Commands, seeded demo accounts, stack, architecture links and limitations are documented in the README. A clean startup with a seeded Supabase project remains to be checked. |
| Environment examples | Tracked client and server examples list the relevant variables. Supply secrets through local or hosted environment settings. |
| Frontend and backend delivery | Deployment configuration and smoke checks are in `DEPLOYMENT.md`. A verified frontend URL and API URL are still needed. |
| Demo video | The recording script is ready. Record the actual race, review, ban and guest flow. Add the shared video URL to the README. |
| Prompt log | `PROMPTS.md` contains the team’s implementation and verification decisions. |
| Load test | Team script exists. Record an actual 50-racer run, errors and measured p95 latency, and add its screenshot. |
| Cheat demo | Record the existing team demo on the isolated seeded instance. Show the stored flag and exclusion from the leaderboard. |
| REST and Socket.io documentation | Import the Postman collection and use the event table in `SOCKET_EVENTS.md`. |
| Person E verification | Client lint, 29 frontend tests and the Vite build passed. A live Supabase integration check is still open. The local browser preview was unreachable, so the 360 px browser check is still open. |

For the 360 px browser check, open Home, Login, Practice, profile, Leaderboard, text submission and Admin. Check that the page fits the viewport, that individual tables scroll inside their panels when needed, and that forms and controls remain usable with the keyboard.
