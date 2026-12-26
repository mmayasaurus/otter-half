# Calm Kit

The quiet machinery under every slow moment in the Cove: a breath pacer, honest timers, synthesized ambience, step
decks, calm cues and the one shared caution. It decides nothing about rewards: it hands your feature a summary, and you
log it.

```ts
import { BreathPacer, getPattern, toCare, useSession, takeLeftover, SoundscapeBar, StepDeck, SafetyNote } from '@/kits/pet-calm-kit';
```

- See everything: <http://127.0.0.1:5173/src/kits/pet-calm-kit/dev/demo.html>
  (`?view=pacer|sound|steps|notes`, `&pattern=`, `&seconds=`, `&gentler=1`, `&skipHolds=1`, `&controls=full|minimal|none`,
  `&startAt=<ms>`, `&echo=1`, `&theme=light|dark`). In the app: `loadCalmKitDemo()`.
- Two-phone run: `node scripts/play.mjs pet-calm-kit`. Checks: `node scripts/check.mjs pet-calm-kit`.

## Breathing

```tsx
// Alone. The person taps Begin (that tap also unlocks sound).
<BreathPacer
  pattern={getPattern('even-tide')}
  seconds={60}
  resumeKey="pet-calm.breath"
  onDone={(s) => {
    const care = toCare(s, { kind: 'breath', source: 'pet-calm', refId: s.patternId, together: s.duet });
    if (care) void logCare(care); // logCare comes from pet-cove-kit
  }}
/>

// Live duet: both phones get the same plan. They agree because the breath is a pure function of `now()`.
const plan: BreathPlan = { patternId: 'even-tide', seconds: 60, gentler: false, skipHolds: false, startAt: now() + 5000 };
<BreathPacer pattern={getPattern(plan.patternId)} seconds={plan.seconds} gentler={plan.gentler} skipHolds={plan.skipHolds}
  startAt={plan.startAt} otters={[me.id, partner.id]} onDone={finish} />

// Beside a soft echo: `echo` may change while it runs, and the drawing cross-fades.
<BreathPacer pattern={p} seconds={60} otters={[me.id, partner.id]} echo={partnerIsHere ? [] : [partner.id]} onDone={finish} />
```

| `BreathPacerProps` | |
|---|---|
| `pattern`, `seconds` | Required. The real length is `planBreath(...).totalMs`: whole breaths only. |
| `gentler?`, `skipHolds?` | Starting pace. A changed prop is applied to a running solo session. |
| `startAt?` | Present = live duet: countdown, no pause, no pace switch, "Step out" instead of Pause. |
| `otters?`, `echo?` | One or two member ids, the first is drawn left. `echo` is a subset of `otters`. |
| `cues?`, `onCuesChange?` | Controlled `{ sound, haptics, words }`. Omit to use this phone's saved choice. |
| `onPaceChange?(pace)` | From the cue sheet. For a pattern without holds, `skipHolds` comes back as you passed it: safe to save. |
| `controls?` | `'full'` (default), `'minimal'` (no cue sheet), `'none'` (starts by itself, silent until a tap anywhere on the page). |
| `keepAwake?`, `countAfterSec?`, `resumeKey?` | Defaults `true`, `30`, none. |
| `onProgress?(frame)` | At most 4 a second, only while breathing. |
| `onDone(summary)` | Exactly once per pacer: finished, "Finish here", "Step out", or unmounted while under way. |

It fills its parent and wants a height: give it a flex column or `h-full`; about 500 px reads well. In a tight box (a
short phone, very large text) the scene shrinks first, then the scene and words scroll together, kept at the words while
breathing; the buttons always stay on screen. In a parent that grows with its content the scene is 200 to 320 px high,
by the height of the phone. Begin, Pause and Resume share one spot, so a second tap within 500 ms presses nothing.

The end frame stays up until you replace the pacer. A different `pattern` or `startAt` starts over; use `key` to restart
the same one. `seconds` is only read again while it is waiting for Begin.

`BreathSummary`: `{ seconds, cycles, completed, counted, minutes, patternId, gentler, skipHolds, duet }`.

Pure functions, safe in tests and on the lock-step of two phones:

