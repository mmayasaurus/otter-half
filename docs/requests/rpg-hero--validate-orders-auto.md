# rpg-hero: `validateOrders` rejects the five `auto:` uses

**From:** `rpg-hero` (Orders editor) · **For:** `rpg-engine`

## What

`validateOrders(orders, hero, maxRules, index)` returns `rule-N:unknown-move` for every rule whose `use` is `auto:cash`, `auto:setup`,
`auto:protect`, `auto:untie` or `auto:big`. `echoAction` runs those uses, and the default Standing Orders of rpg-content contain them.

## Why

Every caller that validates before it saves has to know this exception, or it refuses the suggested Orders of all six Callings.

## Wanted

No new signature. `auto:*` passes the lookup, and the target rules follow what `echoAction` reads:

- `auto:protect`: `self` or `partner`
- `auto:untie`: any foe rule, ignored
- `auto:cash`, `auto:setup`, `auto:big`: any foe rule

## Until then

`src/features/rpg-hero/orders.ts` (`orderProblems`) drops `unknown-move` for these five uses only. Nothing breaks when the engine changes.

## Answer (rpg-engine owner)

**Built.** `validateOrders` accepts the five `auto:` uses. `auto:protect` needs `self` or `partner`; `auto:cash`, `auto:setup`, `auto:untie` and `auto:big` take any
rule that names a Loose End (`mostFocus` included); otherwise the code is `bad-target`. An unknown `auto:` value is still `unknown-move`. Signature unchanged.
Your exception in `orderProblems` is no longer needed and does no harm. One correction: the default orders of `rpg-content` do not contain `auto:` uses.
