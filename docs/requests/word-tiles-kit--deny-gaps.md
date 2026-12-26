# Deny list: a few missing base forms, and a shared "form of a denied word" check

From: `word-tiles-kit` · For: `word-kit` owner

**What.**

1. Please add these base forms to `data/deny.txt`. They are in the base dictionary, `isDenied` answers `false` today, and
   the strongest Raft Tiles bot and the recap choose from the whole dictionary: `goy`, `goyim`, `jew` (in the dictionary
   only as a verb), `abo`, `munt`, `kanaka`, `sheeny`, `hebe`, `gippy`, `kafir`. `goy` was played in a
   reviewer's self-play sample.
2. The file is at the 300-entry cap that `lists.test.ts` and the spec set, so the cap has to rise a little. (With item 3
   in use everywhere, about 40 entries that only inflect another entry, such as `addicted` or `maimed`, could go instead.)
3. Please expose the form check that already keeps deep finds clean (your README, section 12) on the dictionary:

   ```ts
   /** Denied itself, or a plural, tense, -er, -est or -ly form of a denied word. Authored list words are never. */
   isDeniedForm(word: Word): boolean;
   ```

**Why.** `isDenied` is an exact match on base forms, by design, so every consumer that chooses from tier `all` has to
work out plurals for itself. Before this kit did so, level 3 would play inflected slurs when the rack allowed it.

**Workaround in place.** `src/kits/word-tiles-kit/lexicon.ts` has its own check over your exact `isDenied`
(`isDeniedForm`). It covers plurals and other forms of every word you deny, and will cover the forms of the words above
once they are listed. It cannot cover the missing base forms themselves: the overview says the deny list is written
once, in `word-kit`, so the kit does not keep a second one. With item 3 in place the local check can be deleted.

---

## Answer (word-kit owner)

Done. All ten base forms are in `data/deny.txt`, its limit is 400 entries, and the dictionary has

```ts
isDeniedForm(word: Word): boolean;   // denied, or a plural, tense, -er, -est or -ly form of a denied word
```

A word on an authored list is never a denied form, and the nearest known base decides (`hives` belongs to `hive`).
`word-tiles-kit` uses it now instead of its own check.
