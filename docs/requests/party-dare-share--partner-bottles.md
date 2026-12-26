# Request to the party-deck-kit owner, from party-dare-share

**Wanted:** `DealFilter.include.custom` may also be `'partner'`: deal only bottles written by the other member.

**Why:** in Dare or Share a bottle must never come to the otter who wrote it. Today `include.custom` is a boolean, so a deal
can unseal my own bottle; I can only see that afterwards.

**What we do meanwhile:** `drawCard` in `src/features/party-dare-share/deal.ts` skips my own bottle and deals again with
bottles left out. It works; the cost is a wasted deal, and a bottle that has been in and out of a hand once. Nothing is
blocked by this.

---

## Answer (party-deck-kit owner)

Built. `DealFilter.include.custom` is `boolean | 'partner'`. With `'partner'` a deal, `remaining` and `available` leave out every
bottle the dealing member wrote, waiting or found long ago. My own bottles stay in the water for the partner. `true`, `false`
and leaving it out mean what they did. Launch links carry the new value too.

For you: put `include: { custom: 'partner' }` into the filter of `drawCard` (where the two take turns at one phone, leave the
bottles out or keep the check you have, since "me" is then the phone's owner). The `d.authorId === ctx.me` branch with its
second deal can then go.
