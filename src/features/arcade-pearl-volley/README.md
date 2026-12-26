# Pearl Volley

A pearl batted between two otters across a tide pool whose currents bend its path. First to seven, or one long rally
together. Spec: `docs/specs/arcade/arcade-pearl-volley.md`.

## What is built

All five modes: `sofa` and `rally` (one phone, two thumbs), `pebble` (the bot), `live` and `rally-live` (two phones).
Seat card, results, rewards, joint records, recent matches, five pearl looks and the how-to cards.

| Where | What |
|---|---|
| `logic/` | Pure rules on a fixed 1/60 s step. `volley.ts` a match on one phone, `court.ts` the shared score of a live one, `handoff.ts` who owns the pearl, `liveGame.ts` one phone's side of a live match, `tuning.ts` every number |
| `ui/drawCourt.ts` | The picture; `ui/CourtCanvas.tsx` joins it to thumbs, keys and sounds |
| `data/finish.ts` | Everything a finished match sets off; `plan()` is the pure part |
| `screens/` | Lobby, `LocalMatch` (no network needed), `LiveMatch` |

In a live match the session (`useLiveSession`) carries the score, holds and pauses. A second channel,
`arcade-pearl-volley.court-<mode>`, carries paddles and pearl legs. The phone a pearl travels toward is the only one
that decides whether it came back.

**Data.** `arcade-pearl-volley.matches` (newest 20), the shared setting `arcade-pearl-volley.look`, and the device
preferences `arcade-pearl-volley.howToSeen` and `arcade-pearl-volley.seat`.

**Development hook.** `window.__pearlVolley` with `snapshot()` and `autopilot(seat, 'perfect' | 'miss' | 'off')`, in
development builds only.

## Different from the spec

- The pearl is drawn here (`ui/drawPearl.ts`) and not with `drawToken('pearl')`, whose tile is square.
- The lobby has no head-to-head line of its own: `ArcadeLobby` already shows one.
- The 1.4 s between rallies includes the half second in which the last pearl drifts out, so one phone and two phones
  keep the same rhythm.
- The first run in Keep it up counts as a record from five returns on.
- With calm effects the result still waits half a second after the last pearl, without slow motion.

## Later

Best of three, drifting obstacles, a power current to call once a match, resuming an unfinished match, Pebble as a
third otter in Keep it up, court themes by season.
