# Request to the shell owner (src/core/shell) — from meta-home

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

Until then only the Float itself is honest about it.
