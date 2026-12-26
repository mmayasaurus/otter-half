# Wishes (`us-wishes`)

Three rooms in one app. **Someday**: dreams for two, a star each, and a constellation of the ones you did.
**Wishlists**: mine to fill, my partner's to read, with three hints at a time. **Stash**: my gift ideas, which nobody
else can see, not even that there are any. Spec: `docs/specs/us/us-wishes.md` (v1 is built in full; see "Later").

## The one rule

Nothing about a stash item or an "I'm on it" mark reaches the other phone until the giver taps "Yes, show them".

- `private/store.ts` is the only file that names the two private collections. Every operation there that can create a
  document says `private: true`, and a patch of something that is gone writes nothing. Read its header first.
- It must not import services, the Common Kit's writers, blobs or anything else shared. A test scans for that, and for
  the collection names in every other source file.
- In the stash use `hush()` (`components/stash.ts`), not `background()`: no console line. Toasts never name an item.
  Use the `Dialog` component, never `confirmDialog()`: that one is drawn outside the lid and would outlive it.
- `components/Lid.tsx` replaces its children, so while it is down nothing of the stash is in the document. It falls
  synchronously when the page is hidden, after two idle minutes, and on leaving any `/stash…` address.
- The owner's side of a wish never reads, writes or deletes at a mark's id: a refused write would give the mark away.

## Where things are

| | |
|---|---|
| `logic/` | pure rules: dreams, wishes, occasions, digests, the gift card, the sky, ordering, spark dealing |
| `store.ts` | everything shared that is written: dreams, wishes, gift cards, keepsakes, `showGift` |
| `private/store.ts` | the stash and the marks |
| `runners.ts` | rewards for dreams done together, one notification for many small changes, the daily clear-out |
| `hooks.ts` | live views, `useDrafted` (a form that is never lost), who is here |
| `components/`, `screens/` | the drawing; `components/common.tsx` holds rows, fields and announcements |
| `content/`, `copy.ts` | sparks, prompts, names; lines that carry a promise live only in `copy.ts` |
| `testing/fake.ts` | the SDK in memory, for two people, recording every operation and who asked for it |

Shared: `us-wishes.someday`, `.wishlist`, `.gifts`. Private: `us-wishes.stash`, `.onit`, `.drafts` and my settings.
Refs: kinds `dream` and `gift`. There is no ref for a wish and none for an idea.

## Choices the spec leaves open, or that differ from it

- **No backlog for a partner who joins.** Instead of noticing the join and moving both `upTo` values, digests ignore
  everything from before `partner.joinedAt`. The result is the same and it cannot be missed by a closed app.
- **A gift card taken back loses its photo for good.** The blob is deleted (4.7), so a card restored from the drawer
  comes back without it. The same goes for my photo when a dream is "not done after all".
- **Restoring a wish that hinted** while three others hint brings it back without its hint, so four are never on.
- **The give form has a draft** (`give-<id>`) and a "Change the day" link in its second step.
- **The status control never reverts a card that has been told**: take the card back first.
- **The lid also covers `/stash/removed` and unknown stash addresses**, so an old link tells a bystander nothing.
- Reading my partner's wishlist clears my own hint notification. That is a write to my inbox, not a trace of a mark.

## Tests

`node scripts/check.mjs us-wishes` (rules, both stores, screens). `node scripts/play.mjs us-wishes` plays the two
phones: a dream from sky to scrapbook with exact rewards, then a whole secret, comparing everything both can see on
the other phone before and after (and again after a reload), then the story told on purpose.

## Known gaps

- "Taken to Calendar" says only that it was taken there; this module cannot know whether an event was saved.
- Someone who reads the network traffic of their own phone sees gaps in the revision numbers when the other person
  writes something private. That is the platform's behaviour, not something this module can hide.
- A dream taken to Calendar can end up as two keepsakes, the event's and the dream's.

## Later

Phase 2 of the spec: cheat sheet on each wishlist, small steps on a dream, horizons, "Still want this?". After that:
favour coupons, adding here from other modules (needs a Common Kit handoff), linking a dream to its event, budget
totals per occasion, private photos once blobs can be private, a printable year.
