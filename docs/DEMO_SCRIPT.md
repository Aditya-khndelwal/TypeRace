# TypeRace demo script

Target length is 3–5 minutes. Use a seeded, disposable demo database and four separate browser profiles. Use the real UI results and keep the recording away from secrets, deployment settings, and unrelated accounts.

| Time | Show on screen | Narration |
| --- | --- | --- |
| 0:00–0:35 | Sign in as `neha@example.com`, choose Quotes, then open a second window as a guest. | Registered racers can save results. Guests can join a race. Both use the same countdown and scoring rules. |
| 0:35–1:30 | Queue Neha and three other racers in Quick Race. Tile two windows and capture the countdown and cars moving. | Each client estimates server time. The typing text arrives at the start, and the cars move as the server processes keystroke batches. |
| 1:30–2:00 | Finish and open the results, then show the daily leaderboard and Neha’s profile. | The server rebuilds the typed text and scores WPM and accuracy. The reference case is second place at 68 WPM and 96.2% accuracy. Quote the actual result shown in the recording if it differs. |
| 2:00–2:35 | Create a private room, copy its link, and join it as a guest in a separate browser profile. Open Practice as Neha, choose a text with a recorded top run, select its ghost, and start typing. | The invite link opens the waiting room. The ghost advances using stored event timestamps, including corrections. A completed solo practice sends its raw key events to the scoring endpoint. |
| 2:35–3:25 | On the demo instance, run the existing project anti-cheat demo against an isolated room. Show the flagged result and its absence from the leaderboard. | The test run sends unusually fast and regular input. The server records the result and keeps it out of eligible rankings. |
| 3:25–4:30 | Sign in as the demo admin. Open the flagged race, play and scrub its replay, then confirm the flag and ban the disposable racer account. Submit a valid paragraph as another racer and approve it as admin. | Admins can inspect input before taking action. A submitted paragraph enters the pending queue and appears in the relevant mode after approval. |

Record the live app and publish the finished video link in the README. When setting up the demo, check that the selected text still has a replay and that the four race sessions use separate browser profiles. Open both public and private race routes before recording to confirm direct link routing.
