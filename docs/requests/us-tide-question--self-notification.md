# us-tide-question → core services: a scheduled note to myself

**What.** A way for a member to schedule a notification addressed to themselves.

**Why.** The daily invitation ("A new question washed up") belongs to the person who set a delivery time.
`notify` only addresses the partner, so in v1 the invitation exists as a widget state and never as a push
(`docs/specs/us/us-tide-question.md` 4.9 and 11.4).

**Exact signature.**

```ts
/** Replaces an earlier one with the same key. Quiet hours apply. Resolves null when push is off on this phone. */
notify.scheduleMine(o: {
  feature: string; title: string; body?: string; link: string; key: string;
  daily: { at: 'HH:mm' };                 // this member's local time
}): Promise<string | null>;
notify.cancelMine(key: string): Promise<void>;
```

**Workaround in place.** `Widget.tsx` shows the invitation on Home from the delivery time onward.
