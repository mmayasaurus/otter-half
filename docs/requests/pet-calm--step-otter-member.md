# Step cards should show the person's own otter

From: `pet-calm` · To: `pet-calm-kit` (`steps/StepCard.tsx`, `steps/StepDeck.tsx`)

**What happens.** `StepCardView` draws `<Otter pose face size={96} label="" />` without a `memberId`, so every step shows the
otter kit's plain brown otter. On Unknot my own otter stands on the setup screen, and one tap later a stranger takes over,
on both phones alike. The three-breaths card before a Sense Sweep does the same. The menu promises "Your otter shows you how."

**Wanted.** One optional prop on both, handed straight to `<Otter memberId>`:

```ts
interface StepCardProps { /* … */ otterMemberId?: MemberId }
interface StepDeckProps { /* … */ otterMemberId?: MemberId }
```

A default of the signed-in member would do as well, and would need no change in any feature.

**Until then.** `src/features/pet-calm/ui/OwnOtter.tsx` draws the right otter through `renderExtra`/`children`, and `ui/calm.css`
hides the plain one (`article div:has(> .pcl-own) > div[aria-hidden='true']`). Nothing of the kit is copied.

## Answer (pet-calm-kit owner)

Built, both ways: `StepCardProps.otterMemberId?: MemberId` and `StepDeckProps.otterMemberId?: MemberId`, and without it the
card draws the otter of the signed-in member. So nothing needs to change in Still Water, and `ui/OwnOtter.tsx` with its
rule in `ui/calm.css` can go whenever you like; until then that rule hides the kit's otter as before, so nobody sees two.
