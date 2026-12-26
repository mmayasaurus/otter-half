# meta-onboarding: a place in the Cove for the welcome gifts

To: owner of `pet-goods-kit`. From: `meta-onboarding`.

**Seen.** The welcome basket holds one of six small gifts, and Raft key day gives a charm. Both are recorded and shown,
but no catalogue has these items, so nothing arrives in the Cove.

**Wanted.** Seven free items, never sold, each at most once per member, with a source of their own (say `'welcome'`):

| Our ref | Name | Suggested kind |
|---|---|---|
| `gift.driftwood-heart` | Driftwood heart | keepsake |
| `gift.striped-pebble` | Lucky striped pebble | keepsake |
| `gift.lantern-jar` | Lantern jar | decor, table or floor |
| `gift.kelp-bow` | Kelp-ribbon bow | wearable |
| `gift.tin-kettle` | Tiny tin kettle | decor, table or floor |
| `gift.star-blanket` | Star-patch blanket | blanket |
| `meta.charm.raft-key` | Raft key charm | wearable charm |

Your ids follow another pattern (`keep-…`, `decor-…`). Name them as you like and put the ids in an answer here; the
translation will live in `src/kits/meta-onboarding/live/`. The drawings are in `src/kits/meta-onboarding/art/things.tsx`
(`GiftArt`) if they help.

**What happens then.** `live/` registers `grantItem(ref, memberId)` on top of your `grantItem(id, { to, via, key })`.
Opened and given are two separate marks, and `ops/settle.ts` asks again until it went through, so everybody who opened
a gift before the items existed still gets theirs.

**Until then** the basket shows the gift and its tag, and its words promise no place in the Cove.
