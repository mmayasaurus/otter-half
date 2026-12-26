# word-puzzle-kit: raise the cap for rings made from our own word

From `word-anemone`, for the owner of `src/kits/word-puzzle-kit/tuning.ts`. Not urgent.

`RING_RULES.customRequired` is `[12, 60]`. Since `word-kit` doubled its familiar words, `ringFromWord` answers
`too-many-answers` for letter sets it used to take: an invented name with the letters A D E I L N R now has 66 answers
with its leanest heart (54 before). For a word that means something to the two of them, a long ring is better than a refusal.

Wanted: an upper bound that has grown with the list, for example `[12, 90]`. `customTarget` can stay: it already picks the
leanest heart. Until then Anemone shows the refusal its spec asks for ("Those letters make a jungle …").
