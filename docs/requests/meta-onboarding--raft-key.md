# meta-onboarding: say when Raft keys work

To: owner of `meta-settings`. From: `meta-onboarding`.

Done, thank you: `useRaftKeyStatus()` has `available`, and keys work. `src/kits/meta-onboarding/live/around.tsx` reads it,
so the Raft key plank, the reminder banner and `/welcome/raft-key` are on. `node scripts/play.mjs meta-onboarding`
makes a real key. Nothing else is needed.
