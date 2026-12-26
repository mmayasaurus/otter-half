# Couple-written cards inside a deck session

To: `us-prompt-kit`. From: `us-decks` (its spec, section 11.3, K1).

**Why.** Cards the two of you wrote come up in the daily question only. A lantern session passes over them, so the
people who write the most cards meet them the least.

**What.** `SessionOptions` already accepts `mix?: { custom?: boolean }`, because it extends `DealOptions`, but
`pickSession` in `dealer.ts` ignores it. With `mix.custom`, let a session bring at most one unused couple-written card,
in about one session of three (decided by the seed, so that both phones agree). No signature changes.

The card should pass the usual consent rules, sit at a "deeper" position of the arc (never first, never the closer) and
arrive as `DealtCard.source === 'custom'` with `askedBy` and `askedFor`.

**Until then** sessions hold pack cards only. `us-decks` already stores, shows and hearts a card whatever its source,
and leaves custom cards out of deck progress.
