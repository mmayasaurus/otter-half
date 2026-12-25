# meta-demo-live

Two tiny, complete examples for `@/core/live` (reference: `docs/api/live.md`). Hidden: open `/f/meta-demo-live`.

- **Tap Race** (`/race`, `RaceScreen.tsx`, rules in `tapRace.ts`) — `useLiveSession` with `reduce`, `result` and
  prediction, `LiveLobby`, `ReconnectOverlay`, solo and rematch.
- **Same Wavelength** (`/wave`, `WaveScreen.tsx`, rules in `wavelength.ts`) — `useRoom` for rounds and score,
  `useSealedRound` for "both pick, then reveal", a "your turn" notice cleared on reveal.

`e2e.play.mjs` plays both on two phones, with both phones reloading mid-race and one reloading mid-round.

Deliberately left out because this is a demo: Shells, stats and activity posts.
