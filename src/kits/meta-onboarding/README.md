# Launch Day (`@/kits/meta-onboarding`)

Everything between "I opened a link" and "this is ours": installing, starting a Raft, the tide code, "is this your
person?", the welcome basket, the first question, and a first week of seven crates and a few planks.
Spec: `docs/specs/meta/meta-onboarding.md`.

- **Demo, no sign-in:** `/src/kits/meta-onboarding/dev/demo.html` (`?s=<scene>&theme=light|dark&bare=1`; scene ids are
  the keys of `SCENES` in `dev/scenes.ts`; `&otters=plain` shows it without the pet kit).
- **Two phones, real server:** `node scripts/play.mjs meta-onboarding`.

## Using it

The app gets all of it through `shell.ts`: the routes `/install`, `/join`, `/join/:code`, `/welcome` and `/welcome/*`
(fullscreen), an `app.overlay` block, two `home.cards`, a `settings.sections` block, `meta-home.invite` and
`meta-recap.sources`. Other modules mostly need two hooks:

```tsx
import { usePairing, useJourney, ConceptLine } from '@/kits/meta-onboarding';

const { state } = usePairing();              // 'no-raft' | 'solo-float' | 'awaiting-confirm' | 'paired'
const solo = state === 'solo-float';

const { pairedAt, journeyDay } = useJourney();

<ConceptLine concept="shells" />             // one sentence, the first time only, once per member
```

`awaiting-confirm` means two people are aboard and everything works. Do not hold anything back until `paired`.

### Pairing

```ts
usePairing(): {
  state; code?: string; codeExpiresAt?: number;       // raw symbols, only while solo with a live code
  firstAboard?: MemberId; askMeToConfirm: boolean;
  regenerate(): Promise<string>;                      // the old code dies; throws OfflineError without a network
  join(code): Promise<JoinResult>;                    // { ok: true } | { ok: false, reason }
  peek(code): Promise<PeekResult>;                    // whose Raft it is; uses nothing up
  confirmPartner(isMyPerson: boolean): Promise<void>;
  share(): Promise<'shared' | 'copied' | 'dismissed'>; // inside a tap handler
}
type JoinFailure = 'unknown' | 'expired' | 'full' | 'offline' | 'slow-down';
```

### First week

```ts
useJourney(): {
  crates: Crate[]; planks: Plank[]; journeyDay: number; pairedAt?: number;
  todayDone; allOpened; raftBuilt: boolean;
  open(crateId): Promise<void>; openAll(): Promise<void>;
}
useBasket(): { basket; from?; canPack; saveDraft(kind, value); tuck(kind); untuck(kind); open() }
useFirstQuestion(): { question; offered; mine?; theirs?; theirsWaiting; choose(id); answer(text) }
useConceptIntro(concept): { due; line; done() }
```

`saveDraft('note', text)`, `saveDraft('gift', { giftId, tag? })`, `saveDraft('answer', { questionId, text })`.
`theirs` is undefined until `mine` exists, and the server enforces it.

### Pure helpers

```ts
import { formatTideCode, extractTideCode, isTideCode, resolveGate, detectPlatform } from '@/kits/meta-onboarding';

formatTideCode('K7M4QX');                                           // 'K7M 4QX'
extractTideCode('come aboard: https://x.test/join?c=K7M4QX');       // 'K7M4QX'
isTideCode('K7M4Q0');                                               // false: no 0, O, 1, I, L, ...
resolveGate({ path: '/', search: '', standalone: true, platform: 'ios-safari', hasSession: false,
  removed: false, installSkipped: false });                         // { kind: 'redirect', to: '/welcome' }
```

Also: `TIDE_ALPHABET`, `TIDE_CODE_LENGTH`, `generateTideCode(randomBytes)`, `normalizeTideCode`, `spellTideCode`,
`inviteUrl(origin, code)`, `isStandalone()`, `captureInstallPrompt()`, `useInstallState()`. `tideCode.ts` imports
nothing, so the Worker could use it.

### Components

`WelcomeFlow`, `InstallCoach`, `JoinScreen` (whole screens), `OnboardingGate` (applies `resolveGate` to its children),
`OnboardingHost` (mount once while signed in), `InviteChip`, `CratesCard`, `PlanksCard` (each hides itself),
`useOnboardingHomeCards()`, `OnboardingHomeSlot`.

`registerOnboardingSlots({ OtterCreator, OtterFigure, otterProblem, finishOtter, grantItem, push })` replaces how this
kit draws otters, grants gifts and asks about nudges. `live/` already plugs in the pet kit. A module that can put the
six `gift.*` items and the raft charm into the pet catalogue registers `grantItem(ref, memberId)`.

## Data

| Document | Who writes | Content |
|---|---|---|
| `meta-onboarding.journey/raft` | either, set-once fields | `{ v, startedAt, launched?, firstQuestionId?, pairedAt?, raftBuiltAt?, firstOpened?, bothOpened? }`; the last two guard a feed line and a count |
| `meta-onboarding.journey/confirm` | the first member, once | `{ memberId, by }` |
| `meta-onboarding.crates/{crate}.{member}` | that member | `{ crateId, memberId }` |
| `meta-onboarding.planks/{member}` | that member | `{ installed?, otter?, nudges?, firstTouch?, raftKey?, auto?, charm? }`, only ever true |
| `meta-onboarding.basket/note`, `/gift` | packer; receiver sets `openedAt` | `{ kind, from, text }` or `{ kind, from, giftId, tag? }` |
| `meta-onboarding.basket/note.draft`, `/gift.draft` | packer, private | the same, before it is tucked in |
| `meta-onboarding.firstq/{member}` | that member, `sealed: 'first-question'` | `{ memberId, questionId, text, viaBasket? }` |
| `meta-onboarding.firstq/{member}.draft` | that member, private | the same |
| `meta-onboarding.me/{member}` | that member, private | what I have seen and hidden, and marks of what I was given (`answered`, `touchPaid`, `builtPaid`, `giftGiven`, `charmGiven`), each written after the giving went through |

