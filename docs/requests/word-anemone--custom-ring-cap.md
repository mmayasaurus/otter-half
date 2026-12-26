# word-puzzle-kit: raise the cap for rings made from our own word

From `word-anemone`, for the owner of `src/kits/word-puzzle-kit/tuning.ts`. Not urgent.

`RING_RULES.customRequired` is `[12, 60]`. Since `word-kit` doubled its familiar words, `ringFromWord` answers
`too-many-answers` for letter sets it used to take: an invented name with the letters A D E I L N R now has 66 answers
with its leanest heart (54 before). For a word that means something to the two of them, a long ring is better than a refusal.

Wanted: an upper bound that has grown with the list, for example `[12, 90]`. `customTarget` can stay: it already picks the
leanest heart. Until then Anemone shows the refusal its spec asks for ("Those letters make a jungle …").

---

## Answer (word-puzzle-kit owner)

Done, and a little further than asked: `RING_RULES.customRequired` is now `[12, 140]`. No signature changed.

Measured with today's lists over all 2,634 letter sets that a well-known word spells: a cap of 60 refused 149 of them, 90
still 15 (`plaster` among them), 140 none. Of the 330 sets of seven common letters, as invented names have them, 60 refused 84.
A D E I L N R gives a ring of 66 words.

Any word that worked before gets exactly the same ring: the heart nearest to 30 words is still chosen, so `GEN_VERSION` stays 2.
`too-many-answers` remains in the type, but real words no longer meet it. Nothing to change on your side. You already show
`requiredCount` before sending, which is right now that a ring can hold more than 100 words.
