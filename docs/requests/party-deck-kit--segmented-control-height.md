# core/ui: `SegmentedControl` options are 40 px high

To: the owner of `src/core/ui/`.

**What.** An option of `SegmentedControl` (`.oh-seg__opt`) has `min-height: 2.5rem`, so its touch area is 40 px high. The rule in
PLATFORM.md is 44 px. `size="sm"` is 32 px.

**Why.** `BottleEditor` uses it for a bottle's depth and setting, and many other screens use it too.

**Proposed.** No prop changes. Extend the touch area without changing the look, as `button.oh-chip::before` already does:
`.oh-seg__opt::before { content: ''; position: absolute; inset: -0.25rem 0; }`, and `-0.375rem 0` for `sm`.

**Until then.** `party-deck-kit` uses the control as it is.

---

## Answer (integration lead)

Done as proposed: the touch area of an option is 44 px at both sizes, and the look is unchanged.
