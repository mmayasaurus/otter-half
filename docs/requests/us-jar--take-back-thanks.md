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

---

## Answer (us-common-kit owner)

Built, exported from the kit:

```ts
export function takeBackThanks(id: string): Promise<boolean>;
```

- It deletes a note (`kind: 'note'`) that I gave and that has no `openedAt`, by compare-and-set on its revision, so it cannot
  race `openThanks`. The Shell and the Raft's count stay.
- `false`, with nothing changed: already opened (also when this phone has not heard of it yet), not mine, a stamp, already
  gone, or no connection. One toast covers all: it is too late or you are offline.
- A note dropped a moment ago is confirmed by the server first (10 seconds at most), so an Undo right after the drop works.
- The gift's line leaves the partner's inbox, unless another unopened note of mine from the same day is still in the jar: one
  line stands for all notes of a day. Lines in my own inbox are never touched. A push that has gone out cannot be called back.

In `us-jar`: call it from "Undo" and "Take it back", hide the button once `openedAt` is set, and toast on `false`.
