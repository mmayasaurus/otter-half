# meta-settings — The Locker: settings, privacy, recovery and export

Kind: kit · Size: L · Priority: 2 · Depends on: `meta-voice`, `meta-rhythm`, `meta-notify`
Code: `src/kits/meta-settings/` (client only; no Worker code, see section 0)
Facade: `@/core/consent` · Shell routes: `/settings/*` and `/aboard`

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` (which wins over this file) and `docs/specs/meta/_overview.md`. Names used here (Raft key, boarding pass, quiet
tide, ashore, the Locker) are fixed by the overview.

---

## 0. Platform binding and what v1 is (read first)

Kits ship no backend code. The Worker has no Raft key, no boarding pass, no held session, no device list and no
"one member leaves". **v1 is built on what exists; everything else in this spec marked [server] is a later stage**,
kept here because its pure helpers are already written and its rules are right. Its hooks keep their signatures and
answer "not available" (`has: false`, `allowed: false`, `devices: []`); its rows are **not rendered**, never shown
disabled.

| Promise | v1, on today's platform | [server], later |
|---|---|---|
| A way back aboard | A second device: `session.linkDevice()` gives a 10-minute code; the new phone uses `session.claimDevice(code)` | Raft key (4.4), boarding pass and hold (4.5) |
| My phones | "Add another phone or tablet" and "Sign out on this phone" (`session.signOut()`) | List, rename, remove |
| A file with everything | `session.exportAll()`; needs a connection | |
| A calm way to step off | Putting the Raft away: a 30-day notice either can call off, then `session.deleteSpace()` (4.7) | One member leaves, the other stays |

**The gap to state honestly.** In v1 a member whose only phone is lost cannot come back, and the partner cannot let
them back in. So: the Recovery row reads "One phone only" until a second device has been linked from this phone (device
pref `locker.linkedOnce`), with one calm line, "Link a tablet or computer too, so there's always a way back." File
`docs/requests/meta-settings--raft-key.md` on day one, asking the lead for the smallest server piece that closes the
gap: `PUT /api/recovery/key { keyHash }` and `POST /api/recovery/redeem { keyHash }` (4.4). The Raft key screens turn
on the day those answer.

**Shell contributions** (`shell.ts`):

| Slot or route | Entry | Notes |
|---|---|---|
| `/settings`, `/settings/*` | `SettingsScreen`, `tab: 'home'` | Replaces the built-in Settings, so the index must render `<ShellBlocks slot="settings.sections" />` itself (3.7) |
| `/aboard` | `ComeAboardScreen`, `fullscreen` | Only reachable signed out once the shell renders kit routes there (requested by `meta-onboarding`). Until then the shell's own `/link/<code>` screen does the job, and every link and QR code uses `/link/<code>` |
| `app.overlay` | `LockerRuntime`, order 10 | 4.9 |
| `home.cards` | the putting-away card (4.7), order 5 | `useLockerHomeCard` stays for tests |

| This spec needs | Use |
|---|---|
| Name, colour, otter; Raft name | `session.updateMe(patch)`, `session.updateSpace({ name })`: both need a connection |
| `paired`, `together` | `usePartner() !== null`; `useRaftLife().state` |
| Sync state | `useConnection(): { online, syncing, pendingWrites }`; "sync now" is `db.flush()` |
| Last synced | Not offered: `LockerRuntime` writes `now()` to device pref `locker.lastSync` when it is online with nothing pending, at most once a minute |
| Photo cache size, clearing it, refreshing the local copy | Not offered: hide those rows (`photoCacheBytes: null`) |
| Manifest sections | `settings` in `feature.ts`, a lazy component loader, not a hook |
| Push state and explainer | `meta-push` has no facade: render `<ShellBlocks slot="meta-settings.push" />` at the top of Notifications; with no block, show the `unsupported` card |
| Icons (`IconSpec`) | One emoji string |
| Notices, days, pace, wallet | `@/core/notify`, `@/core/days`, `@/core/rewards` |

---

## 1. Summary and fantasy

The Locker is the one cupboard on the Raft where everything adjustable lives, and where each partner can see in
plain words exactly what the other one can and cannot see. It also holds the three promises that make a private
space for two trustworthy for years: a way back aboard when a phone is lost (no email, no password), a file with
everything in it whenever you want one, and a calm way to step off. For the rest of the app it is a small set of
consent primitives: share levels that every domain consults before showing personal things to the partner, and
two-key switches that open optional content only when both partners have turned their own key.

The feeling for two: "I decide what of mine is shared, you decide what of yours is shared, neither of us can peek,
and neither of us can lose this place by dropping a phone in the sea."

---

## 2. Modes and two-player model

Model: **shared state with private per-member documents**. Nothing here is turn-based or realtime.

| Thing | Who owns it | Who can read it | Who can change it |
|---|---|---|---|
| Name, colour | the member | both | the member |
| Raft name | the Raft | both | either (last write wins) |
| Pace, notification prefs, share levels | the member (private documents) | the member only | the member |
| Device prefs (sound, music, haptics, theme, reduced motion) | this phone | this phone | this phone |
| A mutual switch | the Raft, one key each | each sees own key and `active` | each turns only their own key |
| Ashore | the member | both (badge) | the member |
| Raft key [server] | the member | the member, on the phone that made it | the member |
| Boarding pass [server] | issued by the partner, for the member | issuer sees the code | issuer issues and cancels |
| Devices list [server] | the member | the member only | the member |
| Raft life state (together, winding down) | the Raft | both | either, through the putting-away flow |

What each partner sees:

- Each partner sees only **their own** Locker. There is no screen, hook or document through which one partner can
  read the other's settings, levels, devices or activity. The single partner-facing output of privacy settings is
  what the partner's features then show (less, or more).
- A mutual switch shows each partner their own key and whether the switch is open. It never shows, names or hints
  at the other key, and never asks one partner to chase the other.
- Leaving is visible to the partner as one calm card and one notice. Nothing else about the Locker produces a feed
  line.

When the partner is away or offline:

- Every setting can be changed offline. Device prefs are local. Synced settings are optimistic local writes that
  sync later; the Locker index shows a small "waiting to sync" chip while the outbox is not empty.
- Turning **off** a mutual key takes effect on the member's own phone at once, online or not, and on the
  partner's phone the moment the write syncs (under a second when both are online).
- Turning a key **on** while the partner is offline simply waits. The switch opens when both keys are on and both
  phones have synced. No screen blocks; nothing counts down.
- These need a connection: changing a name, colour or Raft name, linking another device, turning on push, exporting,
  and every step of putting the Raft away. Offline, each shows the control disabled with one line: "This one needs a connection."
- A partner who never opens the Locker loses no privacy: every default is safe (section 4.2).

---

## 3. Public API and screens

Everything in 3.1 to 3.6 is exported from `src/kits/meta-settings/index.ts` and re-exported by the platform as
`@/core/consent`. Features in every domain import `@/core/consent` only. This section extends the sketch in the
overview (6.9); every signature there is kept, additions are marked **new**.

### 3.1 Share levels

```ts
export type ShareLevel = 'private' | 'summary' | 'full';
export type PrivacyTopic = 'mood' | 'goals' | 'journal' | 'play' | 'presence' | 'purchases';

export const SHARE_ORDER: readonly ShareLevel[];                        // new: ['private','summary','full']
export const DEFAULT_LEVELS: Readonly<Record<PrivacyTopic, ShareLevel>>; // new: see 4.2
export function minLevel(a: ShareLevel, b: ShareLevel): ShareLevel;     // new: the stricter of two

/** My own level for a topic. The setter writes my private document optimistically. */
export function useShareLevel(topic: PrivacyTopic): [ShareLevel, (l: ShareLevel) => void];

/**
 * What the partner of `owner` may see for this topic.
 * owner === me      -> my chosen level ('private' until my privacy document has loaded: fail closed).
 * owner === partner -> 'full'. Levels are enforced where data is written (4.1), so whatever reached this
 *                      phone is already cleared for display. The partner's level is never readable here.
 */
export function partnerMaySee(topic: PrivacyTopic, owner: MemberId): ShareLevel;

/** new: my level for a topic combined with an item's own dial. The stricter one wins. */
export function effectiveShare(topic: PrivacyTopic, itemLevel?: ShareLevel): ShareLevel;

/** new: true when effectiveShare is 'private'. Callers then follow reward silence (overview D11). */
export function isSilent(topic: PrivacyTopic, itemLevel?: ShareLevel): boolean;

/** new: pick what to publish. Returns null at 'private', and at 'summary' when no summary variant is given. */
export function byShareLevel<T>(
  topic: PrivacyTopic,
  variants: { full: T | (() => T); summary?: T | (() => T) },
  itemLevel?: ShareLevel,
): T | null;

/** new: gate a feed post about my own solo activity. Waits for my levels to load, then posts or stays quiet. */
export function postIfShared(
  topic: PrivacyTopic,
  variants: { full: FeedPost; summary?: FeedPost },
  itemLevel?: ShareLevel,
): Promise<'posted-full' | 'posted-summary' | 'kept-private'>;

/** new: resolves once my privacy document is loaded (immediately when cached). */
export function shareLevelsReady(): Promise<void>;

/** new: what the shell may publish as my presence (4.2, presence row). */
export type PresenceDetail = 'area' | 'here' | 'napping';
export function presenceDetail(): PresenceDetail;
export function shapePresence(raw: { area?: string; live?: boolean }): { here: boolean; area?: string };

// components
export function ShareLevelPicker(p: { topic: PrivacyTopic; compact?: boolean }): JSX.Element;      // new
export function ShareCeilingHint(p: { topic: PrivacyTopic; itemLevel: ShareLevel }): JSX.Element | null; // new
export function WhatTheySeeMap(): JSX.Element;
```

Usage, a feature that has its own per-item dial (pet check-in):

```ts
import { effectiveShare, isSilent, postIfShared, ShareCeilingHint } from '@/core/consent';

const level = effectiveShare('mood', entry.dial);            // entry.dial is the item's own three-step dial
if (level === 'private') {
  await entries.set(entry.id, entry, { private: true });     // stays on my side; no feed, no shared stat
} else {
  await entries.set(entry.id, level === 'summary' ? { seaState: entry.seaState } : entry);
}
await postIfShared('mood', {
  summary: { kind: 'checkin', moduleId, actors: [me.id], line: say('checkin.summary', { name: me.name }) },
  full:    { kind: 'checkin', moduleId, actors: [me.id], line: say('checkin.full', { name: me.name, word }) },
}, entry.dial);
// next to the dial, when the Locker caps it:
<ShareCeilingHint topic="mood" itemLevel={entry.dial} />   // "Shared as a summary. Your Locker caps mood there."
```

Usage, a feature with no dial of its own (an arcade game posting a solo best):

```ts
await postIfShared('play', {
  summary: { kind: 'play.solo', moduleId, actors: [me.id], line: say('play.summary', { name }), dedupeKey: `solo:${day}` },
  full:    { kind: 'play.best', moduleId, actors: [me.id], line: say('play.best', { name, game, score }) },
});
```

### 3.2 Mutual switches

```ts
export type MutualSwitchId = 'tier.spicy' | 'packs.holidays' | `custom.${string}`;

