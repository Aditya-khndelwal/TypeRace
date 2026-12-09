# Socket.io event reference

The client connects to the backend origin with `auth: { token }`. A guest sends a guest JWT. Room and race timing use server milliseconds.

| Direction | Event | Payload and behavior |
| --- | --- | --- |
| Client → server | `time:ping` | `{ t0 }`. Send five probes for the median clock offset. |
| Server → client | `time:pong` | `{ t0, serverNow }`. Calculate RTT and the offset from the echoed client send time. |
| Client → server | `room:quick` | `{ mode }`. Join a public waiting room for the specified mode. |
| Client → server | `room:join` | `{ code }`. Join an invite room or reconnect to a race during the grace interval. |
| Client → server | `room:leave` | Leave the current room. |
| Client → server | `room:start` | Start the countdown as the private room host. |
| Client → server | `room:kick` | `{ userId }`. Remove a racer as the host. |
| Client → server | `room:settings` | `{ mode?, maxPlayers? }`. Update settings while waiting as the host. |
| Server → client | `room:state` | Room code, mode, state, racer roster, host, capacity and countdown timing. |
| Server → client | `room:error` | User-facing room or race error. |
| Server → client | `race:start` | `{ raceId, text, startAt }`. Sent near the start time. |
| Client → server | `race:keys` | `{ raceId, seq, keys: [{ k, t }] }` with offsets since the start. Maximum 60 events per batch and 10 batches per second. |
| Client → server | `race:meta` | `{ raceId, type, t }` for `blur`, `focus`, and `paste`. |
| Server → client | `race:progress` | Changed lanes as `[{ userId, pos, wpm, done }]` at up to 10 Hz. |
| Server → client | `race:result` | Personal score and the room’s result list. Includes placement, WPM, accuracy, duration, verification and flag reasons when applicable. |

See the [architecture notes](ARCHITECTURE.md) for the room state machine and how these events feed server-side scoring.
