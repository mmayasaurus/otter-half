# Request: noise, tremolo and vibrato for short voices

- **From:** `pet-otter-kit` (the ten otter calls)
- **To:** `@/core/fx`
- **Blocking:** no
- **Status:** done. `@/core/fx` has `vibrato`, `tremolo` and `sfx.noise`, and `calls.ts` uses all three.

## Need

The spec for the otter calls uses filtered noise (`hah`), tremolo (`buzz`, `purr`) and vibrato (`coo`). `sfx.tone` has a
wave type, an attack and one slide, and `docs/api/fx.md` asks nobody to create an `AudioContext`.

## Proposal

```ts
// @/core/fx — two optional additions to ToneOptions, and one new call
interface ToneOptions {
  /** wobble of the pitch: `hz` times a second, `semitones` either way */
  vibrato?: { hz: number; semitones: number };
  /** wobble of the loudness: `hz` times a second, `depth` 0..1 */
  tremolo?: { hz: number; depth: number };
}
/** A short burst of band-passed noise on the same bus, with the same preference, unlock and voice limit as tone(). */
sfx.noise(centreHz: number, seconds: number, options?: { q?: number; volume?: number; attack?: number; delay?: number }): void
```

The shared context asked for in `pet-calm-kit--ambience-audio.md` would serve as well.