export interface MutualSwitchDef {                    // new
  id: MutualSwitchId;
  moduleId: string;                                   // 'meta-settings' for the two built-ins
  title: string;                                      // <= 28 chars
  blurb: string;                                      // <= 140 chars, says what opens
  detail?: string;                                    // optional longer paragraph in the row's sheet
  icon: string;                                       // one emoji
  sealed: boolean;                                    // notices about this switch hide their text on lock screens
  order: number;
}
export function defineMutualSwitch(def: MutualSwitchDef): void;          // new; built-ins are pre-defined
export function listMutualSwitches(): MutualSwitchDef[];                 // new

export function useMutualSwitch(id: MutualSwitchId): {
  mine: boolean;
  active: boolean;                 // both keys on, Raft paired and together. Never exposes the partner's key.
  ready: boolean;                  // new: consent document loaded; while false, mine and active are false
  setMine(on: boolean, o?: { letThemKnow?: boolean }): Promise<void>;   // off takes effect at once for both
  canLetThemKnow: boolean;         // new: see 4.3
  letThemKnow(): Promise<'sent' | 'already-sent' | 'not-on' | 'no-partner'>;  // new
  noticeSentOn?: DayKey;           // new
};
export function isSwitchActive(id: MutualSwitchId): boolean;   // new: non-hook read of the local cache; false until loaded

/** new: pure. The whole rule, unit-tested as a truth table (4.3). */
export function computeActive(i: { mine: boolean; theirs: boolean; paired: boolean; together: boolean }): boolean;

export function MutualSwitchRow(p: { id: MutualSwitchId; title: string; blurb: string }): JSX.Element;
/** new: renders children only while the switch is active; swaps to the fallback in the same frame it closes. */
export function MutualGate(p: { id: MutualSwitchId; children: React.ReactNode; fallback?: React.ReactNode }): JSX.Element;
```

Usage in a party game with an optional spicier deck:

```tsx
const spicy = useMutualSwitch('tier.spicy');
const decks = ALL_DECKS.filter((d) => d.tier !== 'spicy' || spicy.active);
// a card already on screen when the switch closes:
<MutualGate id="tier.spicy" fallback={<PutAwayCard />}>{card.tier === 'spicy' ? <Card card={card} /> : null}</MutualGate>
```

A feature never reads `active` once and stores it in match state. It reads the hook on every render.

### 3.3 Settings sections

```ts
export interface SettingsSection {
  id: string;                      // the module id, or '<moduleId>.<suffix>'
  title: string;                   // <= 28 chars
  icon: string;                    // one emoji
  order: number;                   // features: 100-899. Built-ins use 10-90 and 900-990.
  summary?: string;                // new: optional one-line current value for the index row, <= 40 chars
  render(): JSX.Element;           // called only on /settings/x/:id
}
export function registerSettingsSection(s: SettingsSection): void;   // this kit's own sections, tests and the demo page

// new: row primitives so every section looks and behaves the same
export function SettingsGroup(p: { title?: string; note?: string; children: React.ReactNode }): JSX.Element;
export function SwitchRow(p: { label: string; hint?: string; value: boolean; onChange(v: boolean): void; disabled?: boolean; disabledWhy?: string }): JSX.Element;
export function ChoiceRow<T extends string>(p: { label: string; value: T; options: { value: T; label: string; hint?: string }[]; onChange(v: T): void }): JSX.Element;  // radio list
export function SegmentRow<T extends string>(p: { label: string; value: T; options: { value: T; label: string }[]; onChange(v: T): void }): JSX.Element;               // 2-4 segments
export function TimeRow(p: { label: string; value: string | null; onChange(v: string | null): void; clearable?: boolean }): JSX.Element;  // 'HH:MM'
export function LinkRow(p: { label: string; value?: string; link: DeepLink; icon?: string }): JSX.Element;
export function ActionRow(p: { label: string; hint?: string; onPress(): void; tone?: 'plain' | 'calm-danger'; disabled?: boolean; disabledWhy?: string }): JSX.Element;
export function InfoNote(p: { tone?: 'plain' | 'calm'; children: React.ReactNode }): JSX.Element;
export function HoldButton(p: { label: string; holdMs?: number; onConfirm(): void; tone?: 'plain' | 'calm-danger' }): JSX.Element;  // default 1500 ms, with a "Tap twice instead" alternative (section 9)
```

Usage in a feature's `feature.ts` (the platform field; the Locker turns it into a section):

```ts
export default defineFeature({
  id: 'us-chat', title: 'Chat', icon: '💬', /* ... */
  settings: () => import('./Settings'),        // default export: a component built from the rows above
});
```

For each feature with `settings` (not `status: 'hidden'`; spicy ones only while `tier.spicy` is active) the Locker
makes the section `{ id: feature.id, title: feature.title, icon: feature.icon, order: feature.order + 100 }`, opened
at `/settings/x/<id>` and loaded only then. Other kits contribute whole blocks to the `settings.sections` slot; the
index renders them, in slot order, under the heading "More for the two of you", above "Safekeeping".

### 3.4 Export

```ts
export function exportRaft(o: { photos: boolean; onProgress?(p: ExportProgress): void }): Promise<{ file: Blob; name: string }>;

export interface ExportProgress { phase: 'reading' | 'photos' | 'packing'; done: number; total: number }   // new
export interface ExportDoc {                                                                              // new
  id: string; by: MemberId; at: number; updatedAt: number; private?: true; data: unknown;
}
export interface ExportRule {                                                                             // new
  collection: string;                         // exact name, e.g. 'us-seal-kit.pairs'
  include?: boolean;                          // false leaves the collection out (default true)
  redact?(doc: ExportDoc, me: MemberId): ExportDoc | null;   // null drops the document
  photoRefs?(doc: ExportDoc): string[];       // blob ids; default is a deep scan for blob-id strings
}
export function registerExportRule(rule: ExportRule): void;                                               // new

/** new: pure; everything exportRaft decides, with no I/O. Unit-tested (section 11). */
export function buildExport(input: {
  me: MemberId; members: { id: MemberId; name: string; color: string }[];
  raft: { id: string; name: string; pairedAt: number | null };
  appVersion: string; nowMs: number; complete: boolean; lastSyncAt: number | null;
  collections: Record<string, ExportDoc[]>; rules: ExportRule[];
}): { json: ExportFile; photoIds: string[] };

/** new: share sheet when files can be shared, otherwise a download. Must be called from a tap. */
export function deliverFile(file: Blob, name: string): Promise<'shared' | 'downloaded' | 'cancelled'>;
```

### 3.5 Recovery, devices and leaving [server, except where section 0 names a v1 path]

The types stay as they are. In v1 `leaveRaft` starts the 30-day notice and `removeEverythingNow` completes it (4.7);
`erasePrivateNow` is ignored in v1. `linkAnotherDevice` and `keepRaft` are new.

```ts
export type DeviceKind = 'iphone' | 'ipad' | 'android-phone' | 'android-tablet' | 'computer';
export interface Device {
  id: string; label: string; kind: DeviceKind; addedAt: number; lastSeenDay: DayKey;
  thisDevice: boolean; via: 'pairing' | 'raft-key' | 'boarding-pass';
  heldUntil?: number;              // boarding-pass device whose private pages have not arrived yet (4.5)
}

export function useRaftKey(): {
  has: boolean;                                 // the server holds a key for me
  wordsOnThisPhone: string[] | null;            // six words, only on the phone that made the key
  make(): Promise<string[]>;                    // creates or replaces; the old key stops working at once
  qrPayload(): string | null;                   // `${origin}/aboard#k=word-word-word-word-word-word`
};
export function useRaftKeyStatus(): { mine: boolean; theirs: boolean };   // for the onboarding 'raft-key' plank

export function useBoardingPass(): {
  allowed: boolean;                             // partner exists, allows passes, I am not a held device
  current: { code: string; goodUntil: number; usedAt?: number } | null;
  issue(): Promise<{ ok: true; code: string; goodUntil: number } | { ok: false; reason: 'offline' | 'not-allowed' | 'too-many' }>;
  cancel(): Promise<void>;
};
export function useRecoveryPrefs(): { allowPasses: boolean; setAllowPasses(v: boolean): Promise<boolean> };

export function useDevices(): {
  devices: Device[]; max: 3;
  rename(id: string, label: string): Promise<void>;
  remove(id: string): Promise<void>;
  approveHeld(id: string): Promise<void>;       // "That's me" from another of my phones
};

export type RedeemResult =
  | { ok: true; memberId: MemberId; heldUntil?: number }
  | { ok: false; reason: 'unknown' | 'expired' | 'used' | 'offline' | 'rate-limited' | 'raft-ended'; retryAt?: number }
  | { ok: false; reason: 'devices-full'; devices: Pick<Device, 'id' | 'label' | 'kind' | 'addedAt' | 'lastSeenDay'>[] };
export function redeem(i: { kind: 'raft-key'; words: string[]; replaceDeviceId?: string } | { kind: 'boarding-pass'; code: string }): Promise<RedeemResult>;

export type RaftLife =
  | { state: 'together' }
  | { state: 'winding-down'; leftBy: MemberId; leftAt: number; purgeAt: number };
export function useRaftLife(): RaftLife;
export function leaveRaft(o: { erasePrivateNow: boolean }): Promise<{ ok: boolean; reason?: 'offline' | 'held' }>;
export function removeEverythingNow(): Promise<{ ok: boolean; reason?: 'offline' | 'held' | 'not-yet' | 'changed' }>;   // 4.7; the second confirmation
export function keepRaft(): Promise<{ ok: boolean; reason?: 'offline' }>;                      // calls the notice off
export function linkAnotherDevice(): Promise<{ code: string; expiresAt: number }>;            // session.linkDevice()

// pure helpers, unit-tested
export function normalizeWords(input: string): string[];           // lower-case, NFKC, split on space or dash
export function wordsToKeyHash(words: string[]): Promise<string>;  // PBKDF2 (4.4)
export function normalizePassCode(input: string): { code: string; ok: boolean };
export function deviceKindFromUA(ua: string, maxTouchPoints: number): DeviceKind;
```

### 3.6 Storage health and shell-mounted pieces

```ts
export interface StorageHealthState {
  persisted: boolean | null;        // null: the browser cannot tell
  canAskToProtect: boolean;
  usageBytes: number | null; quotaBytes: number | null; photoCacheBytes: number | null;
  lastSyncAt: number | null; outbox: number; online: boolean;
  askToProtect(): Promise<boolean>;
  syncNow(): Promise<void>;
  clearPhotoCache(): Promise<void>;
  refreshLocalCopy(): Promise<{ ok: boolean; reason?: 'offline' | 'outbox-not-empty' }>;
}
export function useStorageHealth(): StorageHealthState;

