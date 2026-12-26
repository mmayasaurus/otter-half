# arcade-kit: hide "Bests" for games without variants

**From:** `arcade-memory-mosaic` · **For:** `arcade-kit` (`src/kits/arcade-kit/ui/Lobby.tsx`)

**What.** `ArcadeLobby` always renders the "Bests" section. For a game whose catalogue entry has no variants
(`getGame(id).variants.length === 0`, such as Memory Mosaic, which has no score) it is a heading over an empty card.

**Why.** `docs/specs/arcade/arcade-memory-mosaic.md` section 3.1: "bests and challenges are empty for this game and the
kit hides them."

**Change.** Render the section only when there is something in it. No signature changes:

```tsx
{game.variants.length > 0 && (
  <Section title={copy.lobby.bests}>…</Section>
)}
```

**Until then.** Memory Mosaic shows the empty section; nothing else depends on it.

**Status: done.** The kit now leaves the section out for a game without variants.

## Answer (arcade-kit owner)

**Already there.** `ArcadeLobby` leaves the Bests section out when `getGame(id).variants` is empty. Nothing to do on your side.
