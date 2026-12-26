# `@/core/fx` — sound, haptics, celebrations, small motion

**New here? Read [FEATURE_GUIDE.md](FEATURE_GUIDE.md) first: the quick start, and what everybody must know.**

Owner: fx. Playground: <http://127.0.0.1:5173/src/core/gamekit/dev/playground.html> (soundboard, bursts, haptics).

```ts
import { sfx, haptics, celebrate, floatText, shake, pulse, music, semitones, useReducedMotion } from '@/core/fx';

sfx.play('pop');
haptics.light();
celebrate('shells');
floatText('+5', buttonEl);
```

Rules that hold for everything here:

- **It never throws and never needs a guard.** No audio, no vibration, no DOM (unit tests, node): silent no-op.
- **It honours the device preferences** (`PREF.sound`, `PREF.music`, `PREF.haptics`, `PREF.reducedMotion` from
  `@/core/prefs`) and the system's reduced-motion setting. Do not check them yourself before calling.
- **Never** create an `AudioContext` or an `<audio>` element, or call `navigator.vibrate`, yourself.
- A cue is decoration: whatever it says must also be visible. iPhones do not vibrate, and phones are often muted.

## Sound: `sfx`

```ts
sfx.play(name: SfxName, options?: SfxOptions): void
sfx.tone(freq: number, seconds: number, options?: ToneOptions): void
sfx.noise(centreHz: number, seconds: number, options?: NoiseOptions): void   // a band of breath, surf, a brush
sfx.unlock(): Promise<boolean>          // true when sound can play; never rejects
sfx.names: readonly SfxName[]           // also exported as SFX_NAMES
sfx.enabled / sfx.ready / sfx.supported: boolean      // preference on / audible right now / WebAudio exists
sfx.volume: number                      // get / set, 0..1, remembered on this device
sfx.voices: number                      // sounding voices (diagnostics)
sfx.duration(name): number              // seconds
sfx.render(name, { pitch?, volume? }): Promise<AudioBuffer | null>     // offline render, for tests and meters
semitones(n: number): number            // semitones(12) === 2

interface SfxOptions  { volume?: number /* 0..1.5, default 1 */; pitch?: number /* 0.25..4, default 1 */; delay?: number /* s */ }
interface ToneOptions { type?: OscillatorType /* 'sine' */; volume?: number; attack?: number; slideTo?: number; delay?: number;
                        vibrato?: { hz: number; semitones: number }; tremolo?: { hz: number; depth: number /* 0..1 */ } }
interface NoiseOptions { q?: number /* 1; 0.3 airy … 10 whistle */; volume?: number; attack?: number; delay?: number }
```

| Preset | Use it for | | Preset | Use it for |
| --- | --- | --- | --- | --- |
| `tap` | key press, small button | | `flip` | card or tile turned over |
| `pop` | bubble, item appears, light catch | | `match` | things that belong together |
| `success` | correct answer, task done | | `combo` | chain step — raise `pitch` each step |
| `fail` | gentle "not quite" | | `error` | that cannot be done |
| `coin` | Shells earned | | `notify` | something arrived, your turn |
| `pearl` | Pearls earned | | `win` / `lose` | end of a game |
| `levelup` | Bond level, big unlock | | `tick` | countdown second |
| `whoosh` | sheet, swipe, fast move | | `splash` | water, otter dives in |
| `place` | piece set down | | `slide` | tile or slider moved |
| `dice` | dice shaken and thrown, 0.62 s | | | |

```ts
sfx.play('combo', { pitch: semitones(chain * 2) });        // climbs a whole tone per link
[0, 4, 7].forEach((n, i) => sfx.tone(440 * semitones(n), 0.18, { delay: i * 0.09 }));   // a tiny arpeggio
```

Behaviour:

- Browsers allow sound only after a gesture. The first tap or key press anywhere unlocks audio automatically;
  `sfx.unlock()` is only for when you need to know the outcome. Sounds requested before that are dropped, not queued.
- At most `MAX_VOICES` (10) sounds overlap; the oldest is faded out. The same preset within 28 ms plays once.
- Audio is suspended while the page is hidden.
- Do not play a sound every frame, or on every keystroke of a long text field.

## Music: `music`