export function SettingsScreen(): JSX.Element;      // /settings/*  (nested router, table in 3.7)
export function ComeAboardScreen(): JSX.Element;    // new: /aboard, reachable with no session
export function RecoveryPanel(): JSX.Element;       // Raft key, boarding pass, devices
export function StorageHealth(): JSX.Element;       // the "tide pool" card
export function LockerRuntime(): null;              // new: mounted once by the shell (4.9)
export function useLockerHomeCard(): HomeCard | null;   // new: winding-down card, held-device card (4.5, 4.7)
```

### 3.7 Screens

All screens use the UI kit's page scaffold: a back chevron top-left, the title in the display face, a scrolling
column 16 px from each edge, safe-area padding top and bottom, rows at least 52 px tall. Every string comes from
`strings.ts`. Loading state everywhere: rows render at once from the local cache; a value not yet loaded shows a
1-line skeleton, never a spinner over the page. A failed write shows an inline line under the row ("Didn't save.
Try again") with `LABEL.tryAgain`; the previous value is restored.

| Route | Screen | Built-in order |
|---|---|---|
| `/settings` | Locker index | — |
| `/settings/you` | You | 10 |
| `/settings/raft` | The Raft | 20 |
| `/settings/pace` | Pace | 30 |
| `/settings/notifications` | Notifications | 40 |
| `/settings/feel` | Sound and feel | 50 |
| `/settings/privacy` | Privacy | 60 |
| `/settings/privacy/map` | What they see | — |
| `/settings/away` | Away | 70 |
| `/settings/x/:sectionId` | A feature's section | 100–899 |
| `/settings/recovery` | Recovery | 900 |
| `/settings/recovery/key` | My Raft key [server] | — |
| `/settings/recovery/pass` | Boarding pass [server] | — |
| `/settings/recovery/devices` | My phones (v1: link another, sign out here) | — |
| `/settings/data` | Data (tide pool, export) | 910 |
| `/settings/data/leave` | Putting the Raft away (three steps) | — |
| `/settings/about` | About | 990 |
| `/settings/about/diagnostics` | Diagnostics (hidden) | — |
| `/aboard` | Come back aboard (no session needed) | — |

**Locker index (`/settings`).** Purpose: find any setting in one scroll. Header: "The Locker" with my otter
(avatar component, idle pose, 56 px) beside it. Below: three groups of rows, each row = icon, title, one-line
current value, chevron.

- Group "You two": You ("{name}"), The Raft ("{raft} · since 3 May 2026"), Pace ("Regular"), Away ("Aboard" or
  "Ashore until Friday").
- Group "This app": Notifications ("On for this phone", "Off on this phone", or "Quiet tide until 18:00"), Sound
  and feel ("Sound on · Dark"), Privacy ("What {partner} sees"), then a sub-heading "Features" followed by the
  feature sections sorted by `order` then title. The sub-heading is hidden when there are none.
- Group "Safekeeping": Recovery (v1: "Another device linked" or "One phone only"), Data ("Protected · synced 14:02"), About
  ("Version 0.1.0").
- Top chip when the outbox is not empty: "{n} changes waiting to sync". When an update is ready: the shell's
  update chip.
- Empty state: none (built-ins always exist). Solo float: "{partner}" in copy becomes "your partner".

**You.** Name field (4.8 rules) with a live preview bubble in my colour; colour grid of eight swatches (two rows of
four, 44 px, a check on mine; the partner's current colour shows a small "{partner}" tag and is not selectable);
"Edit my otter" opens `OtterCreator` from `@/kits/pet-otter-kit` in a sheet and saves through `toMemberLook` and
`session.updateMe({ otter })`; read-only row "Your day follows this phone's clock ({time zone})".

**The Raft.** Raft name field; "Together here since {long date}" (from the later `joinedAt`; solo float shows "Room for one
more" and a link to `/welcome/invite`, or `/invite` when no kit claims that path); `<TogetherDays size="sm" />`; link rows "Your Days" (`/almanac/days`)
and "Our numbers" (`/logbook/numbers`). A rename toasts on the partner's phone: "The Raft has a new name:
{raft}." No feed line.

**Pace.** Three radio cards from `usePace()`: Light ("Three small things a day"), Regular ("Four"), Lots ("Five,
and more to find"). Under them: "Only you see this. Change it any day." Selecting saves at once.

**Notifications.** Top card = push state for this phone (the `meta-settings.push` slot; table in 4.8). Then: three `SwitchRow`s for the classes
("From {partner}", "Your turn and reveals", "App news, once a day"); `TimeRow` "Daily bottle arrives at" (class C
stays off while this is empty); quiet hours (a `SwitchRow` plus two `TimeRow`s, default 21:30 to 08:00); quiet
tide (`SegmentRow`: Off, 1 hour, 4 hours, a day; shows "Quiet until 18:00" when set); `SwitchRow` "Discreet
previews" (`discreet`) with hint "Lock-screen notices say only that a bottle washed up." Footer `InfoNote`: "These follow you
to any phone. Turning notifications on or off is per phone." Preferences are read and written through
`meta-notify` (4.8).

**Sound and feel.** `SwitchRow`s bound to `@/core/prefs`: Sound effects, Music, Haptics (disabled with "Not
available in this phone's browser" when `navigator.vibrate` is missing), Reduce motion (hint "Also follows your
phone's own setting"); `SegmentRow` Theme: System, Light, Dark. Footer: "These stay on this phone."

**Privacy.** In order: a large `LinkRow` "What {partner} sees" to the map; group "How much of mine is shared"
with six `ShareLevelPicker` rows (each a three-segment control, with the map sentence for the selected level
underneath, 4.2); group "Two-key switches" with one `MutualSwitchRow` per defined switch; `LinkRow` "Discreet
previews" to Notifications; closing `InfoNote`: "There is no setting that lets either of you read the other's
activity. It doesn't exist."

**What they see (`/settings/privacy/map`).** Purpose: the truth in plain words, on one screen, no toggles. Three
stacked panels: "{partner} can see" (always-shared lines plus one line per topic at summary or full), "Only you"
(never-shared lines plus one line per topic at private), "Nobody else" (three fixed lines). Each topic line has a
small "Change" link that returns to the picker. Content in section 6.2. Solo float: the first panel is titled
"Your partner will see".

**Away.** If aboard: four chips "Until tomorrow", "3 days", "A week", "Two weeks", plus a stepper for 1 to 14
days, and a primary "Go ashore". If ashore: "Ashore until {weekday date}" with "I'm back" and "Stay longer" (opens
the same chips). Both states show: "No reason asked. Nothing is counted against either of you while you're away,
and {partner} sees a small ashore tag on your otter." Reads and writes `useAshore()`.

**Feature section (`/settings/x/:sectionId`).** Scaffold with the section title; body = `section.render()` inside
an error boundary. Error state: "This section didn't open." with `LABEL.tryAgain` and a link back. Unknown id:
redirect to `/settings`.

**Recovery, v1.** `RecoveryPanel`: the state line of section 0; "Link another device" (hold to show: the code in two
groups of four, a QR code of `<origin>/link/<code>`, "Good until 14:40", and "Anyone with this code comes aboard as
you, so use it yourself"); "Sign out on this phone", a `HoldButton` whose text says whether another device was linked
("This is the only phone we know of. Signing out here means there is no way back in."), refused while
`pendingWrites > 0`; and an `InfoNote`: "No email, no password. A second device is your way back."

**Recovery, [server].** `RecoveryPanel`: three link rows with live values. "My Raft key" ("Made on 3 May" or "Not made
yet"), "Boarding pass" ("Help {partner} back aboard"), "My phones" ("2 of 3"). Under them a `SwitchRow` "{partner}
can issue a boarding pass for me" (4.5) and an `InfoNote`: "No email, no password. Your Raft key is yours alone.
A boarding pass is how one of you lets the other back in."

**My Raft key.** [server] States: (a) none: explanation and primary "Make my Raft key"; (b) made, words on this phone: a
`HoldButton` "Hold to show" reveals a 2 × 3 grid of numbered words and a QR code (hidden again on release plus
10 seconds, on blur, or on leaving the screen), "Copy the six words", and a quiet "Make a new key"; (c) made,
words not on this phone: "Your key exists, but its words live on the phone that made it. You can make a new one
here; the old one stops working." Right after making: an optional check, "Which is word 4?" with four choices,
asked for two random positions; "Not now" skips it. Offline: (a) and "Make a new key" are disabled.

**Boarding pass.** [server] If `allowed`: explanation ("This lets one new phone come aboard as {partner}. Give it only to
{partner}."), a `HoldButton` "Hold to issue". After issuing: the code in the display face as `K7QM · 2XWD`, a QR
of the same code, "Share" (share sheet text: "Your Otter Half boarding pass: K7QM 2XWD. Open the app, choose
'Come back aboard', and type it in."), "Good until 14:30", and "Cancel this pass". After use: "Used. {partner} is
aboard on a new phone." Not allowed: one line saying why ("{partner} has turned boarding passes off for
themselves", "Your partner isn't aboard yet", or "This phone is still settling in").

**My phones.** [server] A row per device: kind icon, editable label, "Added 3 May", "Last used today" or a date, a "This
phone" tag. A held device shows "Came aboard with a boarding pass on 3 May" and two buttons, "That's me" and
"Remove it". Each other device has "Remove". This phone has "Remove this phone" (rules in 4.5). Footer: "Only you
can see this list."

**Data.** Top: `StorageHealth` ("tide pool") card: a row "Protected on this phone" (Yes / Not yet, with "Ask to
protect" / "Can't tell on this browser"), "On this phone: about 12 MB", "Last synced: today at 14:02", "Waiting
to send: 0", then the reassurance line (4.6), then quiet actions "Sync now", "Clear cached photos", "Refresh this
phone's copy". Then group "Export our Raft": a `SwitchRow` "Include photos" (shows count and rough size when
known), primary "Prepare the file", a progress line while building, then "Save or share" once ready, and "Last
saved a copy on 3 May" (device-local). Last group: one `ActionRow` in the `calm-danger` tone, "Put the Raft away".

**Putting the Raft away (`/settings/data/leave`).** Three calm steps, plain words, no otter animation, no sound, tone
`calm`:
1. What it means (copy in 6.5), buttons "Continue" and "Stay".
2. "Save a copy first?" with "Save a copy" (runs the export flow inline) and "Continue without a copy".
3. `HoldButton` "Hold to give notice" (2000 ms) and "Not now". After confirming: "Nothing is removed before {date}.
   Either of you can keep the Raft until then."

While notice is given, both Data screens replace the row with a panel: "The Raft is due to be put away on {date}."
with "Keep the Raft" (one tap, either partner), "Save a copy" and, only for the partner who did **not** give notice,
"Remove everything now" (hold to confirm). From {date} on, both see "Remove everything" (hold). Solo float skips the
notice: one hold removes it.

**About.** App name, version (tap seven times within three seconds to open diagnostics; no visible hint), the
update chip, "What Otter Half is" (four lines from section 6.2, "Nobody else"), "Not medical" line, credits (the
two bundled typefaces and open-source libraries, generated at build), and the Raft's short id for bug reports.

**Diagnostics.** A monospace list with a "Copy all" button: app version and build hash; service worker state;
update waiting or not; display mode (standalone or browser); device kind; `innerWidth × innerHeight`;
`visualViewport` width, height and offsetTop; measured `100dvh`; device pixel ratio; the four safe-area insets
(measured from a hidden probe padded with `env(safe-area-inset-*)`); storage persisted, usage, quota; socket
state, last sync, outbox count; push state; short member and device ids (first 6 characters); and the three local
health signals (4.9). No message, note, name or content ever appears here.

**Come back aboard (`/aboard`).** v1: one input for a link code (4 + 4, paste and a prefilled `/link/<code>`), primary
"Come aboard", calling `session.claimDevice(code)`; `bad_code` → "That code isn't good any more. Make a fresh one on
your other device."; `rate_limited` → "Let's pause there. Try again in ten minutes." The rest is [server]. Reachable from the welcome screen's quiet link "Been here before? Come back
aboard" and from a Raft-key QR. Two tabs. "Raft key": six numbered inputs with word suggestions after two typed
letters and paste support for all six at once (prefilled when the URL fragment carries `#k=`; the fragment is
cleared from the address bar immediately). "Boarding pass": one input formatted as 4 + 4. Primary "Come aboard".
Results: success goes home (with the held-device card when it applies); `devices-full` (Raft key only) lists the
member's phones to pick one to replace; errors show one calm line each (6.1). In a browser tab on iOS the screen
adds the install coach line from onboarding: "Open Otter Half from your Home Screen and enter this there."

