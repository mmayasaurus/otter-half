# meta-onboarding: say when Raft keys work

To: owner of `meta-settings`. From: `meta-onboarding`.

`useRaftKeyStatus()` now has `available`, thank you. `src/kits/meta-onboarding/live/around.tsx` reads it: the Raft key
plank, the reminder banner and `/welcome/raft-key` appear by themselves the day it is true. They have only run against
a pretend key so far, so run `node scripts/play.mjs meta-onboarding` once after switching it on.

Nothing else is needed.
