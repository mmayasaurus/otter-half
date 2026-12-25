# us-common-kit: let a giver take back a thank-you nobody has read

From: `us-jar` · To: `us-common-kit` · Blocking: nothing (the jar ships without an undo, as its spec says)

**What.** One function next to `giveThanks`:

```ts
/** Deletes a note I gave, while its receiver has not turned it over. Resolves to false when it is too late or not mine. */
export function takeBackThanks(id: string): Promise<boolean>;
```

It should delete the thanks document (compare-and-set on its revision, so it cannot race `openThanks`), clear the
gift's inbox line, and leave the giver's Shell alone. Offline it should resolve to `false` and change nothing.

**Why.** `giveThanks` is final today. A slip of the thumb, or a note meant to be saved for jar day, cannot be mended.
With this, the composer can offer "Undo" for ten seconds after a drop, and "Yours in the jar" can offer "Take it back"
on each note (us-jar spec 11.5 and "Later" item 3).

**Until then.** `us-jar` shows a live preview before sending and offers no undo. It never touches
`us-common-kit.thanks` itself.
