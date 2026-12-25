# Request: `removeComment` in `us-common-kit`

From: `us-seal-kit` (ResponseTray) · To: owner of `us-common-kit`

## What

Export a programmatic way to take back a comment that was posted with `postComment`:

```ts
/** Soft-deletes my own comment (sets `deletedAt`), exactly like "Remove" in ThreadSheet. No-op for an unknown id
 *  or a comment that is not mine. */
export function removeComment(id: string): Promise<void>;
```

`postComment(target, c): Promise<string>` already returns the comment id, so nothing else is needed.

## Why

The Seal Kit's `ResponseTray` (docs/specs/us/us-seal-kit.md 4.6 and 11.4) posts a one-tap reply into the target's
thread and then shows a 4-second toast "Sent · Undo". Undo has to delete that comment. The comments collection
belongs to `us-common-kit`, so the Seal Kit must not write `deletedAt` itself.

## Workaround in place until this lands

`ResponseTray` holds the reply for the 4 seconds the "Sent · Undo" toast is on screen and only then calls
`postComment` (it also posts immediately if the tray unmounts or the page is hidden). Undo therefore works, but
the partner sees the reply 4 seconds later than they could. When `removeComment` exists the tray will post at
once and call it on Undo; nothing changes for feature authors.
