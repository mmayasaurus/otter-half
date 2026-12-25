# `us-chat` — Chat

Feature · domain Together · size L (upper end) · priority 1 · depends on `us-common-kit`
Route `/f/us-chat` · folder `src/features/us-chat/` · binding: `docs/BRIEF.md`, `docs/PLATFORM.md`,
`docs/specs/us/_overview.md`

Manifest:

```ts
export default defineFeature({
  id: 'us-chat', title: 'Chat', tagline: 'Your own little thread', icon: '💬',
  load: () => import('./App'), widget: () => import('./Widget'),
  keywords: ['message', 'text', 'talk', 'photo', 'sticker'], order: 10, needsPartner: false,
});
```

---

## 1. Summary and fantasy

Chat is the couple's own thread: one private, two-person conversation that is fast, plain and boring-reliable,
with the small basics people miss in other couple apps (reply-to, reactions, edit, unsend, search). It is a
tool, so it has a plain name and no gimmicks in the way of typing; the warmth lives at the edges: both otters in
the header, one-tap otter stickers for the things couples say ten times a week ("on my way", "home safe"), and
**Ear Mode**, a banner the speaker pins before venting so the listener knows whether to listen, think along,
distract, cheer, or just send a hug. Nothing in it measures either person: no "last online", no message tallies
per partner, no rewards for volume.

## 2. Modes and two-player model

One shared thread per Raft. There are no channels, groups or secondary threads.

| Situation | What happens |
|---|---|
| Both online, both in the thread | Messages appear on the other phone within about a second (synced documents). Typing dots and "here with you" presence travel over the realtime channel and presence. Reactions, edits, unsends and the Ear Mode banner update live. A quiet "seen" sits under my latest message once it has been on their screen. |
| Partner online elsewhere in the app | Same data flow. The header says "around". The sender's phone posts one batched gift-class inbox item. |
| Partner offline or busy | Fully async. I keep writing; every message is a document that syncs when they surface. They get one inbox item ("Sam left you 3 messages") and the thread opens at a "Left for you" divider. Nothing waits on them and nothing tells me they are absent. |
| I am offline | Input is never disabled. Messages apply locally at once, show the `SyncWave` "will sync" icon, and are delivered in order on reconnect. Photos wait in a device outbox and upload when the connection returns. |
| Not paired yet (`usePartner() === null`) | The thread opens and accepts messages ("They'll find these when they climb aboard"). Typing, seen, presence, Ear Mode, notifications and the Bond drip are off. A `PartnerGate` invite card sits at the top of the thread. |

Solo value (partner away): search the whole thread, star messages and keep them as keepsakes, a private
"For later" shelf, a synced composer draft, and a photo gallery.

Sync primitives used: **plain optimistic document writes only** (`set`, `merge`, `inc`). Chat uses **no
compare-and-set** anywhere, because every send, edit, reaction and unsend must work offline. Concurrency is safe
by construction: one document per message, reactions are a per-member key merged into the message, cursors are
one document per member, and each member only ever writes their own keys (section 5.7).

## 3. Screens and flows

All screens use `Screen` from `@/core/ui`. Paths are inside the feature (`nav.go`).

| Path | Screen |
|---|---|
| `/` | Thread |
| `/m/:month/:id` | Thread, scrolled to one message (the canonical in-app path) |
| `/message/:ref` | Ref route. `ref` = `<month>.<id>`, split at the **first** dot → replace with `/m/:month/:id`. Malformed → `/` |
| `/thread/:id`, `/day/:day` | Ref routes for the kinds `thread` and `day` → replace with `/` |
| `/photo/:month/:id/:n` | Full-screen photo viewer (n = 0-based index in that message) |
| `/search` | Search |
| `/saved` | Starred and For later |
| `/photos` | Photo gallery |
| `/settings` | Chat settings |

The ref routes exist because the common kit links every `UsRef` as `/f/<module>/<kind>/<encoded id>`
(`refLink`). Any other unknown path goes to `/`.

Sheets (Ear Mode, stickers, message menu, keep-as-keepsake) are not routes; they close on back.

### 3.1 Thread (`/`)

`<Screen scroll={false} padded={false} back footer={<Composer/>}>` with its own scroller.

**Header**

- Partner `Avatar` (size 36, `presence` dot only while `usePresence().online`), partner name in `font-display`.
- Subtitle, first match wins:
  1. partner typing → animated typing label "writing…" (the dots also show in the thread);
  2. `partnerInThread` (4.10) → "here with you";
  3. partner online elsewhere → "around";
  4. apart mode on (`useTogetherProfile()[0].apartMode`) → their local time, "07:42 for Sam", from
     `timeForBoth(now()).theirs`, refreshed every 30 s;
  5. otherwise nothing. **Never** a last-seen time, "offline", or "away since".
- `<SkyBadge member={partner.id} size="sm" />` right of the name (renders nothing when the Sky is expired).
- Actions: search `IconButton` (→ `/search`) and an overflow `Menu`: Starred and For later, Photos, Ear Mode,
  Settings.
- Offline: one quiet line under the header, `bg-surface-2 text-ink-2`: "You're offline. Keep writing, it all
  goes when you surface." No modal, nothing disabled.

**Message list** (`role="log"`, `aria-live="polite"`)

- Rows, oldest at top, newest at bottom: day separators, message rows, system rows (Ear marker, unsent line),
  one "Left for you" divider, outbox rows, typing row.
- My messages right-aligned on `bg-primary-soft`; partner's left-aligned on `bg-surface` with `border-line`.
  A 3 px colour tick on the cluster tail uses the author's `member.color` (inline style; the only non-token
  colour). Partner's small `OtterAvatar` (24 px) sits beside the last bubble of each of their clusters.
- Bubble `max-width: 82%`, `white-space: pre-wrap`, `overflow-wrap: anywhere`. Text longer than 12 rendered
  lines is clamped with a "Show more" button.
- Under the last bubble of a cluster: time (`formatClock`), plus "edited" when `editedAt` is set. Tapping any
  bubble toggles its own exact time and reveals a "⋯" actions button; in apart mode the expanded line shows both
  clocks, "14:05 for you · 22:05 for Sam" (`timeForBoth(at)`).
- Under my latest sent message only: `SyncWave pending` while `doc.pending`, or a quiet lowercase "seen" in
  `text-ink-3` when rule 4.9 holds. No ticks, no timestamp, no "delivered".
- By kind: `text` → bubble (or big emoji, 4.3); `photo` → grid plus caption in one bubble (4.8); `sticker` →
  `<Sticker id size={120} />` with no bubble; `tap` → animated otter sticker (4.7); `share` → a card bubble
  holding the object's emoji, title and module name with `<RefChip target={share} />` as the tappable part
  (tap → `openRef(share)`), and the optional text beneath; `ear` → system chip (4.11).
- Reaction chips overlap the bubble's bottom edge (section 4.5).
- Reply quote inside the bubble top: a 2-line mini card with author name in their colour, snippet or thumb.
  Tap → jump to the original (section 4.4).
- Floating pill, bottom-right above the composer, when the list is more than 300 px from the bottom:
  "↓" with a count of messages that arrived since I scrolled up ("↓ 2 new"). Tap → scroll to bottom.
- Floating pill, top-centre, when a partner message arrives live *above* the newest row and outside the
  viewport (late sync, section 4.2): "↑ An earlier message just surfaced". Tap → scroll to it and flash it.
- Top of history: when the window reaches the first loaded row, older months load on demand (section 4.1).
  At the true beginning a card: both otters floating paw in paw, "This is where your thread begins ·
  {formatDay(space.createdAt)}".

**Opening position**

1. Deep link `/m/:month/:id` → that message centred and flashed (1.2 s `bg-accent-soft` pulse).
2. Else if there are unread partner messages → the "Left for you" divider sits one third from the top
   (or the list is simply at the bottom if everything unread fits on screen).
3. Else → bottom.

**States**

