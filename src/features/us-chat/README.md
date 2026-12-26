# us-chat — Chat

The couple's one private thread. Spec: `docs/specs/us/us-chat.md`.

## What is built (all of v1)

- **Thread**: day separators, clusters, "Left for you", big emoji, links, long-text folding, quotes, reactions
  (menu, chips, double-tap), swipe-to-reply, edit (15 min), unsend with quote and photo clean-up, "seen", typing dots.
- **Message box**: draft that follows me across devices, replies, editing (what was being written waits), up to four
  photos, stickers, quick taps with cooldown, handoffs from other modules (`compose`).
- **Photos**: shrunk on the phone, sent through a device-local outbox that survives reloads, grid, full-screen viewer.
- **Ear Mode**: pin, banners, starters, closing, the one-time "Did the ear help?".
- **Search, Starred / For later, Photos, Settings**, the "Keep in Driftwood" sheet, and the home widget.

## How it is put together

| Folder | What |
|---|---|
| `model.ts`, `logic/`, `content/` | types, constants, pure rules and copy; all unit tested |
| `data/` | everything that reads or writes: `thread.ts` (month shards as one list), `send.ts`, `outbox.ts`, `composer.ts`, `cursors.ts`, `marks.ts`, `ear.ts`, `notify.ts`, `live.ts`. `data.test.ts` runs it against `fakeSdk.ts` |
| `ui/MessageList.tsx` | the scroller: render window, steady scrolling, what counts as seen |
| `ui/MessageRow.tsx` | the one pointer state machine per row |
| `screens/`, `App.tsx` | routes; the photo viewer lies over the screen it was opened from |

`us-chat.meta/totals` (`messages`, `photos`, `firstAt`) is a read-only contract for `us-almanac`.

## Deviations from the spec, and why

- **The message menu is a bottom sheet**, not a popover on the bubble. The UI kit exposes no anchored layer for custom
  content, and the sheet brings focus trapping, Escape and the back gesture. Same content, reactions on top.
- **Device-local flags** (recent searches, folded Ear banner, once-a-day quiet-wave note) use `@/core/prefs` instead of
  idb-keyval. Only the photo outbox needs IndexedDB.
- **The outbox resumes when Chat is opened** and whenever the connection returns while it is open, not at app start:
  a feature has no hook that runs before it is opened.
- **Closing an Ear request also takes back its unread inbox item**, so nobody comes running to a closed request.
- **Photos and an attached object together** go out as two messages; a message holds one or the other.
- **Someone who hides their presence, or is on a quiet tide, is never shown as here**: no dot, no "here with you", no
  typing. The app shell asks this of every screen that shows presence (`docs/api/shell.md`). Whether the thread is open
  in front of them still decides if a notification is worth sending.
- **"photos" in Search finds every photo message**, so the hint chip does what it says.

## Known gaps

- While offline two lines show: Chat's own under the header (the spec asks for it) and the app shell's strip at the
  bottom of every screen. Only the shell can drop its own.
- Two tabs of the same person open on Chat could both upload the same waiting photo.
- Photos removed by an unsend while offline stay on the server unreferenced (the spec accepts this).

## Later (named in the spec, not built)

- Scheduled sends ("deliver at their morning").
- Search filters (photos, links, who, dates) and a shelf of links.
- A pinned-messages shelf; thread wallpapers from Cove decor.
- Voice notes, if the platform adds audio.
- "Send to..." from a message to Lists or Calendar.
- "Bring up later": For later items handed to the Seal Kit's talk-later list.
- Hide-for-me, and removing an unsent line.