- `PATTERNS`, `DEFAULT_PATTERN_ID`, `BREATH_LENGTHS`, `getPattern(id)`, `patternsFor(intent)`, `lengthsFor(pattern)`
- `effectivePhases(p, pace?)`, `cycleMs(p, pace?)`, `planBreath(plan) → { cycles, cycleMs, totalMs }`
- `breathClock(p, { gentler?, skipHolds?, cycles? }) → (elapsedMs) => BreathFrame`
- `closingLine('full' | 'early' | 'duet', seed)`: seed a duet with `startAt` and both phones show the same line
- `BASIS_LABEL`, `BASIS_LEGEND`, `PHASE_WORDS`, `CLOSING_LINES`

`<BasisChip pattern expanded? />` shows how well studied a pattern is. Show it wherever a pattern is offered.

## Sessions

```tsx
const session = useSession({
  plannedSec: 25 * 60,          // 0 = open-ended
  whenHidden: 'continue',       // 'pause' for things done while looking at the screen
  keepAwake: false,
  resumeKey: 'pet-calm.focus',
  onFinish: (s) => save(s),     // exactly once per start()
});
session.start(); session.pause(); session.resume(); session.stop();
session.state;                  // 'idle' | 'running' | 'paused' | 'done'
session.elapsedSec; session.remainingSec; session.progress; session.elapsedMs();

// Once, when your screen opens: what a killed page had already done.
useEffect(() => { const s = takeLeftover('pet-calm.focus'); if (s) save(s); }, []);
```

Time comes from timestamps, never from counted ticks, so a phone that slept is right the moment it looks again.
`SessionSummary`: `{ elapsedSec, plannedSec, completed, counted, minutes, endedBy, startedAt, endedAt }`, with `endedBy`
`'finished' | 'stopped' | 'left' | 'recovered'`. Records can be used without React: `startRecord`, `pauseRecord`,
`resumeRecord`, `stopRecord`, `recordElapsedMs`, `summarise`. `toCare(summary, { kind, source, refId?, together? })`
returns the `logCare` input, or `null` when the session does not count: then log nothing and say nothing.
`useWakeLock(active) → { supported, held }`.

The name clashes with the app session: `import { useSession as useCalmSession } from '@/kits/pet-calm-kit'`.

## Sound

```tsx
<SoundscapeBar />                                   // picker, volume, stop-after
<SoundscapeBar compact only={['swell']} defaultId="swell" />
const { status, playing, stopAfterSec, play, stop, setVolume, setStopAfter, setLayer } = useSoundscape();
<Button onClick={() => play('drizzle', { stopAfterSec: 900 })}>Rain</Button>   // must run inside a tap
```

`SOUNDSCAPES` holds the built ones: `swell` and `drizzle`. One plays at a time, everywhere in the app. It stops about
3.5 s after the last mounted `SoundscapeBar` or `useSoundscape()` is gone. `status`: `idle`, `starting`, `playing`,
`fading`, `blocked` (the phone wants a tap, or a call took the audio), `muted` (Sound or Music is off in Settings). Web audio stops when the screen
locks: never promise all-night sound.

`stopAfterSec` is the stop-after in force (`null` = until stopped), and every bar marks it. A length passed to `play` lasts
as long as that listening does. `setStopAfter(sec)` saves the person's choice. A screen that needs another value for a
while borrows it instead:

```tsx
useEffect(() => {
  if (!focusing) return;
  const before = stopAfterSec;
  setStopAfter(null, { remember: false });                 // the saved choice stays as it was
  return () => setStopAfter(before, { remember: false });
}, [focusing]);
```

If the page dies in between, or the last control goes away, the saved choice is back by itself. `only` limits what a bar
offers; a sound that is already playing is always named for what it is.

`calmCue('in' | 'top-up' | 'hold' | 'out' | 'tick' | 'done', { sound?, haptics?, volume? })` plays one chime and buzz.

## Steps and safety

