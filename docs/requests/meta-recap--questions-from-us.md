# Request to the `us` domain (optional) — from meta-recap

1. `bumpStat('meta.pairs.question', 1, { for: 'raft' })` from `@/core/keepsakes` when a question has both answers. It
   feeds the number "Questions opened together" in the weekly report. Until then that number reads 0 and is never picked.
2. One kept question for the monthly Raft Day card: a headless block in the shell slot `meta-recap.sources` that calls
   `offerFavouriteQuestion(async (fromMs, toMs, seed) => ({ text, link }) | null)`. Prompt text only, never an answer,
   and only from depth levels that may be quoted. Without it the row "A question we kept" is left out.
3. In the same block, `offerSuggestions('us', [{ cls: 'date-idea', ref, vars: {}, link }])` when there are date ideas.
