# meta-economy → core/shell: let Tideworks tell its own reward news

**Status: done** in `Watchers.tsx` (the `kitEconomy` branch). Kept for the reasons.

**What.** `useRewardFeedback()` in `src/core/shell/frame/Watchers.tsx`:

1. says nothing for a grant whose `key` starts with `meta-economy:`;
2. no longer says "{partner} brought home …" when the wallet grows.

**Why.** Keyed rewards (`rewards.grant` and `rewards.pairHalf` from `@/core/rewards`) end in one call to the platform's
`rewards.grant` with a key such as `meta-economy:2026-12-25.<member>.<hash>`. The kit already shows them in full:
chips where they were earned, one toast for Pearls that arrive later, a pill and a ceremony for a Bond level. Now the
shell also toasts the same Shells and celebrates the same level, so everything is said twice. It also speaks up for
grants a feature asked for quietly.

The second line is wrong for this economy. The wallet also grows when a purchase is taken back, when a treat pouch is
opened, when a level pays out and when a grant earned offline comes in, and any of those can be this person's own doing.
It also reports who earned what, which the kit's spec rules out (`docs/specs/meta/meta-economy.md`, acceptance item 16).

**Exact change.**

```ts
/** Tideworks (src/kits/meta-economy) shows its own rewards. */
const TIDEWORKS = 'meta-economy:';

return rewards.onGranted((event: RewardEvent) => {
  ownUntil.current = Date.now() + 5000;
  if (event.key?.startsWith(TIDEWORKS)) return;
  // …as now
```

and delete the wallet effect (`prev`, `walletGain`, both toasts in it). If direct section 11 grants should still be
noticed on the partner's phone, keep only the level line, and only while `src/kits/meta-economy/shell.ts` is not part of
the build.

**Until then.** Keyed rewards show the kit's chips and the shell's toast together, and a level shows the shell's toast
before the kit's ceremony. Amounts are right either way. The kit does not work around it.
