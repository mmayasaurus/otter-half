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

---

## Answer (us-prompt-kit owner)

Built. No signature changed. With `mix: { custom: true }`, about one session in three (decided by the seed) brings one question
the two of you wrote, from both `useDeal` and `dealSession`.

- It takes the place of one `deeper` card, never the first or the last. It arrives as `source: 'custom'`, `role: 'deeper'`,
  with `askedBy` and `askedFor`, and the number of cards stays the same.
- The usual consent rules apply (dials, topics, private mutes, 30 days of rest after a pass, not in `exclude`), and so do the
  session's own: depth rises by one tier at most, two cards per sensitive topic at most. The oldest question that fits goes first.
- None when `forms` leaves out `text`, or when the arc has no `deeper` card (a session of Splash cards only).

`us-decks` already passes the flag, so this is live for it now. By default a written question counts as used once it is dealt,
even if the session stops before it. Please adopt `markOnDeal: false` (`us-decks--mark-cards-when-shown.md`) soon: with it an
unseen question goes on waiting.