---

## 4. Rules and mechanics

### 4.1 The privacy model in four rules

1. **Filter at the source.** A share level is applied on the owner's phone at the moment something is written or
   posted. Personal data above the owner's level is never written to a shared document, never posted to the feed
   and never sent on a channel, so it never reaches the partner's phone. That is why `partnerMaySee(topic,
   partner)` can return `'full'`: there is nothing left to hide on the receiving side.
2. **Levels are private.** `meta-settings.privacy/{memberId}` is a private document. The partner's phone cannot
   read it, so the app cannot show "Sam keeps mood private" and nobody has to explain a setting. Screens describe
   what is there, never what is withheld.
3. **Together is always shared.** Levels govern a member's **solo activity and personal data**. Anything both
   partners take part in (a match, a co-op run, a shared list, a sealed pair, chat) is shared by nature and is not
   affected by any topic level.
4. **Fail closed.** Until my privacy document has loaded on this phone, every topic reads as `private`.
   `postIfShared` waits for the load before deciding. A device held after a boarding pass (4.5) cannot read the
   document, so on that device everything personal stays private until the hold ends.

Changing a level applies **from now on**. Lowering a level does not pull back what was already shared; the picker
says so in one line the first time a level is lowered: "This changes what's shared from now on. Earlier things
stay where they are." (A sweep that tucks away earlier posts is a later item.)

With two or three phones per member, levels sync between that member's own phones like any private document. A
phone that has been offline may publish at its older cached level until it syncs; this is accepted and rare.

### 4.2 Topics, levels and defaults

`SHARE_ORDER` is `private < summary < full`. `effectiveShare(topic, itemLevel) = minLevel(myLevel(topic),
itemLevel ?? 'full')`. A feature with its own per-item dial (the Cove's three-step dial) passes it as
`itemLevel`; the Locker level is a ceiling, the item dial can only make things more private.

This table is binding for every domain. "Publishes" means: writes to a shared document, posts to the feed, bumps
a partner-visible stat, or sends on a channel.

| Topic | Default | `private` | `summary` | `full` |
|---|---|---|---|---|
| `mood` (check-ins, feeling words, sea state) | `summary` | Publishes nothing. The otter keeps its neutral pose. | The sea-state category only, at most one feed line a day. No feeling words, no notes. | Sea state, feeling word, and any note the member chose to attach. |
| `goals` (personal goals, habits, self-care items) | `summary` | Publishes nothing, including counts. | Counts only ("tended three things today"), never titles. | Titles and completions of items the member has not marked private. |
| `journal` (journal pages, reflections, gratitude) | `private` | Publishes nothing. | "Wrote a page", no title, at most one feed line a day. | Title, plus the text of pages the member explicitly shares one by one. Text is never shared automatically at any level. |
| `play` (solo games, solo scores and bests) | `full` | No feed lines for solo play; solo bests are kept in private documents and stay off shared boards. | "Played a few rounds" with no game names or scores, merged to one line a day. | Game names, scores and bests. |
| `presence` (online state and where in the app) | `full` | `napping`: the otter shows as napping except during a live moment the member joins (a live game, a Paw Hold, a ready check). | `here`: here or not, nothing else. | `area`: here, plus the coarse area each feature reports (pillar level, for example "in the Cove"). Never a screen name, never a time. |
| `purchases` (Shell spending) | `summary` | No feed line. | "Picked up something new", no item, no price. | The item name. Prices never appear in the feed. |

Fixed carve-outs, at every level:

- A gift stays hidden until its receiver opens it. Gifts are not governed by `purchases`.
- Shells and Pearls live in **one wallet the couple shares**, so both always see the balance and the purse's own
  history. `purchases` governs feed lines only, and the picker says so: "You share one purse, so its total and history
  show for you both."
- Presence never includes a last-seen time. When a member is not here, the app says nothing about when they were.
- Delivery (toast, push or inbox) is decided by the server from the live connection, not from published presence,
  so `napping` never delays or loses a notice.

`shapePresence(raw)`: `area` → `{ here: true, area: raw.area }`; `here` → `{ here: true }`; `napping` →
`{ here: raw.live === true }`. The shell publishes presence itself today and does not call
this yet: file `docs/requests/meta-settings--presence.md`. Until it lands, the presence row carries the line "Works on
the home screen first; other screens may still show you're here." (home hides its glow through `presenceDetail()`).

Reward silence: when `isSilent(topic, itemLevel)` is true, the calling feature follows overview D11 (no feed
post, no partner-visible stat, and whatever else D11 requires of it). This kit decides the level, not the reward.

### 4.3 Mutual switches

State: the keys live in **the platform's own opt-in store** (`useMutualOptIn(id)` / `settings.setOptIn(id, on)` from
`@/core/services`, one document per member and key), under the switch id unchanged: `tier.spicy`, `packs.holidays`.
The shell already filters hub tiles by `useMutualOptIn('tier.spicy')`, so a second store would disagree with it. This
kit adds only the on-period and notice bookkeeping (5.1). Each phone writes only its own key; `active` is derived.
The service's `theirs` value is never passed on by this kit.

```
computeActive({ mine, theirs, paired, together }) = mine && theirs && paired && together
```

`paired` is `usePartner() !== null`. `together` is
`useRaftLife().state === 'together'`. Full truth table (the unit test asserts all 16 rows):

| mine | theirs | paired | together | active |
|---|---|---|---|---|
| on | on | yes | yes | **on** |
| on | on | yes | no | off |
| on | on | no | — | off |
| on | off | any | any | off |
| off | on | any | any | off |
| off | off | any | any | off |

Rules:

1. **Default off.** Every key starts off. Nothing expires; a key stays as its owner left it.
2. **Turning on.** `setMine(true)` writes my key. If the partner's key was already on (and the Raft is paired and
   together) the switch opens on both phones. My row then reads "Open for you both." and the partner receives one
   class `partner` notice: title "{title} is open for you both", link to the Privacy screen, `sealed` taken from
   the switch definition, not actionable.
3. **Turning off.** `setMine(false)` closes the switch for both at once: on my phone in the same frame
   (optimistic), on the partner's phone when the write syncs. No notice is sent, no feed line, no toast on the
   other phone. The partner's key is left as it is; their row reads "Your key is in. This opens when you've both
   turned yours." Content behind the switch disappears from lists and hubs; a card on screen is swapped by
   `MutualGate` for its fallback. Content already stored (dealt cards, saved answers) stays stored and reappears
   only if the switch opens again.
4. **What each phone shows.** My key and `active`. Never the other key, never "waiting for {partner}", never a
   count or a date of the other key. (When my key is on and the switch is closed, the state of the other key is
   implied; that is inherent to two keys and is why the copy stays neutral.)
5. **Let them know (optional).** Offered only while my key is on and the switch is closed. Sends one class
   `partner` notice: title "{me} turned their key for {title}", body "Yours is in the Locker, if and when you
   like. No reply needed.", link `/settings/privacy`, `tag: 'consent:<id>'`, `actionable: false` (it must never sit
   in the Waiting tray), `sealed` from the definition. Limits: at most one per on-period of my key, and at most one
   per switch per member every 30 days. After sending the button reads "Let them know · sent 3 May" and is
   disabled. `canLetThemKnow = mine && !active && partnerExists && !sentThisOnPeriod && (lastSentAt == null ||
   now - lastSentAt >= 30 days)`. Turning my key off calls `notify.resolve('consent:<id>')`, which withdraws the
   invitation quietly.
6. **Solo float.** A member may set their key before the partner arrives; `active` stays false. The group shows
   one line: "Two-key switches open once you're both aboard."
7. **Member change.** Keys are stored per member id. If an unconfirmed member is removed during pairing and
   someone else joins, the new member starts with every key off.
8. **Offline.** Both operations are local writes. An "off" made offline holds on my phone at once and reaches the
   partner at the next sync; until then the partner's phone still shows the content. This cannot be avoided
   without a connection and is stated in the row's detail sheet.
9. **Storage honesty.** There is no server logic to combine the keys, so both keys are readable in the local store. The API
   and every screen withhold the partner's key. This matches overview D5 (a private two-person app with no
   adversarial client). A server-side combine is a later item.
10. **Feature duties.** A feature with switch-gated content: reads the hook on every render; hides gated items
    from lists, search and suggestions while closed; marks its notices `sealed` when the switch definition is
    sealed; never mentions the switch in a notice or feed line of its own.

Built-in switches: `tier.spicy` (sealed) and `packs.holidays` (not sealed). Definitions in 6.3. The hub hides
manifests with `contentTier: 'spicy'` unless `isSwitchActive('tier.spicy')`.

### 4.4 Raft key [server]

- **What it is.** Six words chosen at random on the member's phone from the bundled list of 1,024 words (6.4):
  `crypto.getRandomValues` gives six independent 10-bit indices (rejection sampling on 16-bit values, no modulo
  bias). 60 bits of entropy.
- **Canonical form.** Words in lower case joined by single spaces. `normalizeWords` applies NFKC, lower-cases,
  trims, and splits on any run of spaces, dashes, commas or line breaks.
- **Key hash.** `wordsToKeyHash` = hex of PBKDF2-HMAC-SHA-256 over the canonical string, salt
  `otterhalf.raftkey.v1`, 150,000 iterations, 32 bytes (WebCrypto). Only this hash leaves the phone. The server
  stores it with a unique index and uses it as the lookup.
- **Where the words live.** Only in this phone's IndexedDB (`oh.locker.raftkey`), never in a synced document and
  never in an export. Another of the member's phones cannot show them; it can only make a new key.
- **Making or replacing.** `make()` generates words, sends the hash (`PUT /api/recovery/key`), and only after the
  server confirms stores the words locally and sets `flags/{me}.hasRaftKey = true`. Replacing overwrites the
  server hash, so the old words stop working at once. Needs a connection.
- **QR.** `${origin}/aboard#k=w1-w2-w3-w4-w5-w6`, error-correction level M, rendered with the bundled QR
  generator to an inline SVG. The words sit in the URL fragment, which browsers do not send to a server.
- **Redeeming.** `redeem({ kind: 'raft-key', words })` hashes and posts. The server finds the member, checks the
  device count, creates a device and a session. A Raft key proves the member, so private pages arrive at once.
  The key is not used up; it works again until replaced.
- **Device limit.** At three devices the server answers `devices-full` with the member's device list; the person
  picks one to replace and the call is repeated with `replaceDeviceId`.
- **Guessing.** Failed redeems are limited to 8 per network address per hour; the ninth answers `rate-limited`
  with `retryAt`, shown as a clock time ("Try again after 15:20").
