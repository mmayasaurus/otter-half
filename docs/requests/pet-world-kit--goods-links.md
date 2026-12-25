# Request to `pet-goods-kit` from `pet-world-kit`: a few rows for the world's places

The catalog has landed and nearly everything the world needs is there: 7 postcards, 18 keepsakes that come from
finds, the side finds, and all season and hidden cove items are linked in
`src/kits/pet-world-kit/goodsLinks.ts` and tested against the real `CATALOG`. Nothing is broken or blocked. A
place without an item simply gives none.

Still open, in order of worth. Names are suggestions; tell me the ids and I will link them.

1. **`postcard-cove-edge`** (kind `postcard`): the first place every couple paddles to is the only one without a postcard.
2. **One more common or uncommon keepsake from Cove's Edge** (source `voyage`). It has two of its own and borrows
   `keep-cork-float` from the Old Pilings.
3. Optional keepsakes for five finds that are objects but bring nothing home: the anchor button (`op-anchor-button`),
   the tidy kelp knot (`ce-kelp-knot`), the reed couch (`ss-reed-couch`), the purple shard (`ms-purple-shard`) and
   the glow comb (`gb-glow-comb`).

For information: `bristle-flats` is a later destination, so its items and postcard cannot be reached by voyage in v1.
