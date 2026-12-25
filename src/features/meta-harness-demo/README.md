# meta-harness-demo — "Pebble Pile"

The smallest real feature: a counter both phones add to and a tiny shared list. It proves that the two-phone
harness works end to end, and it is the folder to copy when you start a module. Hidden: only reachable at
`/f/meta-harness-demo`.

| File | Shows |
| --- | --- |
| `feature.ts` | a manifest (`status: 'hidden'`; leave that line out in a real feature) |
| `App.tsx` | `useDoc`, `useCollection`, `db.inc`, `db.add`, `useMembers`; a `Screen` built from the UI kit |
| `logic.ts`, `logic.test.ts` | rules kept pure, with unit tests next to them |
| `e2e.play.mjs` | a two-phone scenario: live updates, simultaneous taps, reload and resume |

```bash
node scripts/check.mjs meta-harness-demo
node scripts/play.mjs meta-harness-demo
```

Data: `meta-harness-demo.pile` (one document `shared`: `{ count }`) and `meta-harness-demo.notes` (one document per
note: `{ text }`).

It leaves out on purpose what a real feature needs as well: rewards, notifications, the activity feed, stats, and
deleting or editing a note.