- Loading: `loading` is only the local cache read. Show cached rows immediately; show 6 `Skeleton` bubbles only
  when the cache is empty and the first server load has not finished. Never a spinner for sync.
- Empty (no messages at all): `EmptyState` with both otters, a rotating invitation line (section 6.5), and the
  quick-tap tray pulsing once. Not paired: the `PartnerGate` card above it.
- Error loading an older month while offline and uncached: an inline row "Older messages need a connection"
  with a "Try again" button. The rest of the thread stays usable.
- A rejected write (the platform rolls it back and toasts): if the vanished message was sent from this device in
  this session, its text returns to the composer when the composer is empty, with the toast "That one didn't
  go. It's back in the box."

### 3.2 Composer (sticky footer of the thread)

Top to bottom, all inside the safe area and above the keyboard (`useKeyboardInset`):

1. **Ear prompt card** (only in the cases of section 4.11).
2. **Reply bar** when replying: author name, snippet, close button "Cancel reply".
3. **Attachment strip** when photos are staged (up to 4 thumbnails 64 px, each with a remove button) or a
   shared object is attached (`RefChip` with a remove button).
4. **Quick-tap tray**: one horizontally scrollable row of six chips (section 4.7). Visible while the text box is
   empty and no photos are staged; slides away while typing. Can be hidden in settings.
5. **Input row**: "+" `IconButton` (opens a small `Menu`: Photos, Sticker, Ask for an ear), auto-growing
   `TextArea` (1 to 5 lines, placeholder "Message {partner.name}", or "Leave a note for later" when unpaired),
   then a sticker `IconButton` while the box is empty or a round send button (label "Send") when there is text,
   staged photos or an attached object.

- Enter inserts a newline on touch keyboards. With a hardware keyboard (`pointer: fine`), Enter sends and
  Shift+Enter inserts a newline.
- A character counter appears from 3,800 characters; input stops at 4,000.
- Editing: choosing Edit puts the message text in the box with an "Editing" bar (close = cancel) and the send
  button becomes a check labelled "Save edit".
- The draft (text, reply target, attached object) autosaves to a private document (section 5.5), debounced 1 s,
  flushed on blur and unmount, so it follows me across devices and survives reloads. Staged photos are
  device-local and are not part of the synced draft.
- Handoff: on mount, `useHandoff('compose')`. If it returns a draft: text is appended to any existing draft text
  after a newline, `share` replaces any attached object, the result is saved to my draft document, then
  `done()` is called exactly once and the text box is focused.

### 3.3 Message menu (long-press, or the "⋯" button, or keyboard Enter on a focused bubble)

A popover anchored to the bubble: a reaction row on top, actions below.

- Reaction row: six emoji (default palette section 6.4; the first slots are replaced by my up to three most
  recently used) plus "+" opening `EmojiPicker`. My current reaction is highlighted; tapping it removes it.
- Actions, shown only when applicable (section 4.6): Reply · Copy · Star / Unstar · Save for later / Remove from
  later · Edit · Unsend.
- Star → after starring, a toast with an action "Keep in Driftwood" (not offered for `inEar` messages).
  The action opens the **keep sheet**: title `TextField` (prefilled, section 4.12), kind `Chip`s (Memory ·
  Laugh · Win · First), `Button` "Keep it".
- Unsend → `confirmDialog({ title: 'Unsend this message?', body: 'It disappears for both of you. A small
  "unsent" line stays.', confirmLabel: 'Unsend', danger: true })`.

### 3.4 Photos: staging, grid, viewer

- "+" → Photos opens `<input type="file" accept="image/*" multiple>` (the OS offers camera or library).
- More than 4 chosen: the first 4 are staged; toast "Four per message. Send these, then the next batch."
- A file that cannot be decoded: skipped; toast "Couldn't read one of those photos. Try another?"
- In the thread a photo message renders a grid (section 4.8) of thumbnails, caption below, inside one bubble.
- Tap a photo → `/photo/:month/:id/:n`: black-backed full-screen viewer. Horizontal swipe moves between the
  photos of that message (from the gallery: across all loaded photos). Pinch zoom 1× to 4×, double-tap toggles
  1× and 2.5× centred on the tap, drag pans while zoomed, swipe down at 1× closes. Controls: close, "−" / "+"
  zoom buttons, "Save" (`navigator.share({ files })` when available, else a download link), and
  "Go to message" when opened from the gallery. Loading: thumb first (blurred up), then the full image.
  Error: "This photo isn't available right now" with a retry button.

### 3.5 Sticker sheet

`Sheet` with a "Recent" row (my last 8, from `useMySetting('us-chat.recentStickers', [])`) and a 4-column grid
of every entry in `STICKERS` from `us-common-kit`, each a `<button aria-label={label}>` rendering
`<Sticker id size={72} />`. Tapping one sends it at once and closes the sheet. If `STICKERS` is empty (kit not
finished) the "Sticker" entry points are hidden.

### 3.6 Ear Mode sheet and banner

- **Start** ("+" → Ask for an ear, or header menu → Ear Mode): `Sheet` titled "What would help?", five mode
  cards (section 6.2), an optional `TextField` "About… (optional)" up to 80 characters, `Button` "Pin it".
  If I already have an active banner the sheet opens on my current choice and the button reads "Update".
- **Banner** (sticky under the header, slides with the thread): one per member with an active pin; the
  partner's request is listed first, mine second.
  - Mine: "You asked for: just listen", the optional note, "until 16:40" (`formatClock(expiresAt)`),
    buttons "Change" and "All good". "All good" swaps the buttons for "That helped" and "Just closing".
  - Theirs: "{Name} would like: just listen", the note, the listener's job line, and three reply starter chips
    that insert text into the composer (never auto-send). For mode `hug` the starters are replaced by one
    `Button` "Send a hug" (sends the `hug` quick tap). A chevron collapses the banner to a single-line chip
    (device-local, per pin).
- After the speaker taps "That helped": the listener's banner turns into "That helped." with a soft glow for
  6 s (only if it is on screen), then leaves. No confetti.
- Empty and offline behave like any other write: pinning offline works locally and syncs later.

### 3.7 Search (`/search`)

- Auto-focused `TextField` "Search your thread"; results update 200 ms after typing stops; minimum 2 characters.
- Result row: author colour dot, name, day (`formatDay`), a one-line excerpt with the matches in
  `bg-accent-soft`, a thumb for photo messages. Newest first. Tap → `/m/:month/:id`.
- Footer: "Searched back to {Month YYYY}" and a `Button` "Look further back" while older months exist
  (section 4.13). At the beginning: "That's the whole thread."