- **Notices.** After a Raft-key redeem the member's other phones get a class `app` notice: "A new phone came
  aboard with your Raft key on {date}. If that wasn't you, make a new key." The partner gets a class `partner`
  notice: "{name} is aboard on a new phone." Nothing else is told to the partner.

### 4.5 Boarding pass, devices and the hold [server]

- **Issuing.** Only the partner of the member being helped can issue. Requirements: the Raft is paired and
  together, the target member has `allowPasses` on (default on), and the issuing phone is not itself held. One
  live pass at a time; issuing a new one cancels the previous. At most 3 issued per issuer per 24 hours
  (`too-many`).
- **Code.** 8 characters from the 30-character alphabet `23456789ABCDEFGHJKMNPQRSTVWXYZ` (no 0, 1, I, L, O, U),
  shown as 4 + 4. `normalizePassCode` upper-cases and strips everything that is not a letter or digit; if a
  character outside the alphabet remains, `ok` is false and the field shows "Codes never use 0, 1, I, L, O or U."
- **Life.** Good for 30 minutes, shown as a clock time. Single use: the server marks it used in the same statement
  that checks it (`UPDATE ... WHERE used_at IS NULL AND cancelled_at IS NULL AND good_until > now`); a second
  redeem answers `used`, a late one `expired`. The issuer's screen updates live from the pass status.
- **Redeeming.** Creates a device for the helped member with `via: 'boarding-pass'` and a session with a
  **private hold** of 72 hours.
- **The hold (why it exists).** A boarding pass proves only that the partner agreed, not that the person holding
  the new phone is the member. Without a hold, one partner could issue a pass, redeem it on a spare phone and read
  the other's private pages. So a held device gets **all shared data at once** and **none of the member's existing
  private documents** until the hold ends.
  - A held device can create new private documents and read back the ones it created (server rule: a private
    document is visible to a held session only if it was created after that session began). It cannot overwrite a
    private document that already exists (the server answers `held`).
  - A held device cannot: change recovery prefs, make or replace the Raft key, issue a boarding pass, remove
    other devices, leave the Raft or confirm "Remove everything now". Each of those controls shows "This phone is
    still settling in. Available from {date}."
  - The hold ends at the first of: 72 hours passing; the six Raft-key words being entered on the held phone
    (`POST /api/recovery/hold/lift`); "That's me" being tapped on another, non-held phone of the same member.
  - While held, home shows one calm card (through `useLockerHomeCard`): "Your private pages arrive on {weekday
    date}. Have your Raft key? Bring them aboard now." with a link to enter the words. Privacy shows: "Your privacy
    settings arrive with your private pages. Until then everything personal stays private."
- **Telling the member.** Every other phone of the helped member gets a class `app`, actionable notice: "A new
  phone came aboard as you on {date}, with a boarding pass from {partner}." with "That's me" and "Remove it" (also
  shown in My phones). "Remove it" revokes that session at once.
- **Turning passes off.** `allowPasses` can be turned off only when the member has a Raft key (otherwise the
  switch is disabled with "Make a Raft key first"). Turning it off shows: "With this off, your Raft key is the
  only way back. Keep it somewhere safe." The partner's Boarding pass screen then shows the neutral not-allowed
  line.
- **Device limit.** Three settled devices per member. A held device may exist as a fourth, temporary one. When
  its hold ends and the member has four, the device with the oldest `lastSeenAt` is removed.
- **Device labels.** Default label = the kind's name ("iPhone", "iPad", "Android phone", "Android tablet",
  "Computer"), editable to 1–20 characters. `deviceKindFromUA`: `iPad` or (`Macintosh` with `maxTouchPoints > 1`)
  → `ipad`; `iPhone` → `iphone`; `Android` with `Mobile` → `android-phone`; `Android` → `android-tablet`; else
  `computer`. `lastSeenDay` is shown only to the owner and only as a date.
- **Removing this phone.** Allowed when the member has a Raft key, or another device, or a partner who may issue
  a pass. Otherwise the button is disabled with "Make a Raft key first, so there's a way back." Removing wipes the
  local store and returns to the welcome screen.

### 4.6 Storage health ("tide pool")

| Field | Source | Shown as |
|---|---|---|
| Protected | `navigator.storage.persisted()` | "Yes" / "Not yet" / "Can't tell on this browser" (API missing → `null`) |
| Ask to protect | `navigator.storage.persist()` | Button when not protected. If it resolves false: "The phone decides this itself. Keeping Otter Half on your Home Screen helps." |
| On this phone | `navigator.storage.estimate().usage` | "about 12 MB" (rounded to 1 MB below 100 MB, to 10 MB above; under 1 MB: "under 1 MB") |
| Photo cache | not offered by the platform | row hidden while `photoCacheBytes` is null |
| Last synced | device pref `locker.lastSync` (section 0) | "today at 14:02" / "on 3 May" / "not yet on this phone" |
| Waiting to send | `useConnection().pendingWrites` | a number; above 0 adds "They'll go out when you're connected." |

`LockerRuntime` calls `persist()` once, silently, the first time the app runs in standalone display mode
(device-local flag `locker.persistAsked`).

Reassurance line, chosen truthfully:

- Paired and outbox empty: "Everything you share is also kept on the Raft's server, and {partner}'s phone carries
  its own copy."
- Solo float and outbox empty: "Everything is also kept on the Raft's server."
- Outbox not empty: "{n} changes are still on this phone only." plus the applicable line above.

