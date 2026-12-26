# meta-notify: Bottle Post and the Wake

One inbox, one feed and one toast host for the whole app. **Bottle Post** holds what somebody or something left for you;
**the Wake** holds what the two of you did. Import the facades, never this folder:

```ts
import { notify, WaitingTray, useInbox } from '@/core/notify';
import { feed, WakeFeed, ReactionBar } from '@/core/feed';
```

Everything is stored through the section 11 services: a bottle *is* a `core.inbox` item, a moment *is* a `core.activity`
item. This kit adds documents beside them, so `notify.partner` of `@/core/services` and `notify.send` meet in one inbox.

- [Send a bottle](#send-a-bottle) · [Post to the Wake](#post-to-the-wake) · [Screens and hooks](#screens-and-hooks) ·
  [For meta-push](#for-meta-push) · [Data](#data) · [Copy to start from](#copy-to-start-from) ·
  [Do and don't](#do-and-dont) · [Deviations](#deviations-from-the-spec) · [Working on the kit](#working-on-the-kit)

## Send a bottle

```ts
// It is their turn. Four moves before they look are still one bottle: "4 moves in Word Dive".
await notify.send({
  to: 'partner', cls: 'turn', kind: 'match.turn', moduleId: 'word-dive',
  title: 'Your move in Word Dive', titleMany: '{n} moves in Word Dive',
  link: `/f/word-dive/${matchId}`, tag: matchId, actionable: true,
});

// I took my turn: my own bottle is done.
await notify.resolve(matchId);

// A gift stays under wax ("A bottle washed up") until it is tapped. gift.*, surprise.* and capsule.* seal themselves.
await notify.send({
  to: 'partner', cls: 'partner', kind: 'gift.arrived', moduleId: 'us-gifts', title: t('notice.gift', { me: me.name }),
  link: '/f/us-gifts/new', actionable: true,
});

// News for both. Whichever phone notices first writes it; the other phone's copy is dropped.
await notify.send({ to: 'both', cls: 'app', kind: 'season.beat', moduleId: 'pet-cove', title: 'First frost reached the Cove', link: '/cove', tag: 'frost-2026' });

notify.toast({ title: 'Saved to the Logbook', icon: '📖' });      // this phone only, no document
useEffect(() => notify.holdToasts('breathing'), []);               // hold toasts while this screen is up
```

| Function | |
|---|---|
| `notify.send(n: NoticeInput): Promise<string>` | The notice id once the write is queued (it works at sea). `''` when nobody else is on the Raft. |
| `notify.resolve(tagOrId, { for?: 'me' \| 'partner' \| 'both' }): Promise<void>` | The thing happened. Default `'me'`. Safe to repeat, and safe to call before the bottle arrives. |
| `notify.toast({ title, body?, link?, icon? }): void` | |
| `notify.holdToasts(reason): () => void` | Returns `release`. After release, bottles under five minutes old still show. |
| `toastsHeld(): boolean` | For a kit with its own banners. |

`NoticeInput`: `to` (`'partner'`, `'both'` or a member id), `cls`, `kind` (`'match.turn'`), `moduleId`, `title` (60),
`titleMany?` (with `{n}`), `body?` (120), `bodyIsUserText?`, `link`, `tag?`, `actionable?`, `sealed?`, `icon?`, `quoted?`.

- **Three classes.** `partner`: a person did something for you. `turn`: something is ready for you. `app`: news, which
  goes into the daily bottle and never toasts or lights the bell. There is no class for "come back".
- **Tag** anything that can repeat. Without one, sends of the same kind within two minutes still collapse.
- **`actionable`** keeps it in "Waiting for you" until `resolve`. Always pair the two.
- **The couple's own words.** `quoted: [name]` (four at most) keeps a name they gave something out of the copy lint, in
  notices and in Wake posts. Member names and the Raft's name are left out by themselves.
- **Errors.** A bad shape rejects with `NotifyInputError`. Copy that breaks the voice rejects with `NotifyCopyError` in dev
  and tests; in production a plain line is sent instead.

## Post to the Wake

```ts
await feed.post({
  kind: 'match.done', moduleId: 'word-dive', actors: 'raft', weight: 1,
  line: '{actors} finished a round of Word Dive.', lineMany: '{actors} finished {n} rounds of Word Dive.',
  dedupeKey: 'word-dive', sourceId: matchId,                       // both phones may post it: it counts once
});

// Something private by nature goes through the owner's own setting: nothing, `summaryLine`, or `line`.
await feed.post({
  kind: 'goal.done', moduleId: 'us-goals', actors: [me.id], line: '{actors} went for a swim.',
  share: { topic: 'goals', summaryLine: '{actors} had a good swim of a day.' },
});
```

| Function | |
|---|---|
| `feed.post(p: FeedPost): Promise<void>` | One finished act, past tense, 90 characters. `weight` 2 is a highlight, 3 a milestone (pinned, kept for good). |
| `feed.react(id, 'heart' \| 'laugh' \| 'wow' \| 'proud' \| 'hug' \| null): Promise<void>` | One each. The partner gets one quiet line per moment, never a push, however often it is changed or taken back. |
| `feed.range(fromMs, toMs): Promise<FeedItem[]>` | Newest first. For recaps. |
| `setShareResolver(fn)` | Tests only: the app asks `@/core/consent` by itself. |

- Names in `{actors}` are filled when shown, so renames are safe. `'raft'` reads "We".
- `repair.*`, `conflict.*`, `journal.*`, `raft-check.*` and `us-raft-check` never reach the Wake.
- A post with `share` comes back as `FeedItem.gated: true`, for good. Recaps and anything else that retells the Wake leave it out.
- Small posts (weight 1) stop at 6 per module and 24 in all a day. Merges and weights 2 and 3 always land.

## Screens and hooks

The kit mounts itself through `shell.ts`: `/inbox`, `/wake` (also `/activity`), `/settings/notifications` (until
`meta-settings` brings its own) and the toast host. `meta-home` places the rest.

| Component | |
|---|---|
| `<WaitingTray max={3} showEmpty={false} plainOverflow={false} />` | Chips for what waits. Nothing at all when empty, unless `showEmpty`. `plainOverflow` says "and more" without a number. |
| `<BottleCard />` | Today's app news, five lines. A line stays until it is opened, corked or a week old. Nothing when empty. |
| `<WakeFeed days={2} limit={8} />` | Today and yesterday, never further back. |
| `<InboxBell onPress? />` | A number for waiting, a dot for new. |
| `<DeliveryStamp state={…} size="sm" label={false} />` | `sending`, `on-raft`, `on-their-device`. |
| `<ReactionBar value={mine} onPick={(r) => …} />` | The five reactions, for your own cards. |
| `<QuietTideSheet open onClose />`, `<QuietTideChip />` | A private hush for 1, 4 or 24 hours. |
| `<NotifyPrefsPanel />` | Every nudge setting. |

| Hook | Returns |
|---|---|
| `useInbox()` | `{ items, waiting, bottle, unread, loading, markRead(id), markAllRead(), hide(id) }` |
| `useNoticeDelivery(id)` | `DeliveryState \| null`: the only thing a sender can ask |
| `useToastShowing()` | True while a Bottle Post toast is on screen, for a kit whose own banner sits in the same place. The other way round, `notify.holdToasts(reason)` keeps ours back |
| `useQuietTide()` | `{ until, set(1 \| 4 \| 24 \| null) }`; `until` is `null` when it is off |
| `useNotifyPrefs()` | `[prefs, patch]` |
| `useMutedClasses(prefix)` | `[off, set(classes)]`: what I switched off for one group of modules, by the start of their ids: `useMutedClasses('rpg-')`. Such bottles still land in my inbox, but bring no toast and no push, on none of my phones |
| `useFeed({ days?, limit? })`, `useFeedDays({ days? })` | items · `{ days, hasEarlier, loadEarlier(), loading }` |
| `useWakeTotals()` | `{ moments, reactions }` for the Raft, all-time, never per person. `moments` counts weights 2 and 3; `reactions` counts each member once per moment. These are not stats, and the hook is the only way to read them |

## For meta-push

Pure and free of DOM and SDK imports, so the Worker can use them: `route(notice, recipient, now)`, `digestPlan(state, ctx)`,
`dayKeyAt(ms, tz)`, `inQuietHours`, `nextTimeOfDay`, `NOTIFY_CONFIG`, `DEFAULT_PREFS`, `SEALED_LINES`.
Call `registerPushActive(() => boolean)` at start, and open the app at `/?n={noticeId}`; the kit marks the bottle read and
goes to its link. Read bottles by joining `core.inbox` with `meta-notify.notices`; a member's zone is `acks.tz`.

## Data

| Collection | Who reads it | Holds |
|---|---|---|
| `core.inbox`, `core.activity.<YYYY-MM>` | both | The bottle, the moment. Written only through `@/core/services`. |
| `meta-notify.notices/{to}.{slug}.{hash}` | both | Class, count, seal, the real words of a sealed bottle, `resolvedAt` |
| `meta-notify.moments/{id}` | both | Line templates, actors, sources, reactions |
| `meta-notify.acks/{memberId}` | both | Which bottles reached a phone (never when), time zone |
| `meta-notify.totals/{YYYY-MM}` | both | `moments`, `reactions`: one short hashed key for each thing counted, so both phones may count the same thing. `totals/raft` of earlier builds is still added in |
| `meta-notify.state/{memberId}` | **only me** | Read, handled and tucked-away marks, the cork |
| `meta-notify.prefs/{memberId}`, `/{memberId}.{random}` | **only me** | Nudge settings, quiet tide, muted groups. The second form is used when the first id is taken or was not free to claim; only documents I made count, the newest of them |

The exact shapes are in `types.ts`. On the device: `notify.longToasts`, `notify.lastPruneDay`, `notify.lateResolves`.
Bottles live as long as the service keeps them: 7 days once read, 30 unread, 100 in all.

**What is private, exactly.** Nothing in this kit shows a sender whether a bottle was read, and nobody may build that. But the
service keeps `readAt` on the shared inbox item, a sealed bottle's words are in a shared document, and news to
yourself is shared too. So never put into a notice what the partner must not be able to find.

## Copy to start from

Write your own; these pass the lint. `__tests__/reference.test.ts` checks every line.

| Class | Kind | Title |
|---|---|---|
| partner | `note.new` | Sam tucked a note in a bottle |
| partner | `touch.chirp` | Sam chirped at you |
| partner | `gift.arrived` | Sam left you something |
| partner | `list.burst` | Sam added {n} things to Groceries |
| turn | `match.turn` | Your move in Word Dive |
| turn | `question.reveal` | Both clamshells are ready to open |
| turn | `scene.ready` | The next scene is set |
| app | `voyage.back` | Back from the Tall Green with something for you |
| app | `season.beat` | First frost reached the Cove |
| app | `report.ready` | This week's Tide Report is in |

Wake lines:

- We opened both clamshells on a question.
- {actors} finished a round of Word Dive.
- We reached Bond level 7.
- {actors} ticked the last thing off a list.
- We held paws.
- {actors} came back from an expedition with something striped.
- We reached 25 Together Days.
- {actors} hung a new lantern on the Lantern Coast.
- We cleared the Kelp Maze together.
- {actors} tucked a note in a bottle.

## Do and don't

- Do name the act, never its content: "tucked a note in a bottle", not the note.
- Do resolve a turn the moment it is taken, and tag it with the match id.
- Do write `{actors}` rather than names into Wake lines.
- Don't use this for reminders, streaks, "it's been a while" or anything about what somebody has not done.
- Don't show a sender anything beyond `useNoticeDelivery`.
- Don't call the service's `notify.clear(key)` to finish a turn: it deletes both members' bottles. Use `resolve`.
- Don't add your own toast for a bottle you send; the host does it, and it honours quiet tide.

## Deviations from the spec

1. The fake platform is `createFakeRaft()` (one Raft, two phones) rather than `createFakePlatform()`.
2. The settings footer reads "These are yours alone. Nobody is told what you choose here." The spec's wording names the
   partner beside a "not", which the shared copy lint refuses.
3. A sealed bottle stays sealed after merely looking round the inbox; only a tap (or resolving it) breaks the wax. The
   private mark `r` records the tap, so it is kept even when `seenThrough` covers the bottle.
4. `SEALED_LINES`, `toastsHeld`, `registerPushActive`, `useWakeTotals` and `DeliveryStampProps` are extra exports that
   dependents asked for in their specs, and so is `FeedItem.gated`.
5. Leaving the inbox sets `seenThrough` to the newest bottle on this phone, not to the clock, and "Cork it" does the same
   with `bottleCorkedAt`. A bottle that was still on its way would otherwise arrive as already read, without a toast.
6. On the inbox itself, "+n more" opens the daily bottle further instead of linking to the inbox.
7. A look round the inbox does not empty the daily bottle (spec 4.9 says "not read"): a line leaves when it is opened,
   corked or a week old. "Mark everything as seen" corks it too.
8. A reaction counts, and tells the partner, once per member per moment. The totals are keys rather than two running
   numbers, so a milestone that both phones report at sea counts once.
9. A toast that had to wait is checked again when its turn comes: quiet tide, a class switched off, "Keep it discreet"
   and bottles read meanwhile all apply to it. Toasts that answer your own tap always show.
10. Several bottles put aside in a row share one toast, and its Undo brings all of them back. The service hears that a
    bottle was set adrift 30 seconds later, so Undo can restore it as unread.
11. Days in the inbox start at 04:00, like everywhere else, and a row says its day only where the heading does not.

12. The three seconds that `/?n=` waits for its bottle start when the inbox has loaded (itself three seconds at most), not
    at launch: on a slow start the app would otherwise give up before it had looked.

13. The settings can live under a second id. Anybody aboard can write any id, and a document the partner made under mine
    could neither be read nor written by me. `logic/prefs.ts` has the rule, and `meta-push` follows it.

**Bottles written at sea** keep the time they were written. One that lands after a newer one was looked at is marked as
new by hand (`u` in `state.marks`), so it still gets its dot and its toast. The phone remembers only the 40
newest bottles it has had; one that is older than all of those still arrives without a dot.

## Working on the kit

Every word on screen is in `strings.ts` (`STRINGS`), which the repository-wide copy lint reads.

```bash
node scripts/check.mjs meta-notify
node scripts/play.mjs meta-notify        # two real phones: checklist item 20
```

Demo without a session: `http://127.0.0.1:5173/src/kits/meta-notify/dev/demo.html`. Its strip plays the partner; the options
(`?theme=dark`, `?view=/wake`, `?raft=empty`, `?sheet=1` …) are listed at the top of `dev/demo.tsx`.
`kit.ts` wires the stores, the toast queue and the runtime to a `Platform`; `platform.ts` is the only file that touches
the SDK and the services.
