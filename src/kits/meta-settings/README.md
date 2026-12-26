# meta-settings: The Locker

Settings, privacy, recovery, export, and putting the Raft away. Client only: it adds no Worker code.

Import from **`@/core/consent`** (a facade over this folder's `index.ts`). Demo of the rows and rules:
`/src/kits/meta-settings/dev/demo.html`. Spec: `docs/specs/meta/meta-settings.md`.

## What a feature needs from it

### 1. Ask how much of my thing the partner may see

```ts
type ShareLevel = 'private' | 'summary' | 'full';
type PrivacyTopic = 'mood' | 'goals' | 'journal' | 'play' | 'presence' | 'purchases';

useShareLevel(topic): [ShareLevel, (level: ShareLevel) => void];
effectiveShare(topic, itemLevel?): ShareLevel;      // the stricter of my Locker level and the item's own
isSilent(topic, itemLevel?): boolean;               // effectiveShare(...) === 'private'
byShareLevel(topic, { summary, full }, itemLevel?): T | null;   // null: share nothing
postIfShared(topic, { full: FeedPost, summary?: FeedPost }, itemLevel?): Promise<'posted-full' | 'posted-summary' | 'kept-private'>;
partnerMaySee(topic, ownerId): ShareLevel;          // my own level; for the partner 'full': what reached me is already cleared
shareLevelsReady(): Promise<void>;
<ShareLevelPicker topic="mood" />   <ShareCeilingHint topic="mood" itemLevel="full" />
```

```ts
import { byShareLevel, postIfShared, shareLevelsReady } from '@/core/consent';

await shareLevelsReady();
const post = (line: string) => ({ kind: 'goal', moduleId: 'pet-goals', line, actors: [me.id] });
await postIfShared('goals', { summary: post('A goal is done'), full: post('Ran five kilometres') });

// for a document of your own instead of the feed; null: write nothing
const shared = byShareLevel('goals', { summary: { done: 1 }, full: { done: 1, title: 'Ran five kilometres' } });
```

Decide **before** writing. A level that has not loaded reads as `private`. Levels apply from now on: lowering one does
not take back what was already shared. Without a `summary` post, `postIfShared` keeps a summary level private.

### 2. Put something behind two keys

```ts
useMutualSwitch(id): { mine, active, ready, setMine(on, { letThemKnow }?), canLetThemKnow, letThemKnow(), noticeSentOn? };
isSwitchActive(id): boolean;                         // outside React
defineMutualSwitch(def: MutualSwitchDef): void;      // 'custom.<name>'; appears in Privacy by itself
listMutualSwitches(): MutualSwitchDef[];
computeActive({ mine, theirs, paired, together }): boolean;
<MutualGate id="tier.spicy" fallback={…}>…</MutualGate>
<MutualSwitchRow id title blurb />            // quietAlone: the place already says that keys wait for a partner
```

Built in: `tier.spicy`, `packs.holidays`. Gate on `active` only.

```tsx
<MutualGate id="tier.spicy">
  <SpicyDeck />
</MutualGate>
```

### 3. Add a settings page

The simplest way is `settings` in the feature's manifest: the Locker lists it at `/settings/x/<id>`, ordered by the
manifest's `order`. Kits and extra pages call `registerSettingsSection({ id, title, icon, order, summary?, render })`
with an order from 100 to 899. A block in the shell slot `settings.sections` appears on the index itself, under "More
for the two of you".

Rows: `SettingsGroup`, `SwitchRow`, `ChoiceRow`, `SegmentRow`, `TimeRow`, `LinkRow`, `ActionRow`, `InfoNote`,
`HoldButton`. If `onChange` returns a promise, the row itself says when a save failed or waits on this phone.

```tsx
<SettingsGroup title="Sounds">
  <SwitchRow label="Harbour bells" value={bells} onChange={setBells} />
</SettingsGroup>
```

### 4. Export

```ts
exportRaft({ photos, onProgress? }): Promise<{ file: Blob; name: string }>;      // needs a connection
registerExportRule({ collection, include?, redact?, photoRefs? }): void;
buildExport(input): { json: ExportFile; photoIds: string[] };                    // pure
deliverFile(file, name): Promise<'shared' | 'downloaded' | 'cancelled'>;         // call it from a tap
```

Everything a member may read is exported by default. Register a rule only for a collection that must be left out,
trimmed, or that refers to photos in a way a scan for blob ids cannot find.

### 5. Recovery, and putting the Raft away

```ts
useRaftKeyStatus(): { available, mine, theirs };              // available: false → offer nothing that needs a key
useRaftKey(): { has, wordsOnThisPhone: string[] | null, make(): Promise<string[]>, qrPayload(): string | null };
redeem({ kind: 'raft-key', words }): Promise<RedeemResult>;   // signed out; on success this device is aboard
normalizeWords(input): string[];   wordsToKeyHash(words): Promise<string>;
linkAnotherDevice(): Promise<{ code: string; expiresAt: number }>;
useRaftLife(): { state: 'together' } | { state: 'winding-down', leftBy, leftAt, purgeAt };
leaveRaft({ erasePrivateNow }): Promise<{ ok, reason? }>;     // gives 30 days' notice; alone aboard: removes at once
                                                              // ('changed': a partner had just joined, nothing removed)
keepRaft(): Promise<{ ok, reason?: 'offline' }>;
removeEverythingNow(): Promise<{ ok, reason?: 'offline' | 'not-yet' | 'changed' }>;
```

**`leaveRaft` and `removeEverythingNow` only ever run from a confirmed hold.** Never call them from an effect, a timer
or a retry. `removeEverythingNow` asks the server for the notice as it stands before it deletes anything.

**The Raft key** is six words out of 1,024, made on the phone. `make()` rejects with `OfflineError` or, where the
server keeps no keys, `NotAvailableError`; making a new key ends the old one at once. Only a PBKDF2 hash is sent. The
words stay in this phone's IndexedDB: never in a document, an export or a log. They go when the phone is signed out, and
read as `null` on a phone whose key has been replaced elsewhere. Screens: `/settings/recovery/key`, and `/aboard` (also
`/aboard#k=word-word-…` from the QR code; the words leave the address bar at once).

```tsx
const { available, mine } = useRaftKeyStatus();
if (available && !mine) return <Button onClick={() => nav.go('/settings/recovery/key')}>Make my Raft key</Button>;
```

`useBoardingPass`, `useRecoveryPrefs` and `useDevices` keep their signatures, but the platform has nothing behind them:
they answer `allowed: false`, `devices: []`, and `rename`, `remove`, `approveHeld` and `redeem({ kind: 'boarding-pass' })`
reject with `NotAvailableError`. No screen shows a control for them. The pure helpers (`normalizePassCode`,
`deviceKindFromUA`) work.

### 6. The rest

`useStorageHealth()`, `presenceDetail()`, `shapePresence(raw)`, `useLockerHomeCard()`, and lazily loaded components
`SettingsScreen`, `ComeAboardScreen`, `RecoveryPanel`, `StorageHealth`, `LockerRuntime`, `WhatTheySeeMap`.

## Do and don't

- Do gate on `active`. Don't show, log, count or hint at the partner's key, or say who is being waited for.
- Do call `shareLevelsReady()` before the first write of a session.
- Don't build a control that shows one partner what the other chose. There is none in the Locker.
- Don't ask again after "Let them know": one quiet note per on-period, at most every 30 days, is the whole of it.

## Data

| Document | Who sees it | Content |
| --- | --- | --- |
| `meta-settings.privacy/{memberId}` | only that member (`private`) | `{ v, levels, loweredNoteSeen? }` |
| `meta-settings.consent/{switchId}` | both | `{ v, onAt?, notice? }`, each member merges only their own entries |
| `meta-settings.life/raft` | both | `{ v, state, leftBy?, leftAt?, purgeAt? }`, compare-and-set only |
| `meta-settings.flags/{memberId}` | both | `{ v, hasRaftKey, raftKeyMadeDay?, keyId? }`, written only by that member; `keyId` is random |
| `core.optins` (settings service) | both | the keys themselves |

On this phone (prefs): `locker.linkedOnce`, `locker.lastSync` (to the minute), and three local health signals shown in
Diagnostics. In IndexedDB, `oh.locker.raftkey`: the six words, on the phone that made them.

**Known limit.** Both keys are in a synced collection, so the partner's key is in the phone's local data even though no
screen or export shows it. The spec accepts this (section 4.3).

## Shell

`shell.ts` claims `/settings`, `/settings/*` and `/aboard` (open while signed out), a runtime in `app.overlay` (order
10) and the notice card in `home.cards` (order 5). Unknown settings addresses go to `/settings`; the shell's older
`/settings/profile` and `/settings/link-device` open You and Recovery.

## Where this differs from the spec

- **Notice wording.** The app's copy lint does not allow a partner's name beside anything but a kind, finished act, so
  the notices read "The Raft is on thirty days' notice" and "The Raft stays" instead of naming who did it. The card
  says "The Raft is put away on {date}", within the title limit; its text adds that nothing goes by itself.
- **"Another device linked"** cannot be detected: the platform does not say when a code was used. It is set when the
  person taps "My other device is aboard", and on a device that came aboard with a code.
- **Notifications.** The switches, digest and quiet hours are meta-notify's own `NotifyPrefsPanel`, and meta-push fills
  the slot `meta-settings.push`. Were it empty, the screen would show what this browser reports (off, on, blocked, needs the Home Screen,
  unsupported) instead of the fixed "unsupported" card, which would be untrue on most phones.
- **What they see** has seven lines under "Only you": link codes share the Raft key's line, and meta-keepsakes asked for
  one about personal Keystones.
- **Raft key.** The server signs the oldest device out when there are too many, instead of offering a list to choose from
  (`devices-full` never comes, `replaceDeviceId` is ignored), and allows ten tries in ten minutes, not eight an hour. The
  new phone itself sends the two notices, so they are a courtesy and not an alarm. The partner's reads "A new phone came
  aboard", without a name, because of the copy lint. `flags.keyId` is new: it retires words kept on my other phones.
- **`useRaftKeyStatus`** also answers `available` (asked for by meta-onboarding).
- **Diagnostics** shows a short member id but no device id: the platform tells a phone neither its own nor any other.
- **Sound and feel** also has "Plain words" (`usePlainWords` of `@/core/copy`), as meta-voice asked.
- **An exported two-key switch** is listed only when I have turned my own key at some time; its author and dates are mine.
  Otherwise the file would tell that the partner had turned theirs.
- **`removeEverythingNow` without a notice** answers `changed`, so it can never act on a missing document.
- **Safekeeping comes before "More for the two of you"** on the index. Eight kits add to the latter, and Recovery and Data
  should not sit under a page and a half of other things.
- **Turning a key back removes its notice** from the partner's Bottle Post (`notify.clear(tag, { who: 'partner' })` of
  `@/core/services`). `notify.resolve` would keep the row with a tick, and a sealed one with its words showing.
- **One colour each.** When both take the same colour in the same moment, the one who came aboard later goes back to the
  colour they had, or takes the next free one, and hears it in one line (`platform/colour.ts`, run by `LockerRuntime`).
  Two who were alike from the start are left to the welcome of meta-onboarding.
- **Napping is not lifted during a live session** yet: `shapePresence` has the rule, but nothing tells the shell that a
  session is on. See `docs/requests/meta-settings--presence-live.md`.
- **Boarding passes, the 72-hour hold, the device list and one member leaving** are not built, as the spec says: the Worker
  has nothing for them.

## Checks

```bash
node scripts/check.mjs meta-settings
node scripts/play.mjs meta-settings     # two phones, plus new devices that come aboard with a link code and a Raft key
```
