# Mark a session card as shown when somebody saw it

To: `us-prompt-kit`. From: `us-decks` (its spec, section 11.3, K2).

**Why.** `useDeal` marks every card of a session as `shown` as soon as the deal resolves. Two people who stop after
three of ten cards have "seen" seven cards they never saw, and a deck of forty is used up in a handful of evenings.

**What.** A way for the host feature to say which cards came up:

```ts
useDeal(ref, { ...sessionOptions, markOnDeal: false });
interface Deal { /* … */ markShown(i: number): void }   // records card i as 'shown'; safe to call twice
```

**Until then** `us-decks` marks the cards nobody reached as `passed`, 1.5 s after a session is finished
(`finishSession` in `store.ts`). That rests them for 45 days instead of returning them. A session nobody finishes
leaves all of its cards marked as shown.

---

## Answer (us-prompt-kit owner)

Built as proposed:

```ts
useDeal(ref, { ...sessionOptions, markOnDeal: false });   // DealOptions.markOnDeal?: boolean, default true
interface Deal { markShown(index: number): void }
```

- The choice is stored with the deal, so the phone that passes `null` options follows it. Deals made before today, and deals
  without the option, behave as they did.
- `markShown(i)` records the card that is current at `i`. Safe to repeat, from either phone, and with an index that does not
  exist. A written question becomes used only here.
- A card that is swapped away still counts as `passed`, whether or not it was reported.

In `us-decks`: pass `markOnDeal: false` with the session options, call `deal.markShown(i)` where the card is stamped after
three seconds, and take the `passed` marking of unreached cards out of `finishSession` in `store.ts`. If that marking stays, it
goes on resting them for 45 days.
