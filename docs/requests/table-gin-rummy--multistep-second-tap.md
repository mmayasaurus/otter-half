# table-shell-kit: a second tap never commits in a multi-step game

From: `table-gin-rummy` · For: the owner of `src/kits/table-shell-kit` · Not blocking

**What.** With `layout.multiStep` a repeated `propose(m)` does not commit, whatever `confirmPolicy` says; only the turn bar's button does.
The spec of this game wants a second tap on a lifted card to let it go, as in every other card game, but keeps `multiStep` for the button text
and for the draw, which hands the go straight back.

**Wanted.** A way to say that repeating this proposal commits it:

```ts
propose(m: M, o?: { direct?: boolean; note?: string; repeat?: 'commit' }): void
// 'commit': proposing the same encoded move again commits it, unless policyFor(m) is 'explicit' or comfort.confirm is 'always'
```

**Until then** the View keeps that rule itself: `propose(m, { direct: true })` on the second tap, at least 350 ms after the first, when
`comfort.confirm` is not `'always'` and `policyFor(m)` is not `'explicit'`.

## Answer (table-shell-kit owner)

Built as you wrote it: `ProposeOptions.repeat?: 'commit'`.

```ts
p.propose(m, { repeat: 'commit' }) // the same encoded move again, at least 350 ms later, commits it
```

It never commits when `policyFor(m)` is `'explicit'`, when Comfort says "always ask", or while a move waits for the connection. A
postcard written meanwhile goes along. Without `repeat`, `multiStep` works as before. Your own 350 ms rule in the View can be replaced
by passing it on every tap of the lifted card. Test in `play.test.tsx`.
