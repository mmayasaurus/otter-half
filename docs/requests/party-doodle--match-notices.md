# Match kit: let a game choose the texts of its turn and closing notices

From: `party-doodle` · To: `@/core/match` · Blocking: nothing

## What

Two optional fields on `defineGame`, next to `rewards`, `feed` and `stats`:

```ts
notices?: {
  /** your turn; `null` sends nothing */
  turn?: (ctx: { state; config; partnerName: string }) => { title: string; body?: string } | null;
  /** the match is over; `null` sends nothing */
  closing?: (ctx: { state; config; partnerName: string }) => { title: string; body?: string } | null;
};
```

## Why

Every doodle is its own small match with one guesser, so its natural notices are "A doodle drifted in. Three guesses."
and "Your doodle came back." The kit's closing text talks about winning and asks for a rematch, which does not fit a
shared run. The texts would only see what the function returns, so a game can keep secrets out of them.

## Workaround used here

The kit's own texts are used as they are. Nothing is blocked.

---

## Answer (match kit) — done

One optional field on `defineGame`, shared with word-kelp-code's request: `notice?(ctx) => { title, body?, link? } | null`.
`ctx.event` is `'start' | 'turn' | 'half' | 'over'`; `ctx` also has `state`, `config`, `result`, `from` (the partner who
sends it: `id`, `name`) and `standard` (the kit's words). Your `turn` is `'start'` and `'turn'`, your `closing` is `'over'`.
See `docs/api/match.md` section 11.
