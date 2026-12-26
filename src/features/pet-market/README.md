# Tideline Market (`pet-market`)

Quill and Marigold's stall: eight things a day, the same on both phones, to buy, to wish for and to wrap for each
other. Spec: `docs/specs/pet/pet-market.md` (v1 scope, section 11.7).

## What is built (v1)

| Route | Screen |
|---|---|
| `/` (`?table=n`) | Today's stall: pocket strip, both keepers, one fresh table each, earlier tables on a pager |
| `/staples` (`?kind=wear\|holt`) | What is always in stock |
| `/item/:itemId` (`?variant&try=me\|partner&from`) | Try it on either otter, heart it, get it for me or the Raft, or wrap it |
| `/wishes` (`?who=me\|partner`) | Three hearts each; my private "you wrapped this" marks; bought things still to be wrapped |
| `/gift/:itemId` (`?variant`) | Note, wrap and delivery (now, at a time, rainy day) |
| `/pearls` | Only the goods kit's ask cards, so that their notices lead somewhere |

`/item` and `/gift` alone are where Back lands after a cold deep link: they go on to the module named in `from`, or home.

## How it fits together

- `logic/` is pure and tested: tables, what may be done with a thing, gift rules, which line a keeper says.
- `content/` holds every word. `copy.test.ts` keeps sale and countdown wording out of it.
- `hooks/useMarket.ts` reads everything once; screens get the result as `m`.
- `hooks/wrap.ts` is the only code that buys and sends in one go. It notes the gift before it pays, so
  `useWrapRecovery` can finish it on the next visit. All other purchases go through the kit's `BuySheet`.
- `testing/raft.ts` is a small in-memory stand-in for `@/core/sdk`. `screens.test.tsx` runs the real screens, kits
  and services on it with two people taking turns.

| Data | Where |
|---|---|
| Fresh tables and things seen, per day | `pet-market.days/<day>` `{ day, fresh: { [memberId]: at }, seen }` |
| A gift on its way out, private wrapped marks, wishes I have looked at | my settings `pet-market.*` (never synced to my partner) |

Idempotency: `pet-market:welcome:<memberId>` for the basket, `pet-market:pearl:<ownedId>` for the Pearl notice.

## Choices and small deviations

- **Keepers' lines** walk through the whole pool in a shuffled order instead of drawing by the spec's formula, which
  could say the same line two days running.
- **One sample line** was reworded: it contained a word that the spec's own copy check forbids.
- **Keepers' reactions** avoid "the {item} is": names can be plural (mittens, cuffs). One of the spec's samples was reworded for that.
- **The welcome basket** is granted `quiet`: Marigold and the floating "+30" announce it, not the app's own toast.
- **The gift note to myself** also stores whether the thing was wished for, and recovery leaves it alone for ten
  seconds, so that a second device does not touch a gift that is being sent right now.
- **After any failure between paying and sending**, the thing waits under "Bought to give" on the Wishes screen.
- **The basket's ledger line** reads "A welcome basket", not the spec's `pet.market.welcome`: people see it (`docs/api/services.md`).
- **Tints** are offered only where the catalog has them (decor), next to the plain form, "As found".
- **Pearl things** are not on the stall in v1. A deep link to one still shows it, with the kit's own buy or ask step.
- **The try-on otter** is drawn at 230 instead of 180 pixels: the rig leaves a margin, and small things were hard to see.
- **An odd table** has a free place: my otter peeks out of Quill's, and Marigold keeps a pot of kelp in hers.

## Known gaps

- The shared wallet drops when a gift is bought, which can hint at it. The composer says so.
- Nothing can be sent back: the goods kit has no refund.

## Later

Pearl shelf with the Shell route and the mode screen, Sets, Coming round again (all v1.1; `seen` is recorded already); sending things back, a look
in the Holt before buying, pointing something out to my partner, a Home widget, taking back a scheduled parcel.
