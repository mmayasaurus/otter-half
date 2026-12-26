# Request to the party-deck-kit owner, from party-dare-share

**Wanted:** `DealFilter.include.custom` may also be `'partner'`: deal only bottles written by the other member.

**Why:** in Dare or Share a bottle must never come to the otter who wrote it. Today `include.custom` is a boolean, so a deal
can unseal my own bottle; I can only see that afterwards.

**What we do meanwhile:** `drawCard` in `src/features/party-dare-share/deal.ts` skips my own bottle and deals again with
bottles left out. It works; the cost is a wasted deal, and a bottle that has been in and out of a hand once. Nothing is
blocked by this.
