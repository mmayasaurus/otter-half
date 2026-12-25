# Request: a shared audio context for continuous ambience

- **From:** `pet-calm-kit` (soundscapes: Swell, Drizzle)
- **To:** `@/core/fx`
- **Blocking:** no

## Need

Soundscapes are a node graph that runs for minutes: looping noise, filters, slow modulators, a look-ahead scheduler,
cross-fades and a stop-after envelope. `sfx` and `music` cannot express that, and `docs/api/fx.md` asks nobody to create
an `AudioContext`.

## Proposal

```ts
// @/core/fx
/** The app's one audio context, already unlocked by the first tap; null where WebAudio is missing. */
export function audioContext(): AudioContext | null;
```

Optionally a `musicBus(): AudioNode | null` that already honours `PREF.sound` and `PREF.music`.

## What the kit does meanwhile

`src/kits/pet-calm-kit/sound/engine.ts` creates one context of its own, only on the first tap on Play, suspends it when
nothing plays, and obeys `PREF.sound` and `PREF.music`. Cues already go through `sfx.tone` and `haptics`. When the export
exists only `ensureContext()` and `maybeSuspend()` in that file change (the kit must then not suspend a shared context).
