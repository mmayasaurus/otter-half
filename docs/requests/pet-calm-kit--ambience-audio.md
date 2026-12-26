# Request: a shared audio context for continuous ambience

- **From:** `pet-calm-kit` (soundscapes: Swell, Drizzle)
- **To:** `@/core/fx`
- **Status:** done. `audioContext()` and `musicBus()` exist, and `src/kits/pet-calm-kit/sound/engine.ts` uses them.

The kit no longer creates or suspends a context. It relies on two things staying true:

- `musicBus()` runs at a base gain of 0.5 (`MUSIC_BASE_GAIN`). The kit makes that up with `MUSIC_BUS_MAKEUP = 2` in
  `sound/gain.ts`. If the base gain changes, that constant has to change with it.
- `fx` suspends the context while the page is hidden and resumes it on return.