Actions: "Sync now" (`db.flush()`, disabled offline). The next two are hidden until the platform offers them. "Clear cached photos" empties the local blob cache; photos reload on
view. "Refresh this phone's copy" clears the local document cache and syncs again from the server; refused with
`outbox-not-empty` while anything is waiting to send ("Some changes haven't gone out yet. Connect first so nothing
is lost.") and with `offline` when offline. None of these touch the server copy.

### 4.7 Export and leaving

**Export pipeline** (`exportRaft`):

1. **Read.** `session.exportAll()` → `ExportBundle` (every document this session may read; the server already leaves
   out the partner's private ones and locks sealed ones). Group `docs` by `coll`, mapping `createdBy → by`,
   `createdAt → at`; `locked` documents become `{ sealed: true }`. Offline: "This one needs a connection." The SDK
   cannot list local collections, so there is no offline export; `complete` is always `true` in v1.
2. **Filter** (`buildExport`, pure). For each collection apply, in order:
   a. A rule with `include: false` drops the collection.
   b. **Private lock:** drop any document whose envelope says `private` and whose `by` is not me. This runs for
      every collection and cannot be overridden by a rule.
   c. **Sealed default:** a document whose `data.sealed === true` and whose `by` is not me keeps only its
      envelope (`data` becomes `{ sealed: true }`), unless the collection has its own `redact` rule.
   d. The collection's `redact(doc, me)` if any.
3. **Built-in rules** registered by this kit: `core.optins` → only my own documents; `meta-settings.consent` → only my
   own entries; `meta-notify.inbox` and `core.inbox` → keep only notices addressed to me (check the services' real
   collection names in `docs/api/services.md`). Never in any export: Raft-key words or hashes,
   boarding passes, device lists, session tokens, push subscriptions, device prefs.
4. **Photos** (when chosen). The candidates are `bundle.blobs`; keep those whose id appears in a kept document
   (`photoRefs`, or a deep scan for exact ids), fetch `blobs.url(id)` one at a time (cached first), report progress
   ("Gathering photos · 14 of 212"). Missing ones are listed in the file and summed in one line: "12 photos
   weren't on this phone. Connect and try again to include them."
5. **Pack.** Without photos: one `.json` file. With photos: one `.zip` file written by a small store-only ZIP
   writer in this kit (no compression, CRC-32, UTF-8 names): `raft.json`, `README.txt`, `photos/<blobId>.<ext>`.
   The zip Blob is assembled from parts so photos are never all in memory at once. Limits: more than 60,000
   photos or more than 3.5 GB refuses photos with "That's more than one file can hold. Save without photos, or ask
   for help in About." Above 250 MB the confirm line adds the size.
6. **Name.** `otter-half_<raft-slug>_<YYYY-MM-DD>.json|.zip`; slug = Raft name lower-cased, non-alphanumerics to
   dashes, at most 24 characters, `raft` if empty. The date is the member's local date.
7. **Deliver** (`deliverFile`), from a fresh tap on "Save or share": if `navigator.canShare({ files: [file] })`,
   `navigator.share({ files, title })`; a dismissed sheet is `cancelled` and the file stays ready. Otherwise an
   `<a download>` on an object URL (revoked after 60 seconds). Building and delivering are two taps because the
   build can outlast the browser's tap window.

File shape (`raft.json`):

```ts
interface ExportFile {
  format: 'otter-half.export'; version: 1;
  exportedAt: string;                         // ISO 8601
  exportedBy: { id: MemberId; name: string };
  app: { version: string };
  raft: { id: string; name: string; pairedAt: string | null };
  members: { id: MemberId; name: string; color: string }[];
  complete: boolean; lastSyncAt: string | null;
  notes: string[];                            // e.g. "Private documents in this file belong only to Sam."
  collections: Record<string, ExportDoc[]>;   // key = collection name, documents sorted by id
  photos: { included: boolean; files: { blobId: string; path: string; bytes: number }[]; missing: string[] };
}
```

**Putting the Raft away (v1).** `meta-settings.life/raft`, written by the phones with `db.update`:

| Event | Result |
|---|---|
| M gives notice | `{ state: 'winding-down', leftBy: M, leftAt: now(), purgeAt: leftAt + 30 days }`, only if the state is `together`. The partner gets one class `partner` notice and one home card. Mutual switches read closed. Nobody is signed out and nothing is locked |
| Either taps "Keep the Raft" | Back to `{ state: 'together' }`, whatever the date. The other gets "{name} would like to keep the Raft." Keys are as they were |
| P (not M) holds "Remove everything now" | Both have now agreed: re-read the document online, then `session.deleteSpace()` |
| `purgeAt` has passed | **Nothing happens by itself.** Either may hold "Remove everything", which re-reads the document online first; if the state changed meanwhile it stops and says so |
| Solo float | One hold, then `session.deleteSpace()` |

`deleteSpace()` removes every document and photo for both and signs both phones out; it cannot be undone, so it is
never called from a timer, an effect or a retry queue. M cannot shorten the 30 days alone. The rule is kept by the
app, not the server: the built-in Settings screen has a bare delete, which this kit's screen replaces.

**One member leaving [server].** The Raft has a life state kept by the server. M's sessions end and M's phone is
wiped; P keeps everything for 30 days; M can return within them with the Raft key or a pass; P's "Remove everything
now", P leaving too, or `purgeAt` removes it all; "erase my private pages right away" applies to M's private
documents at once.

Rules for both stages: an export is always offered before and never required. No feed line, no reward, no sound, no
animation. Copy never asks "are you sure you want to abandon…", never mentions the otters' feelings, and both buttons
on every step are neutral. The date is shown as a date.

### 4.8 Built-in sections: exact behaviour

- **Name.** 1 to 20 characters counted as grapheme clusters (`Intl.Segmenter`, falling back to `Array.from`),
  trimmed, inner whitespace collapsed. Empty or too long: the field shows the limit and does not save. Same name
  as the partner (case-insensitive) is allowed with the hint "Same name as {partner}. Your colours tell you
  apart."
- **Raft name.** 1 to 24 characters, same normalisation. Either partner edits; last write wins.
- **Colour.** The UI kit's eight `MEMBER_COLORS` (`@/core/ui`), the same list onboarding uses. A member whose stored
  colour is not in the list sees it as a ninth, selected swatch. The partner's current colour cannot be picked.
- **Saving.** Text fields save on blur or 600 ms after the last keystroke; choices save on tap. A saved field
  shows a small tick for 1.5 seconds. Offline, the tick reads "Saved on this phone"; name,
  colour and Raft name are the exception (section 0): their fields are read-only offline with "This one needs a
  connection."
- **Notification prefs.** Owned by `meta-notify` (`meta-notify.prefs/{memberId}`, private). The screen is
  specified against this shape, which `meta-notify` exposes as `useNotifyPrefs(): [NotifyPrefs, (patch:
  Partial<NotifyPrefs>) => void]` (if that spec names things differently, adapt the binding, not the screen):

  ```ts
  interface NotifyPrefs {
    classes: { partner: boolean; turn: boolean; app: boolean };   // defaults true, true, false
    digestTime: string | null;                                    // 'HH:MM' local; null keeps class C off
    quietHours: { on: boolean; start: string; end: string };      // default on, '21:30' to '08:00'
    quietUntil: number | null;                                    // set through useQuietTide(), not here
    discreet: boolean;                                            // default false: every push to me is sealed
  }
  ```
  Turning "App news" on with no digest time opens the time picker at 18:00; cancelling leaves it off. Quiet tide
  uses `useQuietTide()`.
- **Push state card** (drawn by `meta-push` in the slot `meta-settings.push`; this table is what it should say):

  | State | Card | Action |
  |---|---|---|
  | `unsupported` | "This phone's browser can't do notifications. Everything still waits for you in Bottle Post." | none |
  | `needs-install` | "Notifications work once Otter Half is on your Home Screen." | "Show me how" → `/install` |
  | `not-asked` | "Notifications are off on this phone." | "Turn on" → `PushExplainerSheet` with `moment: 'settings'` |
  | `denied` | "Notifications are switched off for Otter Half in this phone's settings." plus the path (6.6) | "I've changed it" re-checks |
  | `subscribed` | "On for this phone." | "Turn off on this phone" → `disable()` |
  | `lapsed` | "Reconnecting notifications…" (runs `healthCheck()` on mount) | "Try again" |

- **Device prefs.** Keys and defaults from `src/core/prefs.ts` (`PREF.sound`, `music`, `haptics`, `theme`,
  `reducedMotion`). Each control is a real `<input type="checkbox" role="switch" switch>` (the `switch` attribute
  gives the native control and tick on iOS). Turning Sound on plays one soft blip; turning Haptics on gives one
  short tick; nothing plays when turning things off.
- **Away.** `useAshore().set(days)` with 1 to 14; `set(null)` for "I'm back". The screen shows `until` as a
  weekday and date.

### 4.9 `LockerRuntime` and the diagnostics signals

Mounted once through `app.overlay`. It renders nothing and:

1. Loads my privacy document and the consent collection into the local cache as early as possible, so
   `partnerMaySee` and `isSwitchActive` answer correctly.
2. Registers the built-in switches, export rules and sections.
3. Calls `persist()` once after install (4.6).
4. Samples health once per local day and on `pagehide`: upserts `{ day, tucked, bothIn, ceiling }` for today from
   `useTuckedIn()`, `useTideChart()` and `useWallet().resting` into the device pref `locker.health` (last 56
   days kept). Diagnostics shows, over the last 28 sampled days: share of days tucked in, share of both-in days,
   and the number of days at the Shell ceiling. These never leave the phone.
5. Records `locker.lastSync` (section 0). When a Raft is deleted the platform signs both phones out by itself.

---

## 5. Data model

### 5.1 Synced documents (collections prefixed `meta-settings.`)

```ts
// meta-settings.privacy/{memberId}        PRIVATE to the member
interface PrivacyDoc {
  v: 1;
  levels: Partial<Record<PrivacyTopic, ShareLevel>>;   // a missing topic reads as DEFAULT_LEVELS[topic]
  loweredNoteSeen?: true;                              // the one-time "from now on" line has been shown
}

// meta-settings.consent/{switchId}        shared; each member merges only their own entries. The keys themselves are in
//                                         the platform's opt-in store (4.3)
interface ConsentDoc {
  v: 1;
  onAt?: Record<MemberId, number>;                             // when my key was last turned on (the on-period)
  notice?: Record<MemberId, { at: number; forOnAt: number }>;  // last "let them know": when, and for which on-period
}

// meta-settings.flags/{memberId}          [server] shared; written only by that member
interface FlagsDoc { v: 1; hasRaftKey: boolean; raftKeyMadeDay?: DayKey }

// meta-settings.life/raft                 shared; written with db.update (4.7). Missing reads as together
type LifeDoc =
  | { v: 1; state: 'together' }
  | { v: 1; state: 'winding-down'; leftBy: MemberId; leftAt: number; purgeAt: number };
```

- **Private documents:** `privacy/{memberId}` only. (Pace and notification prefs are private documents owned by
  `meta-rhythm` and `meta-notify`.)
- **Compare-and-set:** `life/raft` only, because either partner may change it. Every other synced write is a merge on
  a field only its author writes.
- **Channel traffic:** none. Live updates come from synced documents.
- **Identity writes** (name, colour, Raft name) go through the platform's identity service, not through this
  kit's collections.

### 5.2 Device-local state

| Key | Store | Shape | Purpose |
|---|---|---|---|
| `oh.locker.raftkey` | IndexedDB (`idb-keyval`) | `{ words: string[]; madeAt: number; checked?: true }` | the six words, this phone only |
| `locker.persistAsked` | `@/core/prefs` | `boolean` | call `persist()` once |
| `locker.health` | `@/core/prefs` | `{ day: DayKey; tucked: boolean; bothIn: boolean; ceiling: boolean }[]` (max 56) | diagnostics signals |
| `locker.lastSync` | `@/core/prefs` | `number` | "Last synced" |
| `locker.linkedOnce` | `@/core/prefs` | `boolean` | another device was linked from this phone, or this phone came aboard by a link |
| `locker.lastExport` | `@/core/prefs` | `{ at: number; bytes: number; photos: boolean }` | "Last saved a copy on…" |
| `locker.pass` | `@/core/prefs` | `{ code: string; goodUntil: number }` | re-show a pass I issued after a reload; cleared when used, cancelled or past |

### 5.3 Worker side [server]: a proposal for the lead, not this kit's to build

Do not create these files or tables. Attach this section to the request in section 0; the first two endpoints are the
ones that matter.

D1 tables (one migration, `worker/migrations/00xx_locker.sql`):

```sql
CREATE TABLE recovery_keys (
  member_id TEXT PRIMARY KEY, raft_id TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE, made_at INTEGER NOT NULL);
CREATE TABLE recovery_prefs (member_id TEXT PRIMARY KEY, allow_passes INTEGER NOT NULL DEFAULT 1);
CREATE TABLE boarding_passes (
  id TEXT PRIMARY KEY, raft_id TEXT NOT NULL, for_member TEXT NOT NULL, issued_by TEXT NOT NULL,
  code_hash TEXT NOT NULL UNIQUE,            -- SHA-256 of the 8-character code
  issued_at INTEGER NOT NULL, good_until INTEGER NOT NULL,
  used_at INTEGER, used_device TEXT, cancelled_at INTEGER);
CREATE TABLE redeem_failures (addr_hash TEXT NOT NULL, at INTEGER NOT NULL);   -- rate limit, pruned hourly
CREATE TABLE raft_leave (
  raft_id TEXT NOT NULL, member_id TEXT NOT NULL, left_at INTEGER NOT NULL,
  purge_at INTEGER NOT NULL, erase_private INTEGER NOT NULL, PRIMARY KEY (raft_id, member_id));
```

The platform's device/session table needs these columns (request in section 11): `label`, `kind`, `added_at`,
`last_seen_at`, `via`, `private_hold_until`.

Endpoints (JSON; "auth" = a valid session token; all times are server milliseconds):

| Method and path | Auth | Body → result | Rules |
|---|---|---|---|
| `PUT /api/recovery/key` | yes, not held | `{ keyHash }` → `{ madeAt }` | upsert; replaces the old hash |
| `GET /api/recovery/state` | yes | → `{ hasKey, allowPasses, partnerAllowsPasses, pass?: { goodUntil, usedAt? } }` | `pass` = the live or last pass I issued; `partnerAllowsPasses` is the only fact about the partner's recovery this returns |
| `PUT /api/recovery/prefs` | yes, not held | `{ allowPasses }` → `{ allowPasses }` | turning off requires a key |
| `POST /api/recovery/pass` | yes, not held | → `{ code, goodUntil }` | 4.5 issuing rules |
| `DELETE /api/recovery/pass` | yes | → `{}` | cancels my live pass |
| `POST /api/recovery/redeem` | no | `{ kind, keyHash? , code?, label, deviceKind, replaceDeviceId? }` → `{ token, memberId, raftId, heldUntil? }` or an error reason | 4.4, 4.5; cancels a leave by that member; writes the notices |
| `POST /api/recovery/hold/lift` | yes, held | `{ keyHash }` → `{}` | hash must match the member's key |
| `POST /api/recovery/hold/approve` | yes, not held | `{ deviceId }` → `{}` | same member only |
| `GET /api/devices` | yes | → `Device[]` (own devices only) | |
| `PATCH /api/devices/:id` | yes | `{ label }` | own device only |
| `DELETE /api/devices/:id` | yes, not held (a held phone may remove only itself) | → `{}` | revokes that session |
| `POST /api/raft/leave` | yes, not held | `{ erasePrivateNow }` → `{ purgeAt }` or `{ removed: true }` | 4.7 |
| `POST /api/raft/remove-now` | yes, not held | → `{ removed: true }` | only while winding down, by the remaining member |

Server-side rules the sync layer must apply for a session with `private_hold_until > now`: a private document
by this member is readable only if `created_at >= session.created_at`; a write to an older private document is
refused with `held`.

---

## 6. Content needed

All strings live in `src/kits/meta-settings/strings.ts` as a flat record and pass `lintCopy`. Tone: `plain` for
most of the Locker, `calm` for recovery, leaving and anything about data. No puns on calm screens. About 170
strings in total. Use `{partner}` from `useNames()`; when it is null, the variants written for "your partner".

### 6.1 General strings (about 90; examples)

| Key | Text |
|---|---|
| `index.title` | The Locker |
| `index.outbox` | {n} changes waiting to sync |
| `offline.needs` | This one needs a connection. |
| `pace.note` | Only you see this. Change it any day. |
| `away.note` | No reason asked. Nothing is counted against either of you while you're away. |
| `privacy.none` | There is no setting that lets either of you read the other's activity. It doesn't exist. |
| `privacy.fromNowOn` | This changes what's shared from now on. Earlier things stay where they are. |
| `aboard.err.unknown` | That didn't match. Check the words and try once more. |
| `aboard.err.expired` | That pass has run out. Ask for a fresh one. |
| `aboard.err.used` | That pass has already been used. |
| `aboard.err.rate` | Let's pause there. Try again after {time}. |
| `aboard.err.ended` | That Raft has been put away. |
| `held.card` | Your private pages arrive on {date}. Have your Raft key? Bring them aboard now. |
| `key.replaceWarn` | Your old key stops working the moment you make a new one. |

### 6.2 The "what they see" map (35 lines)

Structure: 18 topic lines (6 topics × 3 levels), 8 always-shared lines, 6 never-shared lines, 3 "nobody else"
lines. Each is one sentence, second person, present tense, says what is seen, never judges a choice.

Topic lines (write all 18; examples):

| Topic / level | Line |
|---|---|
| mood / private | Your check-ins stay with you. {partner} sees nothing about them. |
| mood / summary | {partner} sees the sea state you picked, like "a bit choppy". Not your words. |
| mood / full | {partner} sees the sea state and your feeling word, on check-ins you share. |
| goals / summary | {partner} sees that you tended a few things today, not which ones. |
| journal / private | Your pages are yours. {partner} can't see that you wrote. |
| journal / full | {partner} sees a page's title, and its words only when you share that page yourself. |
| play / summary | {partner} sees that you played, not what or how it went. |
| presence / private | Your otter naps unless you two are in something live together. |
| presence / summary | {partner} sees whether you're here. Nothing more. |
| purchases / summary | {partner} sees that you picked up something new, not what or for how much. |

Always shared (8): chat and notes you send; shared lists and plans; anything you play together; both otters and
the Cove; Together Days and the Tide Chart; Pearls and your Bond level; your name and colour; whether you've gone
ashore.

Only you (6): your Pace; your notification choices and quiet tide; drafts and sealed answers until they open;
what you searched for and opened lately; which phones you use and when you last opened the app; your Raft key.

Nobody else (3; also shown in About): "No ads and nothing sold." "Nothing about how you use the app leaves your
phones." "No accounts and no email. The two of you are the only members."

### 6.3 Mutual switch catalog (2 built in)

| id | Title | Blurb | Sealed | Row states |
|---|---|---|---|---|
| `tier.spicy` | Spicier cards | Adds flirtier, grown-up prompts and decks to games and questions. Everything else stays as it is. | yes | see below |
| `packs.holidays` | Holiday packs | Adds decks and decor themed on named holidays. Off to begin with, because not everyone keeps the same ones. | no | see below |

Row state copy (shared by every switch):

| State | Line under the switch |
|---|---|
| mine off | Off. It opens only when you've both turned your own key. |
| mine on, closed | Your key is in. This opens when you've both turned yours. |
| open | Open for you both. Either of you can close it any time. |
| solo float | Two-key switches open once you're both aboard. |

Detail sheet (one paragraph per switch, about 60 words): what opens, where it appears, that closing is instant
and silent, and the offline caveat from 4.3 rule 8.

### 6.4 Raft-key word list (1,024 words)

File `src/kits/meta-settings/content/keywords.ts`, a frozen array of exactly 1,024 strings. Rules, all enforced
by a unit test: lower-case a–z only; 3 to 7 letters; all unique; every word unique in its first four letters
(so two typed letters narrow the suggestions fast and four identify the word); no plurals of another listed word;
no pairs that sound alike (not both "sea" and "see"); no words spelt differently in British and American English;
no names, brands, insults, body parts, or words about illness, religion, politics, money or alcohol. Tone:
everyday, concrete, slightly cozy. Examples: `kelp`, `pebble`, `quilt`, `ember`, `willow`, `biscuit`, `lantern`,
`mango`, `otter`, `thimble`.

### 6.5 Leaving copy (3 steps plus 4 follow-ups; write in full, `calm` tone)

- v1 step 1 title: "Putting the Raft away". Body: "This gives {partner} thirty days' notice. Until {date} everything
  works as it does now, and either of you can keep the Raft with one tap. After that, either of you can remove it for
  good, for both of you." Buttons: "Continue" / "Stay".
- v1 partner notice: "{name} has given notice to put the Raft away. Nothing is removed before {date}. You can keep it,
  or save a copy, any time."
- [server] step 1 title: "Leaving the Raft". Body: "If you leave, this phone signs out and your access ends. {partner}
  keeps everything the two of you shared until {date}. After that, it is removed for good. Until then you can
  come back with your Raft key." Buttons: "Continue" / "Stay".
- Step 2 title: "Save a copy first?" Body: "One file with everything shared and your own private pages." Buttons:
  "Save a copy" / "Continue without a copy".
- Step 3 title: "Ready when you are". Checkbox: "Also erase my private pages right away". Buttons: "Hold to
  leave" / "Not now".
- After: "You've stepped off. You can come back until {date} with your Raft key."
- Partner card: "{name} has stepped off the Raft. Everything here stays as it is until {date}. You can save a
  copy any time."
- Second leaver warning: "{name} already stepped off. If you leave too, everything shared is removed right away."
- After removal: "That Raft has been put away. If you saved a copy, it's in your files."

### 6.6 System-settings paths for denied notifications (4 variants)

| Where | Path text |
|---|---|
| iPhone or iPad, installed | Settings → Notifications → Otter Half → Allow Notifications |
| Android, installed | Press and hold the Otter Half icon → App info → Notifications |
| Android, in Chrome | Chrome menu → Settings → Site settings → Notifications → find this site |
| Computer | The padlock or settings icon beside the address → Notifications → Allow |

### 6.7 Export `README.txt` (about 120 words)

Plain text: what the file is, the date, that `raft.json` holds every shared collection plus the exporter's own
private pages and nobody else's, that photos sit in `photos/` named by id, and that the format is plain JSON
anyone can open. No marketing, no otter voice.

---

## 7. Rewards, notifications, feed moments and stats

**Rewards:** none. Changing a setting, making a Raft key, exporting and leaving grant nothing. (The onboarding
`raft-key` plank is owned and rewarded by `meta-onboarding`, which reads `useRaftKeyStatus()`.)

**Feed moments:** none, ever. Privacy changes, switches, devices, recovery and leaving never post to the Wake.

**Notices sent** (all through `notify.send`). v1 sends `consent.open`, `consent.invite`, `raft.left` (the notice text of
6.5), `raft.back` ("{name} would like to keep the Raft.") and `raft.renamed`; the `device.*` kinds are [server]:

| Kind | To | Class | Sealed | Actionable | Text |
|---|---|---|---|---|---|
| `consent.open` | partner | `partner` | per switch | no | "{title} is open for you both" |
| `consent.invite` | partner | `partner` | per switch | no | "{me} turned their key for {title}" / "Yours is in the Locker, if and when you like. No reply needed." |
| `device.key` | my other phones | `app` | no | no | "A new phone came aboard with your Raft key on {date}. If that wasn't you, make a new key." |
| `device.joined` | partner | `partner` | no | no | "{name} is aboard on a new phone." |
| `device.pass` | my other phones | `app` | no | yes (tag `device:<id>`; resolved by "That's me" or "Remove it") | "A new phone came aboard as you on {date}, with a boarding pass from {partner}." |
| `raft.left` | partner | `partner` | no | no | "{name} has stepped off the Raft. Everything here stays as it is until {date}." |
| `raft.back` | partner | `partner` | no | no | "{name} is back aboard." |
| `raft.renamed` | partner | toast only when present | no | no | "The Raft has a new name: {raft}." |

Never sent: anything when a key is turned off; anything about a level change; anything asking a partner to make a
Raft key, turn a key or change a setting.

**Stats:** none shared. The three health signals are device-local and visible only in diagnostics.

---

## 8. Juice and delight

The Locker is the quiet room; delight is small and exact.

- **Index.** My otter leans on the header and blinks. Rows slide in 12 px with a 20 ms stagger (off with reduced
  motion).
- **Switches.** Native switch movement; the value line under a row cross-fades in 150 ms.
- **Two-key row.** Two small key slots sit at the right of the row. Turning my key rotates my slot a quarter
  turn (220 ms, ease-out) with one soft wooden click (WebAudio: a 90 ms filtered noise burst at about 1.8 kHz)
  and a 10 ms haptic tick. When the switch opens, both slots glow for 600 ms and a two-note rising chime plays
  once (660 Hz then 880 Hz sine, 120 ms each). The second slot never animates on its own, so it gives nothing
  away. Closing is silent and instant.
- **Share level picker.** The sentence under the control cross-fades to the new level's line, so the consequence
  is read as the thumb moves.
- **Raft key.** On making, the six words arrive one by one (80 ms apart) like tiles being set down, each with a
  faint tick. The check question answers with a small tick, no fanfare.
- **Boarding pass.** The code draws as a ticket with a perforated edge (SVG). When it is used, the ticket gets a
  small stamp mark and the otter gives one wave on the issuer's screen.
- **Tide pool.** A still pool with a few pebbles (SVG); a single slow ripple when a sync completes.
- **Export.** The progress line counts; when the file is ready a small rolled chart icon ties itself with a
  ribbon (400 ms).
- **Calm screens.** Leaving, removing a device, a held device, removal: no otter animation, no sound, no haptics,
  no colour accents beyond the neutral palette.

---

## 9. Accessibility and settings

- Every toggle is a real `<input type="checkbox" role="switch">` with a visible `<label>`; hints are linked with
  `aria-describedby`. Choice lists are real radio groups in a `fieldset` with a `legend`; segment controls are
  radio groups styled as segments, operable with arrow keys.
- Two-key rows announce: "{title}. Your key, on. Not open yet." / "Open for you both." The key slots are
  decorative (`aria-hidden`).
- `HoldButton` always offers a non-timed alternative: a "Tap twice instead" text button beneath it that asks for a
  second confirming tap. Hold progress is also announced ("Keep holding" then "Done").
- Targets are at least 44 × 44 px; rows are at least 52 px tall; nothing important sits in the bottom 16 px above
  the safe area.
- Text scales with the system font size up to 200% without clipping; rows wrap to two lines; the six key words
  reflow from 2 × 3 to 1 × 6.
- Colour is never the only signal: the selected swatch has a check and a name label; the partner's swatch has a
  text tag; switch states have text lines.
- Reduced motion (the pref or the system setting) removes staggers, rotations, ripples and the word-by-word
  reveal; cross-fades become instant.
- The Raft key reveal is not announced automatically by screen readers; a "Read my words aloud" button is
  provided so it happens only on request.
- Times follow the phone's 12 or 24 hour setting; dates use `dateLabel`. No countdowns anywhere: validity is a
  clock time ("Good until 14:30"), holds and grace periods are dates.
- Contrast: body text at least 4.5:1 in both themes; the calm-danger tone is a muted clay, never bright red.
- Focus moves to the page title on route change; after an error it moves to the error line.

Settings this kit itself adds: share levels, mutual switch keys, "boarding passes for me", device labels,
"include photos". Everything else on its screens belongs to another kit or to device prefs.

---

## 10. Acceptance checklist

1. `/settings` lists the built-in sections in the order of 3.7 with live one-line values, renders every block of the
   `settings.sections` slot, and a section from a manifest's `settings` appears under "Features", opens at `/settings/x/:id` and survives a thrown error
   inside its `render` without breaking the Locker.
2. Sound, music, haptics, theme and reduced motion are real switch inputs bound to `@/core/prefs`; changing one
   on phone A changes nothing on phone B.
3. All synced settings except names and colours can be changed in airplane mode, show "Saved on this phone", and reach the server after
   reconnecting; the index shows the waiting-to-sync chip in between.
4. `computeActive` passes the 16-row truth table, and `canLetThemKnow` passes its table (on-period, 30-day gap,
   no partner, already open).
5. **Two phones, switch:** A turns the Spicier cards key on: A reads "Your key is in…", B's row and B's app are
   unchanged and B receives nothing. A taps "Let them know": B gets exactly one inbox item, not in the Waiting
   tray, with sealed text on the lock screen; A's button is disabled with the date. B turns their key on: both
   rows read "Open for you both" within a second, spicy manifests appear in the hub on both, and A gets one
   "open for you both" notice.
6. **Two phones, switch off:** with the switch open and a gated card on B's screen, A turns their key off: A's
   content hides at once; B's card is replaced by the fallback as soon as the write syncs; B receives no notice,
   toast or feed line; B's row reads "Your key is in…". No screen or document read through the API exposes the
   other key at any point.
7. With mood at `private`, a check-in on A writes no shared document and no feed item; at `summary`, B sees only
   the sea-state line; at `full` with the item dial on private, nothing is shared (`effectiveShare` takes the
   stricter). `partnerMaySee` returns `private` for every topic before the privacy document has loaded.
8. Setting presence to "here or not" makes B see A as here with no area; "napping" makes B see A as not here
   except while both are in a live session; a notice sent to A while napping still toasts in A's open app.
9. The what-they-see map changes its sentences the moment a level changes, and contains no control that shows or
   changes anything about the partner.
10. v1: "Link another device" shows a code and QR with a clock time; entering it on a fresh browser signs that device
    in as me with my private pages; the Recovery row then reads "Another device linked". No Raft key, boarding pass or
    device-list control is visible anywhere. [server] Raft key: making shows six words from the list and a QR; the server stores only a hash; entering the words
    on a fresh install at `/aboard` restores the member with private pages immediately; making a new key makes
    the old words fail with the `unknown` line; the ninth wrong attempt in an hour shows a clock time.
11. [server] **Two phones, boarding pass:** A's phone is wiped. B issues a pass (hold to issue), sees the code and "Good
    until HH:MM". A enters it at `/aboard`: A is in, sees all shared data, sees the held card with a date, and
    cannot read earlier private pages. B's screen flips to "Used". A second entry of the same code says it has
    been used. Entering A's Raft key on the held phone brings the private pages at once.
12. [server] A held phone cannot issue passes, change recovery prefs, remove other phones or leave; each control explains
    with a date. Another of A's phones shows "That's me" / "Remove it", and each does what it says.
13. [server] With three phones, a Raft-key redeem lists them and replaces the chosen one; "Remove this phone" is disabled
    when it is the only way in and there is no key and no partner who may issue a pass.
14. `buildExport` unit test: given a fixture with the partner's private documents, a partner-authored sealed
    document, the consent document and both inboxes, the output contains none of the partner's private data, the
    sealed body is absent, the consent entry holds only `mine` and `active`, and only my notices remain.
15. Export on a phone: "Prepare the file" then "Save or share" opens the share sheet (or downloads where files
    cannot be shared); with photos the result is one `.zip` that a desktop unzip tool opens, containing
    `raft.json`, `README.txt` and the photos; offline, the button is disabled with its one line.
16. Tide pool shows protected state, size, last sync and outbox truthfully, and no row the platform cannot answer.
17. **Two phones, putting away:** A gives notice after the three calm steps (export offered, neither button shaming).
    Both see one card with the date, B gets one notice, both keep using the app, mutual switches read closed, and A
    has no way to remove anything before the date. B taps "Keep the Raft": both return to together and the switches
    reopen. Separately: B holds "Remove everything now" and both phones end signed out. With the clock past `purgeAt`
    nothing is removed until someone holds the button.
18. Notifications screen: each of the six push states shows its card and action; a denied state shows the path
    for the current platform; class C cannot be on without a digest time.
19. Tapping the version seven times opens diagnostics with viewport, safe-area, storage, sync and push values and
    the three local signals; "Copy all" contains no names or content.
20. `copy.lint.test.ts` passes over `strings.ts`; no string contains a countdown, a guilt phrase or a sentence
    about what the partner has not done; all screens pass at 360 px width, 200% text and with reduced motion.

---

## 11. Build notes

**Size.** L: about 2,400 lines in v1 (the [server] screens are not built), plus the word list when Raft keys come.

**Suggested files** (`src/kits/meta-settings/`):

| File | Contents | About |
|---|---|---|
| `index.ts`, `shell.ts` | public exports; the shell extension of section 0 | 90 |
| `strings.ts` | all copy | 260 |
| `privacy/levels.ts` | types, defaults, `minLevel`, `effectiveShare`, `byShareLevel`, `shapePresence` (pure) | 110 |
| `privacy/store.ts` | privacy document cache, `useShareLevel`, `partnerMaySee`, `postIfShared`, readiness | 130 |
| `privacy/ShareLevelPicker.tsx`, `WhatTheySeeMap.tsx`, `map-lines.ts` | picker, hint, map and its lines | 260 |
| `consent/logic.ts` | `computeActive`, `canLetThemKnow` (pure) | 50 |
| `consent/store.ts` | definitions, `useMutualSwitch`, `isSwitchActive`, notices | 160 |
| `consent/MutualSwitchRow.tsx`, `MutualGate.tsx` | row with key slots, gate | 170 |
| `sections/registry.ts`, `sections/rows.tsx` | section registry, row primitives, `HoldButton` | 300 |
| `screens/SettingsScreen.tsx` | nested router and index | 180 |
| `screens/You.tsx`, `Raft.tsx`, `Pace.tsx`, `Notifications.tsx`, `Feel.tsx`, `Privacy.tsx`, `Away.tsx`, `About.tsx`, `Diagnostics.tsx` | built-in sections | 620 |
| `recovery/words.ts`, `recovery/pass.ts`, `recovery/device.ts` | pure helpers | 120 |
| `recovery/hooks.ts` | `linkAnotherDevice`, the "not available" answers | 80 |
| `recovery/RecoveryPanel.tsx`, `Devices.tsx`, `ComeAboardScreen.tsx` (later `KeyScreen.tsx`, `PassScreen.tsx`) | screens | 260 |
| `data/health.ts`, `data/StorageHealth.tsx` | storage health | 150 |
| `data/export.ts` (pure `buildExport`), `data/zip.ts`, `data/exportRaft.ts`, `data/deliver.ts` | export | 330 |
| `data/Leave.tsx`, `data/life.ts`, `runtime/LockerRuntime.tsx`, `runtime/homeCard.tsx` | leaving, runtime | 260 |
| `content/keywords.ts` | 1,024 words, with the Raft key | data |

**Pure logic that needs unit tests.**

- `computeActive`: the full 16-row truth table. `canLetThemKnow`: on-period and 30-day rules.
- `minLevel`, `effectiveShare`, `byShareLevel`, `shapePresence`: every topic × level × item-level combination;
  fail-closed before load.
- `buildExport`: the fixture test of checklist item 14, plus rule order (private lock cannot be overridden),
  `include: false`, document sorting, file name and slug.
- `zip.ts`: CRC-32 against known vectors; a two-file archive compared byte for byte with a fixture.
- `normalizeWords`, `wordsToKeyHash` (a fixed vector), index sampling without modulo bias, the word-list rules of
  6.4.
- `normalizePassCode`, alphabet membership; `deviceKindFromUA` over ten sample user agents.
- The life document's transitions (give notice, keep, remove by P, remove after the date, M too early) with an
  injected clock.
- `copy.lint.test.ts` over `strings.ts`.

**Platform services used:** see section 0.

**Requests to other owners.**

| To | Request |
|---|---|
| Shell (lead) | Pass outgoing presence through `shapePresence` and treat a running quiet tide as not here. |
| Worker (lead) | `docs/requests/meta-settings--raft-key.md` (section 0). Everything else in 5.3 can wait. |
| `meta-onboarding` | A quiet link "Been here before? Come back aboard" to `/aboard` on the welcome screen. |
| `meta-push` | Contribute the push card of 4.8 to the slot `meta-settings.push`. |
| `meta-notify` | Nothing: `useNotifyPrefs` matches 4.8. |
| Shops in any domain | Gate purchase feed lines with `postIfShared('purchases', …)`. |
| `meta-hub` | Filter `contentTier: 'spicy'` with `isSwitchActive('tier.spicy')` (hook form in components). |
| `us-seal-kit`, any module with sealed or secret shared documents | Register an `ExportRule` so unopened partner content is redacted (the default covers `data.sealed === true`). |
| Overview (6.9) | Record the additions marked **new** in section 3, and the `/aboard` route. |

**Risks.**

- **File sharing on iOS.** `navigator.share` with files was not re-confirmed for installed apps; the download
  fallback must be tested on a real device, including where the file lands.
- **Large photo exports.** Memory and share-sheet limits on older phones. Mitigation: store-only zip from Blob
  parts, sequential fetch, the size line, and export without photos always available.
- **A lost only phone is a lost seat in v1.** Mitigation: the "One phone only" line and the Raft key request. Never
  ship a boarding pass without the hold.
- **Source-side privacy relies on every feature calling the kit.** Mitigation: `postIfShared` and
  `effectiveShare` are the easy path, the review gate for specs checks the table in 4.2, and the fail-closed
  default.
- **Two keys in one shared document** (4.3 rule 9). Accepted for v1.
- **Removing the Raft is irreversible.** Mitigation: the notice, a hold, a fresh online read before the call, export
  offered, and never on a timer.

**v1 (must have).** The index and every built-in section; share levels with the map; mutual switches with the two
built-ins, "let them know" and `MutualGate`; linking another device, signing out, `/aboard` with a link code; tide
pool; export as JSON and as zip with photos; putting the Raft away with the 30-day notice; diagnostics; all v1 tests
above.

**Later.**

- Everything marked [server], starting with the Raft key.
- A readable keepsake-book export (HTML) and an importer for export files.
- Per-feature notification kinds inside each class.
- A sweep that tucks away earlier posts when a level is lowered.
- Server-side combining of mutual keys so a stored key never reaches the other phone.
- "Send a test notification"; text-size and sound-volume controls.
- A passkey or device-lock check before showing the Raft key; a printable key card.
- Carrying one's own otter and private pages into a new Raft after leaving.
- More than three devices per member.

---

## 12. Changes (after review against PLATFORM.md)

- New section 0. No Worker code: `worker/src/recovery` and `worker/src/life` are out. Raft key, boarding pass, the hold
  and the device list are a later [server] stage; their types and pure helpers stay, their controls are not rendered.
- The way back in v1 is `session.linkDevice()` / `claimDevice()`.
- Leaving became "putting the Raft away": a 30-day notice in `meta-settings.life/raft`, written by the phones. New
  exports `linkAnotherDevice` and `keepRaft`.
- Mutual keys live in the platform's opt-in store under the same ids; `ConsentDoc` keeps `onAt` and `notice` only.
- Feature sections come from the manifest's `settings` loader; kits use the `settings.sections` slot, which this
  screen must render. Push arrives through the slot `meta-settings.push`. Icons are emoji.
- `purchases` covers feed lines only (one shared wallet). `discreetPreviews` is `discreet`. Colours are the UI kit's
  eight. Export needs a connection.
