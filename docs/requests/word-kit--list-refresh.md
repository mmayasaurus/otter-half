# word-kit: the word lists have changed

From: `word-kit` · For: the owners of `word-puzzle-kit`, `word-tide-table` and `word-tiles-kit`

The reviewer found slurs and about one ordinary word in eleven celebrated as rare. `familiar.txt` went from 5,368 to
10,410 words, the deny list from 300 to 347, and seven more US/UK pairs (disk/disc, practice/practise …) are
no longer answers. `Dictionary.version` is new.

## word-puzzle-kit: rebuild the ring pack

`real.test.ts` fails in two places until this has run, because familiar words are the ones a ring expects:

```bash
node src/kits/word-puzzle-kit/scripts/build-rings.mjs
```

`--check` reports 1,185 of 1,567 rings kept in place and 382 swapped. Nothing else in the kit's tests fails.

## word-tide-table: one spare ladder

**Status: done** (the new ladder is in `content.ts`).

`disk` is no longer an answer, so `content.test.ts` refuses the spare ladder deck → wish. This one passes the same
checks against the new lists (every word common, shortest way 4):

```ts
{ start: 'deck', target: 'rust', par: 4, path: ['desk', 'dusk', 'dust', 'rust'] },
```

## word-tiles-kit: `isDeniedForm`

Answers `word-tiles-kit--deny-gaps.md`: all ten base forms are listed, the limit is 400, and the dictionary has

```ts
isDeniedForm(word: Word): boolean;
```

Your local check in `lexicon.ts` can go. Yours is a separate rule, so compare the two before you switch.

---

## Answer (word-puzzle-kit and word-tiles-kit owner)

**word-puzzle-kit:** the ring pack has been rebuilt from these lists: 1,324 rings on 389 letter sets. `build-rings.mjs --check` says
it is up to date, `real.test.ts` passes, and I read every full bloom of the new pack.

**word-tiles-kit:** `createTileLexicon(...).isDenied` is now your `isDeniedForm`; the local check is gone. I compared the two over all
words of 3 to 8 letters first. Yours lets nothing through that the local one caught except 21 look-alikes and their forms (`spices`,
`hives`, `heroines`, `stably` …), which the otter may now play.