```tsx
<StepDeck
  steps={[
    { id: 'paws', title: 'Paws', body: 'Press your palms together…',
      timeline: [{ label: 'Squeeze', seconds: 5, cue: 'in' }, { label: 'Let go', seconds: 15, cue: 'out' }],
      alt: { label: 'One hand', body: 'Curl one hand…' } },
    { id: 'look', title: 'Three things', body: 'Find three things…' },
  ]}
  safety="stretch"
  onDone={(s) => save(s)}        // SessionSummary + stepsDone, stepsSkipped
  onExit={() => navigate('/f/pet-calm')}
/>
<StepCard title="Wash" body="Warm water." seconds={15} autoAdvance onNext={next} onSkip={skip} />
<SafetyNote kind="breath" compact />   // 'breath' | 'stretch' | 'general'
```

`onDone` fires once: last card passed (`finished`), "Finish here" (`stopped`, then `onExit`), or unmounted (`left`). "Finish
here" only shows when you pass `onExit`. The timer is an offer: Next always works. `step` in `StepCard` is `{ index, total }`
with a 0-based index. The buttons stick to the bottom of the screen while a long card scrolls behind them (their backing is
the page colour), and a deck ignores its buttons for the first 400 ms of a card, so a double tap never skips one or ends
the deck. In a browser test, wait that long between two presses. `renderExtra(step, index)` fills the slot under the body.
The otter on a card is the one of whoever holds the phone; `otterMemberId` (on both) names another.

## Do and don't

- Do pass `onDone`/`onFinish` through `toCare`, and stay silent when it returns `null`. Never show "not enough" wording.
- Do show `SafetyNote` where breathing or stretching is offered. `BreathPacer` already does on its ready screen.
- Don't start sound outside a tap. Don't create timers of your own around the pacer: use `onProgress`.
- Don't send phases over the channel. Share a `BreathPlan` once; the shared clock does the rest.
- Don't import from inside this folder: `index.ts` is the only entry.

## Data

No documents, channel messages, rewards, notifications or activity. Device preferences only (`oh.pref.` + key):

| Key | Shape |
|---|---|
| `pet-calm-kit.breath` | `{ patternId, seconds, gentler, skipHolds, cues: { sound, haptics, words }, cueVolume }`, through `useBreathPrefs() → [prefs, patch]` |
| `pet-calm-kit.sound` | `{ lastId, volume, stopAfterSec, layers, hintSeen }` |
| `pet-calm-kit.steps` | `{ altOn }` |
| `pet-calm-kit.cp.<resumeKey>` | `{ rec, countAfterSec, lastAliveAt }`, or `null` once it has been used |

`BreathPacer` saves cue channels and volume itself. It does not save pattern, length or pace: call
`useBreathPrefs()[1]({ patternId, seconds })` when the person chooses.

## Where this differs from the spec

- **Otters are larger**: 172 alone and 148 in pairs instead of 132 and 108, because the finished otter fills only part of
  its square and a young one looked lost on the water. Positions (x 180, or 124 and 236), waterline and the 60 unit
  travel (y 214 to 154) are the spec's.
- **The scene may go under 320 px** when the box is tight, down to 120 px. At a fixed 320 px a 360 x 740 phone cut off the
  bottom of the pacer, and 200% text pushed Begin out of reach.
- Two solid otters float paw to paw (`raft-up`) only when they are this Raft's two members, in member order or me first.
  Any other pair of ids is drawn as two separate otters.
- **Ambience runs on the app's shared context** (`audioContext()` and `musicBus()` of `@/core/fx`), so it also follows the
  device's music volume. The bus runs at half gain; the engine makes that up, so the volume law is the spec's. Starting
  an ambience stops the app's `music` loop.
- Ambience is also muted by the main **Sound** switch, not only by Music: sound off always means a silent phone.
- `SessionCheckpoint` is stored as `null` when cleared, because `@/core/prefs` has no remove.
- Extra exports: `BASIS_LEGEND`, `CLOSING_LINES`, `closingLine`, and the types `SoundStatus`, `StepSegment`, `StepPrefs`,
  `SoundPrefs`, `SessionCheckpoint`. `SoundscapeHandle` also has `stopAfterSec` and the `remember` option.
- An unmounted live duet that had not started yet reports nothing: there was no session to end.

## Later

The other four soundscapes (`grotto`, `fogbell`, `reed-wind`, `night-glimmer`; their ids are already in `SoundscapeId`), layer
sliders in the bar (`setLayer` works and is saved), a shared pulse and ducking in duets, a personal pace slider, and a
count made of tones.
