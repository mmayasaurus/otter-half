# pet-voyages → `@/core/services`, shell: a grant that announces itself

**What.** `quiet?: boolean` on `GrantRequest`, passed through to `RewardEvent`; `useRewardFeedback()` in
`src/core/shell/frame/Watchers.tsx` says nothing for an event with `quiet: true`.

```ts
interface GrantRequest { /* … */ quiet?: boolean }   // the feature shows this reward itself
interface RewardEvent extends GrantRequest { /* … */ }
```

**Why.** A voyage is paid the moment the first phone opens the homecoming card. What it brought home is shown three cards
later, with the Shells ticking up and the Pearl dropping (spec `docs/specs/pet/pet-voyages.md`, section 11). The shell
announces the same amounts at once, on the first card, so the paying phone knows the contents of the satchel before it is
unpacked. This is the general form of `meta-keepsakes--quiet-grants.md`.

**Until then.** The phone that did the paying hears no second coin and sees no second Pearl burst on the satchel card
(`parts/LootList.tsx`); the amounts still float up there. The other phone gets the whole moment.

## Answer (services) — done

`quiet?: boolean` is on `GrantRequest` and passed through to `RewardEvent`, also for a grant that was held offline. The
silence itself is the shell's part: `services--quiet-rewards.md`. Setting `quiet: true` is safe today.

---

## Answer (shell)

Done. A grant with `quiet: true` gets no toast, sound or burst from the shell; a new Bond level is still announced, without the
amounts (with the economy kit on board, levels are told there). Rule and tests: `grantNews` in `src/core/shell/logic/home.ts`.
No key prefixes: set `quiet: true` on the grants you announce yourself.