Until both have answered, my person's `firstq` document arrives `locked` with `data: null`.

On the phone (`PREFS` in `docs.ts`): the welcome draft, a code waiting for a network, a join that was sent but
never answered (`attempt`), a "yes" waiting for a network, the invite ticket, the otter draft, and the plan of an unfinished restart.

## How it is put together

`ports.ts` is the seam. Screens, `ops/` and hooks only know `Env`; `live/` is the one folder that imports the SDK, the
services, the facades and the other kits. `testing/` holds an in-memory server and two pretend phones, used by the unit
tests and the demo alike. `ops/flow.ts` runs launching and joining outside React, because the shell replaces its tree
when a session appears.

`ops/settle.ts` works out from the documents what no single phone can know as it happens: both answered or opened the
same crate in the same moment, or a reward did not go through. `OnboardingHost` runs it whenever something changed;
everything in it is safe to repeat. A new "when both have …" belongs there, not in the action of whoever came second.

After an offline failure `runJoin` keeps the attempt, because the seat may already be taken by this very phone. Try
again, the next start and a returning signal send the join again (`canResume`) instead of looking at the code, which
would only say "full".

**Do**

- Read `usePairing().state` instead of counting members.
- Put new sentences in `strings.ts`; the copy lint reads them there.
- Pass `identityContractSuite` (`testing/contract.ts`) with any new identity adapter.

**Don't**

- Don't call `session.createSpace`, `joinSpace`, `invite` or `deleteSpace` elsewhere: the ticket, the trial marker and
  the restart plan would not know.
- Don't seal a `firstq` document that exists already. A seal only counts when a document is created.
- Don't gate a feature on a crate or a plank. They are introductions.

## Different from the spec

- **Nudges** use `usePush()` and `PushExplainerSheet` from `@/kits/meta-push`, loaded when first needed, as
  `meta-push`'s own spec says. The `meta-onboarding.nudges` slot of section 0 has no block filling it.
- **Starting over.** The button reads "Set out again": the copy rules reserve "start over" as streak language. It is a
  second, separate step with an explanation and the Locker's hold button. A pet-otter name changed between launching and
  declining goes back to the one chosen at launch.
- **Otters.** With the pet kit present its creator appears as it is, with its own preview, and Next waits for a valid
  name. The creator's stacked layout is used: two columns leave too little room at 360 px. The finished otter is also saved as the member's pet profile, so nobody makes an otter twice. Two optional
  slots were added for this: `otterProblem` and `finishOtter`.
- **Raft key day** is "later" in the spec and is in, because the server keeps keys now: plank, banner from day three and
  `/welcome/raft-key` show while `useRaftKeyStatus().available` is true (`meta-settings`). Without keys the plank lays
  itself.
- **Settings** rows show only when they lead somewhere: invite while solo, crates once paired, install in a browser tab.
- **Crate links** use the hub's current addresses (`/together`, `/cove`, `/play`, `/adventure`) when a feature is not
  in the build. Crate 7 is titled "The Pearls crate".
- **Android's install button** needs `beforeinstallprompt`, which fires before a kit is loaded. `shell.ts` is loaded
  with the app, so a few lines there keep the event for `platform.ts`. When the browser offers nothing, the two written
  steps show. The shell keeping one event for everybody would be tidier:
  `docs/requests/meta-onboarding--install-prompt.md`.
- **Moving into the iPhone app:** "Bring this Raft to the app" shows a ten-minute link code on the install screen, and the new app takes it under Come back aboard (`/aboard`, from `meta-settings`).
- **Back ashore** says only that this phone is not on that Raft any more, and has the way to `/aboard` as well. The SDK
  cannot tell being set ashore from signing out (`docs/requests/meta-onboarding--signout-reason.md`).
- **Things kept back.** "Keep them" in the ceremony leaves the drafts in the basket, which gets "Hand it over" and "Let
  it go" for each, and a row in the Locker.
- **Gifts and the charm** have no catalogue items yet, so the basket promises no place in the Cove. They are given as
  soon as somebody registers `grantItem`, also to people who opened theirs before.
- **The pairing line in the Wake** leaves the Raft's name out when the feed's copy lint would refuse it.
- **Opening the basket** is a compare-and-set online, as the spec has it. At sea the mark is a merge that waits in the
  queue, so the basket still opens. Taking something out again needs the network.
- **Copy** changed to pass the lint: "{name} joined the Raft", "We tied the Raft. Aboard {raft}: {a} and {b}.", the
  small-luxury question, and the resend chip ("Invite sent · see code").
- **`useJourney().pairedAt`** is an addition; the recap and Raft Day read it.
- **Wire types.** `peek` may be `null`: a Worker from before `/api/spaces/peek` cannot say whose code it is. `/join`
  then asks "It's from my person", and "Two of a kind" sorts out a colour both picked.
- **Codes** have eight symbols on the Raft's server (six in the spec) and last seven days. Both lengths are read.

Requests: `docs/requests/meta-onboarding--identity.md`, `--install-prompt.md`, `--raft-key.md`,
`--signout-writes.md`, `--home-ring-button.md`,
`--signed-out-toast.md`, `--signout-reason.md`, `--feed-couple-words.md`, `--welcome-gifts.md`.
