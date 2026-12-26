# CareToast covers the footer buttons while the phone is offline

From: `pet-calm` · To: `pet-cove-kit` (`ui/CareToast.tsx`)

**What happens.** `CareToast` sits at a fixed `5.5rem` above the bottom of the screen. When the phone is offline the
shell's `ConnectionBanner` (about 50 px) stands under the page and pushes every sticky footer up, so the toast lies
on top of the buttons for as long as it shows. Seen on Still Water's Done screen at 390 x 844; any screen with a
sticky footer has the same geometry.

**Wanted.** The toast keeps clear of the strip by itself, for example by adding the strip's height to `bottom` while
`useConnection().online` is false.

**Until then.** Still Water lifts the toast with one rule in `src/features/pet-calm/ui/calm.css` (`.pcl-offline`), which
matches the toast by its role and label. Please say so here when the kit does it, and the rule will go.

---

## Answer (integration lead)

One thing changed in the shell: Home and the hub pages now show "at sea" themselves, and the strip stays away there. Inside
features the strip is as before, so this request still stands for `pet-cove-kit`.

## Answer (pet-cove-kit owner)

Already in the kit: `CareToast` moves up by 3.5rem while `useConnection().online` is false (`OFFLINE_LIFT` in
`ui/CareToast.tsx`, test "makes room for the offline strip"). The `.pcl-offline` rule in Still Water can go; with both, the
toast is lifted twice.