- Empty query: three hint chips that fill the box ("photos", a recent sticker label, the partner's name) and the
  last 5 searches (device-local). No results: "Nothing by that name yet. Try fewer words?"

### 3.8 Starred and For later (`/saved`)

`SegmentedControl` Starred | For later. Rows come from my private marks (section 5.4) and render from their
stored snapshot, so no month needs loading: author dot, excerpt or thumb, day. Tap → jump to the message.
For-later rows have a trailing "Done" check that removes the mark. Swipe left or the row menu → "Unstar" /
"Remove". Empty states: "Star a message to find it here in a blink." / "Park things here to come back to: a
link, a question, a thing to bring up in person." Both lists are private to me; the partner never sees them.

### 3.9 Photos (`/photos`)

3-column square grid of thumbnails, newest first, grouped under month headings, built from photo messages in
the loaded months. Scrolling to the end loads older months (same loader as the thread). Tap → viewer across all
loaded photos. Empty: "No photos yet. The first one's on you." with a `Button` "Send a photo" that returns to
the thread and opens the picker.

### 3.10 Settings (`/settings`)

| Control | Stored in | Default | Copy |
|---|---|---|---|
| `Switch` Seen | my shared cursor doc `shareSeen` | on | "Seen is a two-way street: switch yours off and theirs goes quiet for you too." |
| `Switch` Typing dots | `useMySetting('us-chat.typing')` | on | "Off means you neither send nor see them." |
| `Switch` Message peek | my shared cursor doc `preview` | on | "Show the first words of a new message in my inbox." |
| `Switch` Quick taps row | `useMySetting('us-chat.tray')` | on | |
| `Switch` Chat sounds | `useMySetting('us-chat.sounds')` | on | "Little pops for sending and receiving. Follows the app's sound setting." |
| Static line | | | "Chat never shows when either of you was last here." |

### 3.11 Home widget (`Widget.tsx`, light)

Reads only `useInbox()` (never loads a message collection). If an unread item with key
`us-chat:new:<me.id>` exists: its title and body, tap → chat. Otherwise: both otter avatars, "Say hi", and a
wave button that sends the `wave` quick tap. First item to cut if time is short.

## 4. Rules and mechanics

Constants (export from `model.ts`):

| Name | Value | Name | Value |
|---|---|---|---|
| `TEXT_MAX` | 4000 chars | `EDIT_WINDOW_MS` | 15 min |
| `PHOTOS_MAX` | 4 per message | `EAR_MS` | 2 h |
| `PHOTO_EDGE` / `THUMB_EDGE` | 1600 / 360 px | `EAR_PROMPT_MS` | 24 h after expiry |
| `SNIPPET_MAX` | 80 chars | `TAP_COOLDOWN_MS` | 3 s per quick tap |
| `PREVIEW_MAX` | 80 chars | `TYPING_SEND_MS` / `TYPING_TTL_MS` | 3 s / 5 s |
| `CLUSTER_GAP_MS` | 5 min | `CURSOR_DEBOUNCE_MS` | 800 ms |
| `LONG_PRESS_MS` / move tolerance | 450 ms / 8 px | `DRAFT_DEBOUNCE_MS` | 1000 ms |
| `SWIPE_REPLY_PX` / max drag | 56 / 80 px | `OUTBOX_MAX_PHOTOS` | 12 |
| `WINDOW_INITIAL` / `STEP` / `MAX` | 120 / 80 / 400 rows | `SEARCH_MIN` | 2 chars |

Time is always `now()`; local days are `day.key(ts)` / `day.today()`.

### 4.1 Storage shape, months, loading

- One document per message, in a collection sharded by UTC month of the message's `at`:
  `us-chat.messages.<YYYY-MM>` (for example `us-chat.messages.2026-12`). `monthKey(at)` is pure and UTC so
  both phones always agree. A message never changes shard.
- Document id = `newId()`. Thread order is **ascending id** across all loaded shards. Author = `doc.createdBy`.
- On mount load the current month and the previous month (`db.load`), subscribe to both, and merge.
  Loaded months are always a contiguous run ending at the current month. Re-check the current month on every
  send and every 60 s; when it rolls over, add the new shard.
- The oldest possible month is `monthKey(space.createdAt)`. Loading older: when the render window reaches the
  first loaded row, load the next older month. An empty month continues automatically (at most 6 months per
  trigger). Jumping to a message in month M loads every month from M to the oldest loaded one, newest first,
  showing "Swimming back to {Month YYYY}…" as a `Skeleton` row. If the message is not found after loading:
  toast "Couldn't find that message", stay at the bottom.
- Render window: only rows `[start, end)` of the merged list are mounted. Initially the last `WINDOW_INITIAL`.
  Sentinels at both ends grow the window by `WINDOW_STEP`; beyond `WINDOW_MAX` rows the far end is trimmed.
  When rows are added above, keep the viewport still: record `scrollHeight` before the commit and add the
  difference to `scrollTop` in `useLayoutEffect`. Jumping sets the window to `[i − 40, i + 120)`; the "↓" pill
  resets it to the tail.
- "At bottom" means within 80 px of the end. New rows auto-scroll only when I am at bottom or the row is mine.

### 4.2 Sending

`send(payload)`:

1. Trim the text. Collapse runs of 3+ newlines to 2. Reject empty text unless there are photos, a sticker, a
   tap or a shared object. Enforce `TEXT_MAX`.
2. Kind: staged photos → `photo` (text is the caption); else attached `UsRef` → `share`; else `text`.
   Stickers, quick taps and Ear markers are sent by their own buttons with kinds `sticker`, `tap`, `ear`.
3. Set `inEar: true` when any Ear pin (mine or the partner's) is active at this moment (4.11).
4. Non-photo kinds: `id = newId()`, `at = now()`, `db.set('us-chat.messages.' + monthKey(at), id, data)`.
   The promise resolves on local apply; clear the composer and the draft document immediately.
5. Photo kind: goes through the outbox (4.8); its `id` and `at` are assigned when the uploads finish, so a
   photo message always lands at the delivery end of the thread on both phones.
6. After the local write: `db.inc('us-chat.meta', 'totals', 'messages', 1)` (and `'photos'` by the photo
   count); if `totals.firstAt` is missing, `db.merge` it to `at`. These totals only ever go up; unsend does
   not decrement.
7. Then the notification step (4.14) and the exchange check (4.15).

Offline: nothing above needs the server. A queued message shows `SyncWave` until `doc.pending` is false. The
SDK delivers queued writes in order, so one device's messages always arrive in the order they were written.

Late arrivals: a message written offline carries an id from the moment it was written, so on the partner's
phone it can sort above messages they sent in the meantime. It is still unread for them (4.9 counts only the
other author's messages), the thread opens at it, and if it arrives while they are looking at the bottom the
"↑ An earlier message just surfaced" pill appears. Detection is a pure diff: a partner-authored id that was not
in the previous snapshot of an already-loaded shard and is lower than the highest id previously known.

### 4.3 Rows, day separators, clusters, emoji-only

`buildRows(messages, outbox, { me, readAtOpen, today, tz })` is pure and returns the list to render:

- A **day separator** before the first row of each viewer-local day: "Today", "Yesterday", the weekday name for
  the previous 5 days, otherwise `formatDay`. (Two phones in different time zones may place separators
  differently; that is intended.)
- A **cluster** is a run of consecutive messages by the same author, on the same local day, each within
  `CLUSTER_GAP_MS` of the previous, none of them a system row. Each message row carries
  `pos: 'single' | 'first' | 'middle' | 'last'` (spacing 2 px inside a cluster, 10 px between clusters),
  `showAvatar` (partner's `last` or `single`), `showTime` (`last` or `single`).
- **System rows**: an unsent message → centred `text-ink-3` line "You unsent a message" /
  "{Name} unsent a message"; an Ear marker → centred chip (4.11). System rows break clusters.
- **Left-for-you divider**: one row before the first partner message with `id > readAtOpen`, where
  `readAtOpen` is my read cursor captured when the screen mounted. Label "Left for you". It stays put for the
  whole visit and is recomputed on the next mount. If no cursor exists yet (new device, new member) the divider
  goes before the oldest loaded partner message only when there are 20 or fewer of them; otherwise none.
- **Emoji-only**: `emojiOnly(text)` returns the number of emoji when the text consists solely of emoji and
  whitespace, else 0. Count grapheme clusters with `Intl.Segmenter`; a cluster is an emoji when it matches
  `\p{Extended_Pictographic}`, a regional-indicator pair, or a keycap sequence (ZWJ sequences and skin tones
  count as one). Render without a bubble: 1 → 48 px, 2 to 3 → 40 px, 4 to 6 → 30 px, 7+ → normal bubble.
  A reply quote, if any, still renders above in a mini bubble.
- **Links**: `linkify(text)` splits text into plain and `http(s)://` URL tokens (trailing `.,!?)` excluded).
  URLs render as `<a target="_blank" rel="noopener noreferrer">`. No previews are fetched.

### 4.4 Reply

- Start: swipe **right** on any bubble (mine or theirs), or Reply in the menu. The swipe engages when horizontal travel exceeds 10 px and the angle is under 30° from
  horizontal; the bubble follows the finger with rubber-banding up to 80 px; a reply glyph fades in;
  crossing 56 px fires `haptics.light()` once; release past the threshold starts the reply, otherwise it
  springs back. Vertical scrolling is locked only while the swipe is engaged.
- The new message stores `replyTo: { m, id, by, kind, snippet, thumb? }`. `snippet = previewOf(original)`
  capped at `SNIPPET_MAX`; `thumb` is the first photo's thumb id.
- Rendering the quote: if the original is loaded, render it live (current text, "Unsent message" when unsent);
  otherwise render the stored snippet. Tap → jump (4.1) and flash.
- Any kind except `ear` can be replied to. A reply can itself be any composer kind. One level only (the quote
  never shows the original's own quote).

### 4.5 Reactions

- Stored on the message as `rx: { [memberId]: emoji }`: one reaction per member per message.
- Set: `db.merge(coll, id, { rx: { [me.id]: emoji } })`. Remove: the same with `null`. Because each member
  writes only their own key and nested objects merge, both can react in the same instant without conflict.
- Display: one chip per distinct emoji; when both chose the same emoji the chip shows that emoji and "2".
  My own is ringed in my colour. Tapping a chip toggles my reaction to that emoji.
- Double-tap a bubble toggles ❤️ for me.
- Allowed on every kind except `ear` and unsent rows. Reactions never notify and never reward; they animate
  live if the partner is watching (section 8).
- Recently used: `useMySetting('us-chat.recentReactions', [])`, most recent first, max 3, de-duplicated.

### 4.6 Menu availability, edit, unsend

| Action | Kinds | Whose | Extra condition |
|---|---|---|---|
| React | all but `ear` | both | not unsent |
| Reply | all but `ear` | both | not unsent |
| Copy | `text`; `photo` and `share` with text | both | copies `text` via `navigator.clipboard`; toast "Copied" |
| Star, Save for later | all but `ear` | both | not unsent, not an outbox row |
| Edit | `text`, and the caption of `photo` / `share` | mine | `now() − at ≤ EDIT_WINDOW_MS`, not an outbox row |
| Unsend | all | mine | any age |

- **Edit**: `db.merge(coll, id, { text, editedAt: now() })`. The window is checked when opening the editor and
  again on save. If it lapsed while editing: nothing is written, the text stays in the composer as a new
  draft, toast "Edits close after 15 minutes. It's here as a new message if you want it." A `text` message
  cannot be edited to empty (the save button is disabled; hint "Unsend instead?"); a caption can. No edit
  history is kept. Works offline.
- **Unsend** (soft delete), one merge:
  `{ unsentAt: now(), text: null, photos: null, sticker: null, tap: null, share: null, ear: null,
     replyTo: null, rx: null }`. Then, best effort and in this order:
  1. scrub quotes: in every loaded shard, for messages with `replyTo.id === id`, merge
     `{ replyTo: { snippet: null, thumb: null } }` (one `db.batch`, at most 100 ops);
  2. `blobs.remove` each photo's `id` and `thumb` (skipped silently when offline; orphans are acceptable);
  3. `unkeep(messageRef)` so a keepsake made from it does not outlive it;
  4. if it was an Ear marker, end my pin (`endedAt: now()`);
  5. refresh or clear the partner notification (4.14).
- Rendering always treats `unsentAt` as final: every other field is ignored. Self-heal: when my client sees one
  of my own documents with `unsentAt` and any content field (a late edit from another device), it re-applies
  the nulling merge.
- Unsend does not refund a wave, and does not decrement totals. There is no "hide for me" in v1.
- Marks cleanup: on thread load, any of my marks whose message is loaded and unsent is deleted.

### 4.7 Quick taps

- Six fixed taps in this order: `wave`, `hug`, `kiss`, `on-my-way`, `home-safe`, `thinking-of-you`
  (section 6.1). One tap sends a `kind: 'tap'` message at once; no confirmation.
- Cooldown: after sending a tap its chip shows a 3 s ring and ignores taps; the other chips stay live.
- Rendering: a 132 px animated otter sticker, no bubble, the label in `text-ink-2` beneath. The otters use the
  sender's `OtterLook` (and the partner's where two otters appear). The one-shot animation plays the first time
  the row enters the viewport on each phone in a visit if the message is under 24 h old; tapping replays it.
- **Wave** uses the domain cap. The chip shows `useWavesLeftToday()` as up to three small dots. On tap:
  `const r = await sendWave('wave', chatRef)`, and the tap message is written regardless.
  - `'sent'` → the kit delivers the ping; chat skips its own gift notification for this message.
  - `'held-for-quiet-hours'` → same, no extra copy.
  - `'too-soon'` (the kit allows one wave per subject per hour, and `chatRef` is one subject; no slot is used) →
    a normal message with the normal batched notification, no toast.
  - `'no-partner'` → a normal message; nothing is notified.
  - `'cap-reached'` → the message is a normal message (normal batched gift notification). Once per local day
    show the toast "That's today's three waves. This one's a quiet wave; it's in the thread for when they look."
  `chatRef = { module: 'us-chat', kind: 'thread', id: 'thread', title: 'Chat', emoji: '💬' }`.
- The other five taps are ordinary messages with ordinary notifications.
- Receiving side: when the thread is mounted and visible, call `notify.markAllRead('us-chat')` once per arrival
  burst. The kit files the wave's inbox item under this module, so a wave that has been seen here is done.

### 4.8 Photos and the outbox

- For each chosen file: `createImageBitmap(file, { imageOrientation: 'from-image' })`, draw to a canvas scaled
  so the long edge is at most `PHOTO_EDGE`, export JPEG quality 0.85 (`full`), and again at `THUMB_EDGE`
  quality 0.7 (`thumb`). Keep `w`, `h` of the full image. Staging shows the thumbs via object URLs.
- Sending creates an **outbox item** (device-local, `idb-keyval`, key
  `us-chat.outbox.<space.id>.<me.id>`, an array): `{ key, text?, replyTo?, inEar?, files: [{ full: Blob,
  thumb: Blob, w, h }], tries, failed? }`. Outbox rows render at the very end of the thread, in outbox order,
  as pending photo bubbles with `SyncWave`.
- The uploader runs one item at a time, in order, whenever `useConnection().online` is true: for each file
  `blobs.upload(full, { maxEdge: PHOTO_EDGE })` then `blobs.upload(thumb, { maxEdge: THUMB_EDGE })`. When every
  file is up: `id = newId()`, `at = now()`, `db.set` the message with
  `photos: [{ id, thumb, w, h }]`, remove the item, revoke its object URLs, run send steps 6 and 7.
- Failure: `OfflineError` or a network error pauses the uploader until the connection returns (no try
  counted). Any other error counts a try; after 3 the row shows "Didn't go" with "Try again" and "Remove".
- Capacity: if adding an item would exceed `OUTBOX_MAX_PHOTOS` photos waiting, refuse that send, keep the
  photos staged, toast "That's as many photos as I can hold until you're back online."
- The outbox survives reloads; on app start the uploader resumes.
- Grid layout (`photoLayout(n, dims)`, pure), grid width `min(260px, 72vw)`, 2 px gaps, `rounded-card`:
  1 photo → its own aspect ratio clamped between 3:4 and 16:9; 2 → two squares side by side; 3 → one tall
  left (full height) and two stacked squares right; 4 → 2 × 2 squares. Cropping is `object-fit: cover`.
- Images only. No video, GIF or voice (blobs are images).

### 4.9 Read cursors, "seen", unread

Two documents per member in `us-chat.cursors` (section 5.3):

- **Own cursor** (private, id `<me.id>.own`): `read` = the highest id of a **partner-authored** message that
  has been on my screen. Drives the divider and the opening position. Always maintained.
- **Shared cursor** (shared, id `<me.id>`): `shareSeen`, `preview`, and `seen` (the same id as `read`),
  written only while `shareSeen` is true.

Advancing: a partner message counts as on my screen when the thread screen is the active route,
`document.visibilityState === 'visible'`, and at least half of its row has been inside the scroller viewport
(IntersectionObserver, threshold 0.5). Keep the maximum such id; write it debounced by `CURSOR_DEBOUNCE_MS`,
and immediately on `visibilitychange → hidden` and on unmount. Cursors only move forward (string compare).
Advancing to the newest partner message also calls `notify.clear('us-chat:new:' + me.id)`.

Showing "seen": let L be my newest message that is not unsent, not pending and not an outbox row. Show "seen"
under L if and only if **my** `shareSeen` is true **and** the partner's shared cursor has
`shareSeen === true` and `seen >= L.id`. Otherwise show nothing at all. It never shows a time, and it only ever
appears under L.

Switching Seen off: merge `{ shareSeen: false, seen: null }` into my shared cursor. My client then also stops
rendering the partner's "seen" (reciprocity). Switching it back on writes the current `read` to `seen`.
Nobody is told that the other switched it.

Missing shared cursor document = `{ shareSeen: true, preview: true }` with no `seen`.

### 4.10 Typing and presence

- Channel `us-chat.live`, messages `{ t: 'typing' }` and `{ t: 'stop' }`. Nothing about typing is ever written
  to a document.
- Send `typing` when the text box changes to a non-empty value, at most once every `TYPING_SEND_MS`. Send
  `stop` when the box becomes empty, on send, on blur, and on unmount. Only while the partner is online and my
  typing setting is on.
- Receive: show the typing row (three rising bubbles beside the partner's small otter) and the header label
  until `TYPING_TTL_MS` after the last `typing`, or at once on `stop`, on any new partner message, or when
  presence goes offline. Hidden entirely when my typing setting is off. `typingReducer(state, event, t)` is
  pure.
- Presence uses `usePresence()` `online` and `state` only. `lastSeen` is never read.
- **In the thread.** `at` alone is not enough: a phone locked on the thread can look online there for a minute
  or two, and `/f/us-chat/search` is not the thread. While the thread screen is mounted **and**
  `document.visibilityState === 'visible'`, publish `setPresence({ usChat: true })`; on hidden and on unmount
  publish `setPresence({ usChat: null })`. `partnerInThread = presence.online && presence.state?.usChat === true`.
  The header label and the skip rule in 4.14 both use it.

### 4.11 Ear Mode

- Modes: `listen`, `think`, `distract`, `cheer`, `hug` (section 6.2).
- **Pin**: one document per member, `us-chat.pins / ear.<memberId>`, overwritten on every new session and
  never archived. Only its author writes it.
- **Start**: `startedAt = now()`, `expiresAt = startedAt + EAR_MS`; write the pin; send a `kind: 'ear'` marker
  message `{ ear: { mode, note? } }` and store its `{ m, id }` in the pin as `marker`; notify (4.14).
- **Active** means `endedAt` is unset and `now() < expiresAt` (re-evaluated every 30 s on screen). Both members
  can have an active pin at once; both banners show.
- **Change** (while active): merge the new `mode` / `note` into the pin and into the marker message's `ear`.
  `expiresAt` does not move. No new notification.
- **End by tap** (speaker only): "That helped" → pin `{ endedAt: now(), helped: true }` and marker
  `{ ear: { helped: true } }`; "Just closing" → pin `{ endedAt: now() }`. The listener cannot end it; they can
  only collapse their view.
- **Expiry**: at `expiresAt` the banners disappear on both phones with no message. If the pin has no
  `endedAt` and `now() < expiresAt + EAR_PROMPT_MS`, the speaker sees one card above the composer on their
  next visit: "Did the ear help?" with "That helped" (same writes as above) and a close button (writes
  `endedAt` only). After that window the pin is simply stale.
- **Marker row** in the thread: centred chip "{Name} asked for an ear: {mode label}" plus " · that helped" when
  `ear.helped`. It is how a listener who surfaces after the two hours still learns what was wanted.
- **`inEar`**: every message either member sends while any pin is active carries `inEar: true`. Effects:
  its notification never includes a text preview; starring it does not offer a keepsake. Nothing else changes.
- Ear Mode is reward-silent and feed-silent, and is hidden when unpaired.

### 4.12 Stars, For later, keepsakes

- A mark is my private document (5.4), id `<me.id>.<tag>.<messageId>`, holding a render snapshot.
  Star and For later are independent; a message can have both. Toggling off deletes the document.
  A small star glyph shows on my own view of a starred bubble; the partner sees nothing.
- Keep sheet → `keep({ day: day.key(msg.at), kind, title, body, photos, by: author, source })` with
  `source = { module: 'us-chat', kind: 'message', id: m + '.' + id, title: snippet, emoji: '💬' }`,
  `title` default = the first 60 characters of the text, or "A photo from chat" / "A sticker from chat",
  `body` = the text up to 500 characters, `photos` = the full blob ids, `kind` default `memory`
  (chips map to `memory`, `laugh`, `win`, `first`). `keep()` is idempotent per source; toast "Kept in
  Driftwood". The kit decides rendering; chat writes nothing else.
- Deep link for that ref: whatever `refLink(source)` returns, which is `/f/us-chat/message/<m>.<id>` (3).

### 4.13 Search

- `normalize(s)`: lower-case, NFD, strip combining marks. Query → whitespace-separated terms; a message matches
  when **every** term is a substring of its haystack: `text`, plus the sticker label, quick-tap label, or shared
  object title. Unsent messages and Ear markers never match.
- Scope: all loaded months, newest first, capped at 200 results rendered.
- "Look further back" loads up to 3 older months per press (stopping early once 20 more results are found) and
  re-runs the query. Excerpt: the first match with 30 characters either side, ellipsised.

### 4.14 Notifications (sender-side, batched)

Run after each send (and after unsend), on the sender's phone:

1. No partner → stop.
2. `partnerInThread` (4.10) → stop (they are looking at it).
3. `n` = the number of my non-unsent messages with id greater than `max(partnerShared.seen, id of the partner's
   newest message)` (missing values count as the empty string). If `n === 0` →
   `notify.clear('us-chat:new:' + partner.id)` and stop.
4. `notify.partner({ feature: 'us-chat', kind: 'gift', key: 'us-chat:new:' + partner.id,
   title: n === 1 ? '{me.name} left you a message' : '{me.name} left you {n} messages',
   body, link: link('us-chat', '/') })`.
   Re-using the key replaces the existing inbox item, so a burst is always **one** item, never a growing count
   of items. (`n` above 20 reads "a whole stack of messages".)
5. `body` = `previewOf(latest)` when the partner's shared cursor has `preview !== false` and the latest
   message is not `inEar`; otherwise omitted.

`previewOf(msg)` (pure, capped at `PREVIEW_MAX`): text → the text on one line; photo → "Photo" / "3 photos",
plus " · " and the caption if any; sticker → "Sticker: {label}"; tap → its label; share → "Shared: {title}";
ear → "Asked for an ear".

Ear start: `notify.partner({ feature: 'us-chat', kind: 'gift', key: 'us-chat:ear:' + me.id,
title: '{me.name} would like your ear', body: modeLabel, link: link('us-chat', '/') })`. The listener's client
clears it when the banner or its marker has been on screen. Quiet hours and delivery are the platform's.

Never sent: reaction notifications, "seen" notifications, reminders to reply, anything about absence.

### 4.15 Bond drip: first exchange of a day

- `chatDay(at)` = the UTC date `YYYY-MM-DD` of `at` (invisible to users; chosen so both phones agree).
- `completesExchange(mine, partnerMessages, lastExchangeDay)` is true when a non-unsent partner message exists
  with the same `chatDay` as the message I just sent and `totals.lastExchangeDay !== chatDay`.
- When true: `db.merge('us-chat.meta', 'totals', { lastExchangeDay: chatDay })`, then
  `moment('chat.exchange', { key: chatDay })`. The kit's row pays the caller **2 Bond XP, no Shells, no Pearls,
  no feed line**, once per member per key. Do **not** pass `quiet`: in the kit `quiet` means "counters only", so
  nothing would be paid. Only the phone that completed the exchange calls it, so a chat day pays 2 XP in all
  (4 in the rare case where both phones complete it offline). No on-screen celebration.
- Not evaluated when unpaired. `ear` markers do not count as either half.

## 5. Data model

```ts
type MemberId = string;                       // Member.id
type BlobId = string;
type MonthKey = string;                       // 'YYYY-MM', UTC month of ChatMessage.at
type MsgKind = 'text' | 'photo' | 'sticker' | 'tap' | 'share' | 'ear';
type QuickTapId = 'wave' | 'hug' | 'kiss' | 'on-my-way' | 'home-safe' | 'thinking-of-you';
type EarMode = 'listen' | 'think' | 'distract' | 'cheer' | 'hug';
```

### 5.1 `us-chat.messages.<YYYY-MM>` — shared, one doc per message, id = `newId()`

```ts
interface PhotoRef { id: BlobId; thumb: BlobId; w: number; h: number }
interface ReplyRef {
  m: MonthKey; id: string; by: MemberId; kind: MsgKind;
  snippet: string | null;                     // ≤ 80 chars; null after the original is unsent
  thumb?: BlobId | null;
}
interface ChatMessage {
  v: 1;
  at: number;                                 // now() when written (photos: when uploads finished)
  kind: MsgKind;
  text?: string;                              // ≤ 4000; caption for photo / share
  photos?: PhotoRef[];                        // 1..4, kind 'photo'
  sticker?: string;                           // STICKERS id, kind 'sticker'
  tap?: QuickTapId;                           // kind 'tap'
  share?: UsRef;                              // kind 'share'
  ear?: { mode: EarMode; note?: string; helped?: boolean };   // kind 'ear'
  replyTo?: ReplyRef;
  rx?: Record<MemberId, string>;              // one emoji per member; each member merges only their key
  inEar?: true;                               // sent while an Ear pin was active
  editedAt?: number;
  unsentAt?: number;                          // soft delete; all content fields are nulled
}
```

Author is `doc.createdBy`. Unknown `kind` values (from a newer build) render as a neutral line "A message from
a newer version of Otter Half". Unknown sticker ids render the sticker label slot as a plain "sticker" pebble.

### 5.2 `us-chat.pins` — shared, id `ear.<memberId>`, written only by that member, overwritten per session

```ts
interface EarPin {
  kind: 'ear'; mode: EarMode; note?: string;  // note ≤ 80 chars
  startedAt: number; expiresAt: number;       // startedAt + 2 h
  endedAt?: number; helped?: boolean;
  marker: { m: MonthKey; id: string };        // the 'ear' message in the thread
}
```

### 5.3 `us-chat.cursors`

```ts
// id = <memberId>          shared, written only by that member
interface SharedCursor { shareSeen: boolean; seen?: string | null; preview: boolean }
// id = <memberId>.own      PRIVATE ({ private: true } on create), synced across my devices
interface OwnCursor { read?: string }         // highest partner-authored message id seen on my screen
```

The platform's `updatedAt` on these documents is never displayed or used.

### 5.4 `us-chat.marks` — PRIVATE, id `<memberId>.<tag>.<messageId>`

```ts
interface Mark {
  tag: 'star' | 'later';
  m: MonthKey; id: string; by: MemberId; at: number; kind: MsgKind;
  snippet: string;                            // previewOf(), ≤ 80 chars
  thumb?: BlobId; markedAt: number;
}
```

### 5.5 `us-chat.drafts` — PRIVATE, id `<memberId>`

```ts
interface Draft { text: string; replyTo?: ReplyRef; share?: UsRef; editing?: { m: MonthKey; id: string }; updatedAt: number }
```

Deleted (not emptied) when the composer is cleared by a send.

### 5.6 `us-chat.meta` — shared, id `totals`

```ts
interface Totals { messages: number; photos: number; firstAt?: number; lastExchangeDay?: string }
```

`messages` and `photos` change only through `db.inc`. This document is declared a **read-only shared
contract** for `us-almanac` ("Our numbers"); only `us-chat` writes it. The Almanac shows the larger of this and
the kit's own `messagesSent` counter, so chat does **not** also call `moment('chat.message')`.

### 5.7 Write rules

| Write | Operation | Who | Notes |
|---|---|---|---|
| New message | `db.set` | author | optimistic, offline-safe |
| Edit, unsend | `db.merge` | author | field patch |
| Reaction | `db.merge` of `rx.<me>` | either | never touches the other member's key |
| Ear helped flag on the marker | `db.merge` of `ear` | speaker (the marker's author) | |
| Quote scrub on unsend | `db.batch` of merges without `ifRev` | the unsender | touches only `replyTo.snippet` / `thumb` on replies |
| Cursors, pins, marks, draft | `db.set` / `db.merge` / `db.del` | their owner | |
| Totals | `db.inc`, `db.merge` | either | |

**Compare-and-set: none.** **Private documents:** own cursor, marks, draft. **Sealed documents:** none.

### 5.8 Ephemeral and device-local

- Channel `us-chat.live`: `{ t: 'typing' } | { t: 'stop' }`. Presence: `usePresence()` (`online`,
  `state.usChat`), published as in 4.10.
- `idb-keyval`: the photo outbox (`us-chat.outbox.<space.id>.<me.id>`), last 5 searches, collapsed-banner
  flags, the once-per-day "quiet wave" toast flag.
- `useMySetting`: `us-chat.typing`, `us-chat.tray`, `us-chat.sounds`, `us-chat.recentStickers`,
  `us-chat.recentReactions`.

## 6. Content needed

All copy is freshly written, gender-neutral, PG-13, and never deficit-framed. Content lives in
`content/*.ts` as typed constants.

### 6.1 Quick taps (fixed set of 6; this is the complete list)

```ts
interface QuickTap { id: QuickTapId; label: string; chip: string; a11y: string; anim: string }
```

| id | Chip (emoji + label) | Sticker label | Animation, 1.4 to 1.8 s one-shot |
|---|---|---|---|
| `wave` | 👋 Wave | "a wave" | Sender's otter floats on its back; one paw swings ±20° three times; two small water arcs flick off the paw. |
| `hug` | 🫂 Hug | "a hug" | Both otters drift in from the sides, meet with a squash-and-settle, three small hearts rise. |
| `kiss` | 😘 Kiss | "a kiss" | Sender's otter leans, a coral heart floats across the sticker and pops into four petals. |
| `on-my-way` | 🛶 On my way | "On my way" | Sender's otter paddles a tiny driftwood raft left to right over a bobbing wave line with speed ripples. |
| `home-safe` | 🏮 Home safe | "Home safe" | Sender's otter wraps a kelp ribbon around its middle (otters anchor in kelp), a lantern beside it glows on. |
| `thinking-of-you` | 💭 Thinking of you | "Thinking of you" | Sender's otter looks up; a thought bubble puffs out holding the partner's otter face, then pulses once. |

Built from `OtterAvatar` (with the closest available `mood`) plus chat-owned SVG overlays animated with
`motion`. Reduced motion: the final pose, no movement.

### 6.2 Ear modes (fixed set of 5; complete list) and listener starters

```ts
interface EarModeDef { id: EarMode; label: string; emoji: string; ask: string; job: string; starters: string[] }
```

| id | Label | Speaker's card (`ask`) | Listener's job line (`job`) |
|---|---|---|---|
| `listen` | just listen | "I need to get it out. No fixing." | "Your job: listen. No fixing, no silver linings." |
| `think` | help me think | "Think it through with me." | "Your job: think alongside. Questions before answers." |
| `distract` | distract me | "Take my mind somewhere else." | "Your job: change the channel. Silly is welcome." |
| `cheer` | cheer me on | "I need someone loudly on my side." | "Your job: be their loudest fan." |
| `hug` | a hug, no words | "Nothing to say. Just be near." | "Your job: one hug. No words needed." |

Starters: 4 per mode except `hug` (16 lines total; the banner shows 3, rotated by `dailySeed`). Short, first
person, never advice in `listen`, never minimising. Examples (the builder writes the rest):

- listen: "I'm here. Take your time." · "That sounds really heavy." · "Keep going, I'm listening."
- think: "What part is the knottiest?" · "What would 'sorted' look like?"
- distract: "Right. Important question: which sea creature would win a bake-off?" · "Tell me the best thing
  you ate this week."
- cheer: "You have got this, and I have got you." · "Reminder: you've done harder things than this."

### 6.3 Microcopy catalogue (`content/copy.ts`; about 45 strings, examples below)

| Key | String |
|---|---|
| `divider.left` | "Left for you" |
| `seen` | "seen" |
| `offline.banner` | "You're offline. Keep writing, it all goes when you surface." |
| `unsent.mine` / `unsent.theirs` | "You unsent a message" / "{name} unsent a message" |
| `quote.unsent` | "Unsent message" |
| `pill.new` / `pill.surfaced` | "↓ {n} new" / "↑ An earlier message just surfaced" |
| `thread.begin` | "This is where your thread begins · {day}" |
| `unpaired.note` | "They'll find these when they climb aboard." |
| `edit.closed` | "Edits close after 15 minutes. It's here as a new message if you want it." |
| `photo.failed` | "Didn't go" |
| `ear.prompt` | "Did the ear help?" |
| `ear.helped` | "That helped." |
| `keep.toast` | "Kept in Driftwood" |

### 6.4 Reaction palette

Default six, in order: ❤️ 😂 🥹 👍 🫶 🔥. The full `EmojiPicker` is one tap away.

### 6.5 Empty-thread invitations

12 rotating one-liners (picked by `dailySeed('us-chat.empty')`), each under 60 characters, inviting and never
instructive. Examples:

- "Quiet waters. Say hi?"
- "First message is the hardest. A wave counts."
- "Nothing here yet. Tell them about your lunch."
- "This thread is all yours. Start it badly, it's fine."
- "Two otters, one thread, zero messages. Fix that?"
- "Send a photo of whatever is in front of you."

### 6.6 Stickers

Chat ships no sticker art of its own beyond the six quick taps; the sheet shows `STICKERS` from
`us-common-kit` (12 in v1). Render whatever the array holds in a 4-column grid; never assume a count. With 12
the Recent row is hidden.

## 7. Rewards, notifications, activity feed, stats

- **Rewards**: nothing per message, per photo, per reaction, or for Ear Mode. The single reward is
  `moment('chat.exchange')` (4.15): 2 Bond XP for the first exchange of a chat day, idempotent, silent.
  Chat never calls `rewards.grant` directly.
- **Notifications**: section 4.14. Gift class, one replaced item per burst, optional short preview, plus the
  Ear request. Waves are delivered by the common kit under its cap.
- **Activity feed**: nothing. Chat content never appears in the feed. (A kept message appears in Driftwood
  through `keep()`, which is the kit's business.)
- **Stats**: Raft totals only, in `us-chat.meta/totals` (`messages`, `photos`, `firstAt`). Never per person,
  never shown inside Chat, never decremented. `stats.record` and the streak helpers are not used.

## 8. Juice and delight

- **Send**: the bubble grows from the send button with a small squash (scale 0.9 → 1.03 → 1, 180 ms);
  `sfx.play('pop', { volume: 0.4 })`; `haptics.tap()`.
- **Receive while in the thread**: the bubble slides up 8 px and fades in (160 ms);
  `sfx.play('notify', { volume: 0.3 })`; `haptics.light()`. No sound when I am scrolled away from the bottom
  (the pill appears instead). Chat sounds obey the chat switch and the app-wide preference.
- **Typing**: three "breath bubbles" rise and pop in a loop beside the partner's small otter.
- **Reactions**: the chosen emoji springs from the menu to the bubble corner (220 ms); a partner's live
  reaction pops with a tiny wobble and `sfx.play('tap')`. Double-tap heart: a 600 ms heart burst at the touch
  point (6 particles), `haptics.light()`.
- **Emoji-only**: big emoji land with one bounce.
- **Swipe-to-reply**: rubber-band drag, reply glyph scales in, `haptics.light()` at the threshold.
- **Quick taps**: the six animations in 6.1; `home-safe` adds a soft `sfx.tone` two-note chime;
  `hug` uses `haptics.medium()` at the squash.
- **Seen**: fades in over 400 ms. No sound.
- **Ear Mode**: the banner unrolls like a kelp ribbon (240 ms). "That helped" gives the listener a warm glow on
  the banner and `haptics.success()`; deliberately no confetti, no reward, no sound.
- **Pending**: the `SyncWave` icon ripples while a message waits to sync.
- **Otter cameos**: both otters floating paw in paw on the empty state and at the beginning of the thread;
  the partner's otter beside their clusters; the otters in every quick tap wear the couple's own looks.
- Everything animated honours `useReducedMotion()`: fades only, final poses, no particles.

## 9. Accessibility and settings

- The list is `role="log"`; each message is an `article` with an `aria-label` such as "Sam, 14:05: see you at
  six", "Sam, 14:06: 2 photos, caption: the view", "You: a hug sticker". System rows are plain text.
- Every gesture has a button path: swipe-to-reply ↔ Reply in the menu; long-press ↔ the "⋯" button that appears
  on tap or focus; double-tap heart ↔ the reaction row; pinch zoom ↔ "+" / "−" buttons; swipe-down to close ↔
  the close button.
- Bubbles are focusable in order; Enter opens the menu; Escape closes sheets and the viewer.
- Touch targets are at least 44 px (quick-tap chips, reaction chips have a 44 px hit area around a smaller
  visual). Colour is never the only signal: author is also conveyed by alignment and name; "seen" and "edited"
  are words; the offline state is a sentence.
- Text scales to 200 %: bubbles wrap, the composer grows, nothing scrolls sideways at 360 px.
- New partner messages are announced politely by the live region; typing is not announced (too noisy).
- Photos: `alt` is the caption, or "Photo from {name}, {day}".
- Semantic tokens only, both themes; the only raw colours are the members' own `color` values on ticks and dots.
- Settings: section 3.10. App-wide sound, haptics, reduced motion and quiet hours are the platform's.

## 10. Acceptance checklist

1. Two-phone scenario (`e2e.play.mjs`): A sends "Morning!"; it appears on B within a second. B opens the
   menu on it and replies "Morning you"; A sees the reply with a quote of "Morning!"; tapping the quote scrolls
   to and flashes the original.
2. While B types, A sees the typing row and the "writing…" header label; they vanish within 5 s of B stopping
   and immediately when B's message arrives. Nothing about typing is stored in any collection.
3. With both Seen switches on, "seen" appears under A's newest message after it has been on B's screen, with no
   time. When A switches Seen off, B's phone shows no "seen" from A and A's phone shows none from B.
4. A and B react to the same message at the same moment with different emoji; both chips appear on both
   phones. Tapping my chip again removes only mine.
5. A goes offline, sends two texts: both show at once with the `SyncWave` icon and the offline line; input is
   never disabled. Back online, both reach B in order, B's inbox holds exactly one item
   "{A} left you 2 messages", and B's thread opens at the "Left for you" divider.
6. A sends a message with 4 photos and a caption: the grid is 2 × 2, thumbnails load first, the viewer swipes
   between the four, pinch and double-tap zoom work, and "+" / "−" buttons do the same. A fifth chosen photo is
   left out with the toast.
7. Photos picked offline wait in the outbox as pending rows, survive a reload, and send on reconnect.
8. A message of "🦦" renders at 48 px with no bubble; "🦦🦦🦦" at 40 px; "ok 🦦" in a normal bubble.
9. Edit works within 15 minutes and shows "edited" on both phones; after 15 minutes Edit is absent. Unsend
   replaces the bubble with the unsent line on both phones, removes its reactions, and turns quotes of it into
   "Unsent message".
10. Each quick tap sends with one tap, renders as an animated otter sticker wearing the sender's look, and
    obeys the 3 s cooldown. A second wave within the hour posts as an ordinary message without a toast. With
    all three daily waves used (in Chat or elsewhere), the next one still posts and shows the "quiet wave"
    toast once. `useWavesLeftToday()` drives the dots.
11. A pins Ear Mode "just listen": B sees the banner with the job line and starters and gets one inbox item;
    a marker chip is in the thread; messages sent meanwhile carry `inEar` and their notification has no text
    preview. A taps "All good" → "That helped": the banner leaves both phones and the marker reads "that
    helped". An untouched pin disappears after two hours and A is asked once whether it helped.
12. A `compose` handoff with text and a `UsRef` opens Chat with the text in the box and the object attached;
    sending produces a card the partner can tap to open the object.
13. Starring a message puts it in Starred (visible only to me) and offers "Keep in Driftwood"; keeping calls
    `keep()` with the message ref. For later items can be marked Done. Neither list is visible to the partner.
14. Search finds text across loaded months, case- and accent-insensitive, with all terms required;
    "Look further back" loads older months; tapping a result jumps to the message.
15. Scrolling to the top loads the previous month without the viewport jumping; the beginning-of-thread card
    appears at the Raft's first month. A thread of 3,000 messages scrolls at 60 fps (never more than 400 rows
    mounted).
16. The header shows the partner's `SkyBadge`, and in apart mode their local time; it never shows a last-seen
    time anywhere in the feature. `usePresence().lastSeen` is not referenced in the code.
17. Sending 30 messages grants nothing; the first message that completes a same-day exchange calls
    `moment('chat.exchange')` exactly once for that chat day; nothing is posted to the activity feed.
18. Unpaired: the thread accepts and keeps messages, shows the `PartnerGate` card, hides Ear Mode, typing and
    seen, and sends no notifications.
19. Draft text typed on one of my devices is in the composer on reload and on my other device.
20. `node scripts/check.mjs us-chat` is clean; both themes; no horizontal scroll at 360 px; no console errors;
    no writes outside `us-chat.*` except through `us-common-kit` and `@/core/services` calls.

## 11. Build notes

**Size**: L, upper end (about 3,000 lines excluding tests). Not XL because stickers, refs, sky, waves and
keepsakes come from `us-common-kit`.

**Suggested files** (`src/features/us-chat/`)

```
feature.ts  App.tsx (routes)  Widget.tsx  README.md  e2e.play.mjs
model.ts                      types and constants (sections 4, 5)
logic/months.ts               monthKey, prevMonth, monthsBetween, chatDay
logic/rows.ts                 buildRows: separators, clusters, divider, system rows
logic/emoji.ts                emojiOnly            logic/linkify.ts   linkify
logic/preview.ts              previewOf, snippet   logic/search.ts    normalize, matches, excerpt
logic/cursor.ts               maxSeen, showSeen, firstUnread, notifyCount, detectLate
logic/edit.ts                 canEdit, menuActions, unsendPatch
logic/reactions.ts            summarize, toggle    logic/photoLayout.ts
logic/typing.ts               typingReducer        logic/ear.ts       isActive, needsPrompt
logic/exchange.ts             completesExchange    logic/window.ts    grow, trim, around
data/useThread.ts             month loading, subscription, merged sorted list (useSyncExternalStore)
data/send.ts                  send, edit, unsend, react, quick taps
data/outbox.ts                idb queue + uploader      data/shrink.ts   canvas resize
data/cursors.ts  data/marks.ts  data/draft.ts  data/notify.ts  data/ear.ts
screens/Thread.tsx  Search.tsx  Saved.tsx  Photos.tsx  Settings.tsx  PhotoViewer.tsx
ui/Header.tsx  MessageList.tsx  MessageRow.tsx  Bubble.tsx  Quote.tsx  ReactionChips.tsx
ui/Composer.tsx  QuickTapTray.tsx  MessageMenu.tsx  StickerSheet.tsx  PhotoGrid.tsx
ui/EarSheet.tsx  EarBanner.tsx  TypingRow.tsx  KeepSheet.tsx
art/QuickTapSticker.tsx       six animated compositions
content/copy.ts  content/quickTaps.ts  content/ear.ts  content/empty.ts
```

**Pure units that need unit tests**: `monthKey` and month arithmetic (year boundaries, UTC); `chatDay`;
`buildRows` (separators across local midnight, cluster gaps, system rows breaking clusters, divider placement
and the no-cursor rule); `emojiOnly` (ZWJ families, skin tones, flags, keycaps, mixed text); `linkify`;
`previewOf` for every kind; `canEdit` at the 15-minute boundary; `unsendPatch`; reaction `summarize` /
`toggle`; `showSeen` truth table (my switch × their switch × cursor position × pending); `firstUnread`;
`notifyCount`; `detectLate`; `typingReducer` timings; Ear `isActive` / `needsPrompt` boundaries;
`completesExchange`; `photoLayout` for 1 to 4; search `normalize` / `matches` / `excerpt`; window `grow` /
`trim` / `around`.

**`e2e.play.mjs`** covers checklist items 1 to 5, 9, 11 and a quick tap, using
`a.context().setOffline(true)` for the offline step, with `shot()` after the reply, the offline state, the
photo grid and the Ear banner.

**Assumptions, and asks of other owners** (work around locally; do not edit their files)

1. Confirmed: the kit's moments table has `chat.exchange` (2 Bond XP, keyed, no feed).
2. Confirmed: `openRef` goes to `/f/<module>/<kind>/<id>`; the ref routes in section 3 receive it.
3. Confirmed: `notify.partner` with an existing `key` replaces that inbox item and makes it unread again.
4. Confirmed: `usePresence().at` is the app path. It cannot tell a locked phone from an open one, hence 4.10.
5. Private documents share the collection's id space, so every private id is prefixed with the member id. If a
   member id plus a message id could exceed the 80-character id limit, shorten with a stable hash of the pair.
6. `us-almanac` may read `us-chat.meta/totals`. No other module reads chat collections.

**Risks**

- Scroll anchoring with variable-height rows while prepending and while images load: reserve image boxes from
  stored `w` / `h` so rows never change height after mount.
- iOS keyboard and safe-area handling in the sticky composer: rely on `useKeyboardInset`, test at 360 px.
- Gesture conflicts (swipe-to-reply versus vertical scroll versus long-press versus double-tap): one pointer
  state machine per row, with the thresholds in section 4, rather than separate handlers.
- Thread size: a busy couple can write thousands of messages a month. Month shards, the render window and
  memoised rows keyed by doc identity keep it smooth; never sort or rebuild rows inside render without
  `useMemo`.
- Orphan blobs when an upload finishes but the app dies before the message is written: accepted in v1.

**v1** (everything in sections 3 and 4). Cut order if time runs short: home widget → viewer double-tap and
pan polish (keep pinch and buttons) → recent-reactions and recent-stickers rows → search "look further back"
(keep loaded-month search) → simplify quick-tap animations to a single bob. List every cut in `README.md`.

**Later**

- Scheduled sends ("deliver at their morning"), using both time zones from the Together profile.
- Search filters (photos, links, from me / from them, date range) and a link shelf.
- Pinned messages shelf; chat wallpapers from Cove decor.
- Voice notes, if the platform adds audio blobs.
- "Send to…" in the message menu: handoffs to Lists and Calendar from a message.
- "Bring up later" bridge from For later into the Seal Kit's talk-later list (needs a `us-seal-kit`
  dependency or a common-kit handoff).
- Hide-for-me, and removing an unsent line.
- A quiet digest of reactions received on older messages.
- Paste-an-image, drag to reorder staged photos, more than four photos as an album.
- "Talk it out to your otter" solo fallback for Ear Mode (belongs with the Cove's journal).

### Changes (critic pass, for anyone already building)

- `chat.exchange` is called with `{ key: chatDay }` and without `quiet` (4.15).
- New ref routes `/message/:ref`, `/thread/:id`, `/day/:day` (3).
- "Here with you" and the skip-notification rule use the published `usChat` presence key, not `at` (4.10, 4.14).
- Wave results `too-soon` and `no-partner` are handled; the thread marks its inbox items read (4.7).
- `confirmDialog` takes `confirmLabel` and `danger` (3.3). The kit ships 12 stickers (6.6).