A very quiet generative loop — no files. Off when either the sound or the music preference is off.

```ts
music.start(options?: { mood?: 'cove' | 'night' | 'play'; volume?: number; fadeIn?: number }): void   // idempotent
music.stop(fadeOutSeconds = 1.2): void
music.playing / music.wanted / music.enabled: boolean;   music.volume: number (get / set)

useEffect(() => { music.start({ mood: 'night' }); return () => music.stop(); }, []);
```

There is one loop for the whole app: the screen that starts it stops it.

## Long-running sound: `audioContext`, `musicBus`

For a soundscape that runs for minutes, build your own nodes on the app's one context:

```ts
audioContext(): AudioContext | null       // null where WebAudio is missing; call it from a tap
musicBus(): AudioNode | null              // connect here: follows the sound and music switches and the music volume

const ctx = audioContext();
const bus = musicBus();
if (ctx && bus) myOutputGain.connect(bus);
```

The context is shared: never `suspend()` or `close()` it — stop and disconnect your own nodes. It is suspended while the
page is hidden or sound is off, so follow `ctx.currentTime` (which stands still meanwhile), not wall-clock timers.
Stop `music` first if both could play. Everything else should stay with `sfx` and `music`.

## Haptics: `haptics`

Silent until the person has touched the page once: browsers refuse a vibration before that.

```ts
haptics.tap() | .light() | .medium() | .heavy() | .success() | .error()       // void
haptics.pattern(ms | [on, off, on, …]): boolean      // each part ≤ 400 ms, ≤ 12 parts; true when accepted
haptics.cancel(): void
haptics.supported / haptics.enabled: boolean
HAPTIC_PATTERNS                                       // the numbers behind the names
```

## Celebrations: `celebrate`

```ts
celebrate(kind: 'confetti' | 'shells' | 'pearls' | 'hearts' | 'stars', options?: CelebrateOptions): CelebrateHandle
clearCelebrations(): void                             // remove everything now

interface CelebrateOptions {
  origin?: Element | { x: number; y: number } | null; // viewport px; default: centre, a little below the middle
  style?: 'burst' | 'rain';                           // default 'burst'
  count?: number;                                     // ≤ 160; defaults: confetti 90, others 30–38
  power?: number;                                     // launch strength, default 1
  spread?: number;                                    // cone in degrees, default 110; 360 = all directions
  colors?: readonly string[];
  sound?: boolean | SfxName;                          // true = a fitting preset; default false
  haptic?: boolean;                                   // default false
  zIndex?: number;
}
interface CelebrateHandle { done: Promise<void>; stop(): void }
```

Drawn on one shared full-screen canvas that ignores touches and removes itself. With reduced motion it becomes a
still sprinkle that fades in and out. Save it for real moments — a small `origin` burst suits everyday wins:

```ts
celebrate('shells', { origin: buttonEl, count: 12, power: 0.7, sound: true });
```

## Floating text: `floatText`

```ts
floatText(text: string | number, target: Element | { x, y } | null, options?: {
  color?: string; size?: number /* 22 */; rise?: number /* 56 */; duration?: number /* 900 ms */; className?: string; zIndex?: number;
}): void
```

`target` points are viewport pixels. The default colour is the accent; for another token pass `color: 'var(--oh-shell)'`. From a canvas game: `floatText('+50', surface.toClient(x, y))`. It is hidden
from screen readers, so the new total must be on screen as well.

## Motion helpers

```ts
useReducedMotion(): boolean             // React hook, live
prefersReducedMotion(): boolean         // the same answer outside React
shake(el, { intensity?: 6, duration?: 320, axis?: 'x' | 'y' | 'both' }): void     // "no"
pulse(el, { scale?: 1.12, duration?: 260 }): void                                 // "look here"
```

`shake` and `pulse` add to any transform the element already has and turn into a brief dim with reduced motion.
For your own animations: when `useReducedMotion()` is true, keep fades, drop travel, scaling and looping movement.

## Adding sounds

There are no per-feature presets. Combine `sfx.play` with `pitch` / `volume` / `delay`, or build short motifs from
`sfx.tone`. If a sound is missing for a whole domain, file `docs/requests/<your-id>--sfx-<name>.md`.
