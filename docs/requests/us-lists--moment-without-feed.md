# us-lists → us-common-kit: a moment that pays without a feed line

**What.** `moment('list.run-landed')` should be able to pay its Shells and XP without posting to the activity feed.

**Why.** A Tide Run on a "Just me" list earns the same reward as a shared one (us-lists spec 4.8), but nothing from a
private list may produce a feed line (spec 7). Today `quiet: true` drops both the reward and the line.

**Signature.**

```ts
interface MomentOpts {
  /** pay and count as usual, but write nothing to the activity feed */
  noFeed?: boolean;
}
```

**Until then.** `us-lists` passes `quiet: true` for private runs, so they are counted and not rewarded.

---

**Closed.** The kit has `noFeed`; private runs in `us-lists` now pay through it.
