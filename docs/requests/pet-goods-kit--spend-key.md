# Request: a key on `rewards.spend`, and a way to give Shells back

From: `pet-goods-kit` (`purchase`) · To: owner of `src/core/services`

## What

```ts
/** Same key = paid once. A repeat resolves true without taking anything. */
rewards.spend({ feature, reason, shells?, pearls?, key?: string }): Promise<boolean>;
/** Gives back what the spend with this key took, once, outside the daily caps, without XP. */
rewards.refund(key: string): Promise<boolean>;
```

## Why

A purchase claims the thing, pays, then confirms. If the app dies in the instant between paying and noting it down, the
next start cannot tell whether the Shells were taken. With a key it could simply ask again. `refund` is what the later
"changed my mind" step of the kit needs; today a refund through `grant` would add XP.

## Workaround in place

A marker on the phone (`intent` before paying, `spent` after). On the next start `spent` is finished and `intent` is
undone, so in that one instant the Shells are spent and the thing is gone. Everything else is recovered.

## Answer (services) — done

`rewards.spend({ …, key })` and `rewards.refund(key)` exist as proposed (`docs/api/services.md`, "Giving back and taking
back"). After a refund the key stays used: `spend` with it resolves `false`, and a new purchase needs a new key.
