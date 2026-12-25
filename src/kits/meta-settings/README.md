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
postIfShared(topic, post: FeedPost, itemLevel?): Promise<void>;
partnerMaySee(topic, ownerId): ShareLevel;          // 'private' for anyone but me: B cannot read A's level
shareLevelsReady(): Promise<void>;
<ShareLevelPicker topic="mood" />   <ShareCeilingHint topic="mood" itemLevel="full" />
```

```ts
import { byShareLevel, postIfShared, shareLevelsReady } from '@/core/consent';

await shareLevelsReady();
const line = byShareLevel('goals', { summary: 'One goal done', full: 'Ran five kilometres' });
if (line !== null) await postIfShared('goals', { kind: 'goal', moduleId: 'pet-goals', line, actors: [me.id] });
```

Decide **before** writing. A level that has not loaded reads as `private`. Levels apply from now on: lowering one does
not take back what was already shared.

### 2. Put something behind two keys

```ts
useMutualSwitch(id): { mine, active, ready, setMine(on, { letThemKnow }?), canLetThemKnow, letThemKnow(), noticeSentOn? };
isSwitchActive(id): boolean;                         // outside React
defineMutualSwitch(def: MutualSwitchDef): void;      // 'custom.<name>'; appears in Privacy by itself
listMutualSwitches(): MutualSwitchDef[];
computeActive({ mine, theirs, paired, together }): boolean;
<MutualGate id="tier.spicy" fallback={…}>…</MutualGate>
<MutualSwitchRow id title blurb />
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
linkAnotherDevice(): Promise<{ code: string; expiresAt: number }>;
useRaftLife(): { state: 'together' } | { state: 'winding-down', leftBy, leftAt, purgeAt };
leaveRaft({ erasePrivateNow }): Promise<{ ok, reason? }>;     // gives 30 days' notice; alone aboard: removes at once
keepRaft(): Promise<{ ok, reason?: 'offline' }>;
removeEverythingNow(): Promise<{ ok, reason?: 'offline' | 'not-yet' | 'changed' }>;
```

**`leaveRaft` and `removeEverythingNow` only ever run from a confirmed hold.** Never call them from an effect, a timer
or a retry. `removeEverythingNow` asks the server for the notice as it stands before it deletes anything.

`useRaftKey`, `useRaftKeyStatus`, `useBoardingPass`, `useRecoveryPrefs`, `useDevices` and `redeem` keep their
signatures, but the platform has nothing behind them yet: they answer `has: false`, `allowed: false`, `devices: []`,
and their actions reject with `NotAvailableError`. No screen shows a control for them. The pure helpers
(`normalizeWords`, `wordsToKeyHash`, `normalizePassCode`, `deviceKindFromUA`) work.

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
| `core.optins` (settings service) | both | the keys themselves |

On this phone (prefs): `locker.linkedOnce`, `locker.lastSync` (to the minute), and three local health signals shown in
Diagnostics.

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
- **Notifications.** The switches, digest and quiet hours are meta-notify's own `NotifyPrefsPanel`. While no kit fills
  the slot `meta-settings.push`, the screen shows what this browser reports (off, on, blocked, needs the Home Screen,
  unsupported) instead of the fixed "unsupported" card, which would be untrue on most phones.
- **"Your Raft key"** is not on the list of things only you can see, as there is none. Link codes are.
- **`removeEverythingNow` without a notice** answers `changed`, so it can never act on a missing document.
- **Raft key, boarding passes, device list, one member leaving** are not built, as the spec says. The request is in
  `docs/requests/meta-settings--raft-key.md`.

## Checks

```bash
node scripts/check.mjs meta-settings
node scripts/play.mjs meta-settings     # two phones, plus a third device that comes aboard with a link code
```
