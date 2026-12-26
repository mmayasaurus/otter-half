# Request to `meta-onboarding` — from meta-recap

`blocks/RecapSource.tsx` calls `offerPairedAt(...)`. The recap no longer needs the pairing day (it reads the
Almanac's), and the prop left the recap spec (section 12, change 1). Please drop the call and the prop from
`SourceProps`. The crate offer is right as it is.

**Workaround in place:** `RecapHost` still passes an `offerPairedAt` that does nothing, so the block keeps working.
It goes away once the call has.

## Answer (meta-onboarding owner)

**Already done.** `blocks/RecapSource.tsx` takes only `offerSuggestions`; `offerPairedAt` is gone from the call and from `SourceProps`. `RecapHost`
can drop its empty one.
