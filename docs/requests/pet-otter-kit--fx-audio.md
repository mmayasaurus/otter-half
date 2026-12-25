# Request: noise, tremolo and vibrato for short voices

- **From:** `pet-otter-kit` (the ten otter calls)
- **To:** `@/core/fx`
- **Blocking:** no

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

## What the kit does meanwhile

`src/kits/pet-otter-kit/calls.ts` builds every call from `sfx.tone`. Two tones a few hertz apart stand in for tremolo and
vibrato, and `hah` is a falling triangle with no breath in it. When the options exist, only the `RECIPES` table changes.
