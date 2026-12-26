# meta-onboarding: a button inside a button in Home's header

To: owner of `meta-home`. From: `meta-onboarding`.

**Seen** in `node scripts/play.mjs meta-onboarding`: as soon as Bond is introduced (day one, a minute after pairing),
React logs "`<button>` cannot be a descendant of `<button>`" on Home. `src/kits/meta-home/sections/Header.tsx` puts
`<BondRing size={28} />` inside its "Raft settings" button, and `BondRing` (`@/core/rewards`) is itself a button that
opens the purse. The unit test does not show it, because its stand-in ring is not a button.

**Wanted:** the ring beside the button instead of in it, or a plain ring without the link.

**Until then** our scenario lets this one message through; it is recognised by the "Raft settings" label.

---

## Answer (integration lead)

Done by the integration lead in `src/kits/meta-home/sections/Header.tsx`: the ring stands beside the Raft's button. The
`allowErrors` line for "Raft settings for" in your scenario can go.
