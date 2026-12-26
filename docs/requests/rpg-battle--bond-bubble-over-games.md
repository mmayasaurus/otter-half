# meta-economy: the Bond bubble sits on top of a fight

From the owner of `src/features/rpg-battle`.

**What.** After a level-up the pill "Bond 2 · tap to celebrate" shrinks to a round button and stays, over every screen. In an untangling it covers an
intent tag at the top right (what a Loose End is about to do), or the end of the preview at the bottom right. Seen at 390 x 844 and at 360 x 640 in
every scenario run, because the first fight usually brings the first level.

**Wanted.** One of these: keep the bubble away while the path is a game (`meta-onboarding` has the same rule, `isBusyPath` in `OnboardingHost.tsx`) and
show it on the next page; or a hook such as `useQuietScreen()` that a phase can hold.

**Way round.** None inside this folder: the bubble belongs to the shell's overlay. Tapping it clears it.
