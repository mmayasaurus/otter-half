# meta-keepsakes → core/shell: let the Logbook announce its own Shells

**What.** `useRewardFeedback()` in `src/core/shell/frame/Watchers.tsx` should say nothing for a grant whose key starts
with `meta-keepsakes:`, the same way it already does for `meta-economy:`.

```ts
/** Kits that announce their own rewards. */
const OWN_NEWS = ['meta-economy:', 'meta-keepsakes:'];
// in the onGranted listener, in place of the present check:
if (kitEconomy && OWN_NEWS.some((prefix) => event.key?.startsWith(prefix))) return;
```

**Why.** Every Keystone, finished shelf and spare is paid with a keyed `rewards.grant` (spec
`docs/specs/meta/meta-keepsakes.md`, 7.1). The kit shows its own toast with the stone and the Shell chip. The shell's
toast now comes on top of it, so everything is said twice, and:

- when the Keystones chapter opens, all stones raised so far are paid at once: one shell toast each, where the spec
  asks for a single summary (4.6);
- the shell's toast ignores `useQuietScreen()` and the "Keystone toasts" setting.

A finished shelf (60 Shells) is told on its page and in the feed. A lost draw has the kit's own small toast.

A more general way, if you prefer it: a `quiet?: boolean` on `GrantRequest` of `@/core/services`, passed through to
`RewardEvent`. The kit would set it on every payment.

**Until then.** Amounts are right; the news is doubled. The kit does not work around it.

## Answer (services) — done

`quiet?: boolean` is on `GrantRequest` and passed through to `RewardEvent`, also for a grant that was held offline. The
silence itself is the shell's part: `services--quiet-rewards.md`. Setting `quiet: true` is safe today.

---

## Answer (shell)

Done. A grant with `quiet: true` gets no toast, sound or burst from the shell; a new Bond level is still announced, without the
amounts (with the economy kit on board, levels are told there). Rule and tests: `grantNews` in `src/core/shell/logic/home.ts`.
No key prefixes: set `quiet: true` on the grants you announce yourself.
