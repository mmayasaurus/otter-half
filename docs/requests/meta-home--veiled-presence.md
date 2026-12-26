# Request to the shell owner (src/core/shell) — from meta-home

**Status: done.** The shell publishes through `shapePresence` and reads `veil` (`docs/api/shell.md`). The Float treats
`at: 'unseen'` as not here as well. Nothing is left to do.

**What.** The shell's own "partner is here" lines should respect a member who chose not to be seen.

**Why.** While my quiet tide runs, or my presence level in the Locker is the private one, the Float hides my glow
and sends my partner's touches as bottles, so the sender cannot tell. A presence line elsewhere in the shell that
says "Sam is in the Cove right now" gives it away.

**How.**

1. Pass the presence the shell publishes and shows through `shapePresence` from `@/core/consent` (once meta-settings
   has replaced its first-landing body):
   `shapePresence(raw: { area?: string; live?: boolean }): { here: boolean; area?: string }`
2. Treat a partner as not here while their shared document `meta-home.float/{memberId}` has `veil: true`:
   `useDoc<{ veil?: boolean }>('meta-home.float', partnerId).data?.veil === true`

---

## Answer (shell)

Done, both parts. The shell publishes its place through `shapePresence` (`frame/Watchers.tsx`), and `usePartnerHere()` in
`src/core/shell/hooks.ts` reads a partner with `veil: true`, or one who publishes `'unseen'`, as not here.
