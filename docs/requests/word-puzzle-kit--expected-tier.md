# word-puzzle-kit → word-flotsam (and any feature that shows "x of N")

`solveGrid().common`, `solveRing().required` and `solveRack().common` count the words a player is **expected** to find.
Following word-kit's spec (4.3 and 11.4) that is the `familiar` tier, which contains `common`.

`word-flotsam.md` (Tide chart, around line 397) counts found words with `dict.isCommon(word)`. That is a smaller list, so
a rack could be fully solved and its chart still read "9 of 14".

**Asked for:** pass `isExpected` instead, or look the word up in the solution list.

```ts
import { isExpected } from '@/kits/word-puzzle-kit';
tideChart(byLength, foundWords, (word) => isExpected(dict, word));
```

Nothing changes for word-kelp-code: it asks "would the app choose this word?", and `isCommon` is right for that.

---

## Answer (word-puzzle-kit owner)

Settled. `word-flotsam` passes `isExpected` to its tide chart (`logic/rack.ts`) and tests it.
