# `us-tab` — The Tab

Feature · size M · priority 3 · depends on `us-common-kit`, `us-plan-kit`
Route `/f/us-tab` · collections `us-tab.entries`, `us-tab.slips`, `us-tab.settings`, (M2) `us-tab.bills`

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. `docs/specs/us/_overview.md`, `us-common-kit.md` and
`us-plan-kit.md` define the kits this module calls. Where a kit's `index.ts` differs from a signature quoted
here, the kit wins; section 11.4 lists every behaviour relied on and the fallback for each.

The work ships in two milestones. **Milestone 1** is the must-have: opt-in, entry, split chips, headline, settle
up, ledger, treats and IOU slips. **Milestone 2** is the split dial, call it even and recurring bills. Everything
marked (M2) can be left out without touching Milestone 1, but Milestone 1 already reads every entry kind and
every field in section 5, so an older phone never miscounts a newer one's data.

---

## 1. Summary and fantasy

Two otters sit at either end of a driftwood plank. When one of them has covered a bit more lately, the plank
leans a little their way and one line says so: "Sam is up by $12.40". When it evens out, the plank settles and
they hold paws. That is the whole Tab: a quiet place to put "I got the groceries" so that neither person has to
carry it in their head, and so that an odd cent never becomes a discussion.

Beside the money lives something sillier and warmer: **slips**. "I owe you one breakfast in bed." You write it,
it folds itself into a paper boat and sails to your partner, who unfolds it and cashes it in whenever they like.

- **First thirty seconds:** a pooled-finances couple taps "Just the slips", picks a template, and watches a boat
  sail off. A splitting couple types an amount, taps Save, and the plank moves on both phones.
- **After a month:** titles they repeat are one tap, categories remember how they split, treats have become a
  small warm list of "you got me this", and cashed-in slips are sitting in Driftwood as memories.

The Tab is optional and light by design. It never says who is generous, never reminds anyone to pay, and no other
module knows its number.

---

## 2. Modes and two-player model

**Model: shared state, asynchronous.** One shared ledger, one tin of slips. Milestone 1 uses plain optimistic
writes only: no compare-and-set, no private or sealed documents, no channels. (M2) adds compare-and-set in
exactly two places: accepting "call it even" and logging a bill.

| Situation | Acting partner (Alex) | Other partner (Sam) | Mechanism |
|---|---|---|---|
| Alex switches the Tab on | Home appears at once | Same on Sam's phone; one inbox line "Alex set up a Tab for you two" | merge on `settings/main` |
| Alex logs an expense | Plank and headline move at once | They move within about a second if online; one digest line per burst | one document per entry |
| Both log expenses offline | Each sees their own at once | After sync, both see all entries and the same headline | the balance is derived, never stored |
| Both log the *same* dinner | Two lines | Both phones offer "Looks like you both logged this" | `twinPairs` (4.7) |
| Alex edits Sam's line | New amount, change listed in the line's history | Sam sees the new amount and the same history | merge of the whole `m` object + `log` entry |
| Both edit one line offline | Later-synced money wins whole | Both see "Two edits crossed here" until someone checks it | `crossed` (4.6) |
| Alex removes a line while Sam edits it | Line is removed | Removed on both; Sam's edit is kept inside it in Recently removed | soft delete wins |
| Alex records a settle-up | Plank levels | Same | a `payment` entry; nothing to approve |
| Alex marks a treat | Bow on the line, balance unchanged | Gift notice "Alex treated you to Ramen"; never sees what it cost | `mode: 'treat'` |
| Alex writes a slip | Boat sails off; slip listed under "From you" | Gift notice; a boat bobs on Home; tap to unfold | one document per slip |
| Sam cashes it in | "Asked" stamp | Alex gets one inbox line | `asked` field |
| It happened | Each adds a paw print | Second paw closes the slip on both phones | one key per member under `paws` |

**Partner away or offline (the normal case).** Nothing in Milestone 1 waits for the partner. Entries, edits,
settle-ups and slips all work with no signal and sync later; pending rows show `SyncWave`. A slip with only one
paw print can be filed by its owner after 7 days, so even that cannot hang.

**Consent.** Either partner may switch the Tab on, put it away, or change "our usual". Every such change is
visible to the other with a name and a day. Nobody can write a slip on the other person's behalf: a slip is
always a promise its *writer* makes.

**Not paired yet.** The manifest sets `needsPartner: true`, so the host shows its invite prompt. `App.tsx` also
wraps its content in `PartnerGate` for a `null` partner. All code below may then assume a partner exists.

**Presence.** The module broadcasts nothing (no typing, no "Sam is adding an expense"). It reads
`usePresence().at` only to skip a digest the partner does not need.

---

## 3. Screens and flows

Every screen renders its own `Screen` from `@/core/ui`. The root calls `useUs()` once and loads the collections.

| Path | Screen |
|---|---|
| `/` | Home, or Welcome while the Tab is off |
| `/new` · `/new/treat` | Add; the second preselects "My treat" |
| `/settle` | Settle up |
| `/ledger` | Ledger |
| `/entry/:id` · `/entry/:id/edit` | One line · the Add form in edit mode |
| `/slips` · `/slips/new` · `/slip/:id` | Slip tin · write a slip · one slip |
| `/removed` | Recently removed |
| `/settings` | Settings |
| (M2) `/bills` · `/bills/new` · `/bill/:id` · `/bill/:id/log/:due` | Bills |
| anything else, or an unknown id | replace with `/` (unknown entry → `/ledger`, unknown slip → `/slips`) |

While the Tab is off, every path renders Welcome. While `money` is off, the money paths replace to `/`.

Refs. The kit puts ref titles into inbox lines, so ordinary lines carry a neutral title:

```ts
const entryRef = (e: Entry): UsRef => ({ module: 'us-tab', kind: 'entry', id: e.id,
  title: e.m.mode === 'treat' && e.title ? e.title : 'a line on the Tab', emoji: e.m.mode === 'treat' ? '🎀' : '🪵' });
const slipRef = (id: string): UsRef => ({ module: 'us-tab', kind: 'slip', id, title: 'a slip', emoji: '⛵' });
```

### 3.1 Welcome `/` (Tab off)

- Art: the plank with both otters, level. Title "The Tab". Body: "A quiet place for who got what, and for
  promises like breakfast in bed. Entirely optional."
- `Button primary block` "Switch on the Tab" → `{ on: true, money: true }`.
- `Button secondary block` "Just the slips" → `{ on: true, money: false }`.
- Small line: "Either of you can put it away again. Nothing else in the app shows the number."
- If entries or slips already exist, an extra line: "Everything from last time is still here."
- Loading: until the first cache read of `us-tab.settings` finishes, show a `Skeleton`, never Welcome (it would
  flash for couples who use the Tab).

### 3.2 Home `/`

Purpose: one glance, three buttons. **The headline is the only number on this screen.**

Top to bottom:

1. `Screen title="The Tab"`, action `IconButton` "Tab settings".
2. **Boat card** (only when a slip for me is still folded, 4.9): a paper boat bobbing, "{name} sent you a slip",
   tap → `/slip/:id`. With several folded, show the oldest; the next appears after it is unfolded.
3. **Treat ribbon** (only for the newest unseen treat from my partner): "🎀 {name} treated you to {title}" (no
   title: "{name} treated you"), `ThanksStamp about={entryRef} to={partner.id}`, and a close button.
4. **Plank hero** (when `money`): 160 px art (8) and the headline in `font-display`: "All square", "You're up by
   {amount}" or "{name} is up by {amount}". Tapping it opens a `Sheet` "What does up mean?": "Up means that
   person has covered a bit more so far. It's a tide mark, not a bill." and a link "Open the ledger".
5. **Lately** (when `money` and entries exist): the 3 newest lines as `ListRow`s: category emoji, title,
   `WhoDot who={paidBy}`, `formatDay(day)`. **No amounts.** Below, ghost "Open the ledger".
6. **Slip tin card**: up to 2 unfolded slips for me by emoji and text, "Open the slip tin". Empty: "No slips yet.
   Promise something small."
7. `footer` (thumb zone): `Button primary` "Add" → `/new`; `Button secondary` "Settle up" → `/settle` (hidden
   when all square); `IconButton` "Write a slip" ⛵. With `money` off, one primary "Write a slip".

(M2) between 4 and 5: the "call it even" card (4.11) and bills that are ready to log (4.12).

States. Loading: plank outline and two `Skeleton` rows. No entries: plank level, headline "All square", "Nothing
on it yet. Add the next thing one of you pays for." Offline: everything enabled. Rejected write: the platform's
global toast; the plank returns to the true value.

### 3.3 Add `/new`

Purpose: amount, who paid, split, saved. With the defaults right, it is amount → Save.

1. **Amount**, large `font-display`, in an `<input inputmode="none">` labelled "Amount" so a hardware keyboard
   and paste work without opening the phone keyboard. Paste goes through `parseMoney`; unreadable text shakes.
2. **Who paid**: `SegmentedControl` "Me" · "{name}". Default Me.
3. **Split chips** (a wrapping radio group), worded for the viewer:

   | Chip | Meaning | Shown when |
   |---|---|---|
   | Even | half each | always |
   | Our usual | the couple's ratio | always; reads "Our usual 60/40" (mine first) |
   | All mine | it was my thing | always |
   | All {name}'s | it was their thing | always |
   | Exact | type the other part | always |
   | My treat 🎀 | a gift, no balance change | only when I paid |

   Exact reveals a second amount field "{name}'s part" (always the non-payer's part); the keypad then edits
   whichever field is focused. (M2) the split dial replaces that field.
4. **Live line**: "You {a} · {name} {b}", in whole minor units. For a treat: "On you. The Tab doesn't move."
   For All mine paid by me (or theirs paid by them): "Just for the record. The Tab doesn't move."
5. **What for** row: `TextField` "What for? (optional)", max 60, and up to 4 **again chips** (4.8). Tapping one
   fills title, category and split.
6. **More** (collapsed; a chip per value already set): category chips (6.1), day (native date input, max today),
   note (`TextArea`, max 200).
7. When a category is chosen and the split is Even or Our usual and differs from what is remembered: `Checkbox`
   "Remember for {category}", unticked.
8. `footer`: 3 × 4 keypad (`1–9`, decimal key, `0`, delete; keys at least 52 px tall) and `Button primary block`
   "Save". The keypad hides while a text field is focused. The decimal key shows the device locale's separator
   and is blank when `minorDigits(cur) === 0`.

Save is disabled until `validate` (4.3) passes; the reason appears as a hint only after a tap on the disabled
button ("Add an amount first" / "{name}'s part is more than the total"). On save: write, `sfx`, `nav.back()`; the
plank animates on Home. Leaving with an amount typed keeps a draft in `sessionStorage['us-tab.draft']` for one
hour. **Edit mode** is the same form, prefilled, titled "Change this line"; its footer adds a line showing the
effect: "The Tab goes from {headline} to {headline}".

### 3.4 Settle up `/settle`

- Header art: a small woven basket passed along the plank. Line: "This only notes it down. Move the money however
  you two like."
- **Direction** `SegmentedControl`: "I paid {name}" · "{name} paid me". Default: the person who is not up pays.
- **Amount**: prefilled with the full balance; chips "All of it" and "Half" (`floor`), or type any amount.
- Result line: "After this: All square" or "After this: {name} is up by {amount}". Paying more than the balance
  is allowed; the result line simply shows it.
- Day and note under More. `Button primary block` "Note it down".
- Opened while all square: `EmptyState` "All square" / "Nothing to settle." with a ghost "Note a payment anyway".

### 3.5 Ledger `/ledger`

- Title "Ledger"; the subtitle is the headline. `SegmentedControl`: All · Settle-ups · Treats.
- Month headings (`day`, newest first, no monthly totals). Rows, 40 at a time with "Show more":

  | Part | Content |
  |---|---|
  | lead | category emoji (🪵 none, 🤝 payment, 🎀 treat, 🕊️ even) |
  | title | title, else the category name, else "Something"; payment: "{payer} paid {other}"; even: "Called it even" |
  | subtitle | "{payer} paid · Even" (split wording from the viewer's side) · `formatDay(day)` |
  | trailing | the full amount in neutral ink; `ThreadButton compact`; `SyncWave` |

  Amounts are never red or green. For a treat the payer sees the amount; the person treated sees only the bow.
- Tags where they apply: "changed" (has a log), "two edits crossed" (4.6), "in {cur}, not counted" (4.4).
- **Twin hint** above the later of two suspected twins: "Looks like you both logged this." `Button` "Keep one" ·
  "Both are real".
- Menu: "Recently removed". Empty: "A clean ledger" / "The first line goes here." with "Add".

### 3.6 One line `/entry/:id`

- Amount (4.5 rule for treats), title, category, "{payer} paid", day, note, and the two parts: "You {a}",
  "{name} {b}". `ReactionRow` and `ThreadButton` on `entryRef`. For a treat to me: `ThanksStamp`.
- **History**: "Added by {name}, {day}" then one row per log item in plain words: "Sam changed the amount from
  $40.00 to $42.50". A crossed edit shows a `warn-soft` card: "You both changed this around the same time. The
  numbers above are what counts." with "Looks right" and "Change it".
- Actions: "Change" → edit; "Remove" → `confirmDialog` stating the effect ("The Tab goes from … to …. You can put
  it back for 30 days."). Even-out lines cannot be changed, only removed. A treat is changed or removed only by
  the partner who gave it.

### 3.7 Slip tin `/slips`

- Sections: **For you** (slips my partner wrote), **From you**, and **Cashed in** (collapsed, newest first).
- Slips are small paper cards: emoji, text, small print, writer's `OtterAvatar` as a stamp, and a state chip:
  none, "Asked{ · when}", "One paw on it". Still-folded slips appear as boats.
- Section headings carry no counts. Empty: icon ⛵, "The tin's empty", "Promise {name} something small.", action
  "Write a slip". Footer: `Button primary block` "Write a slip".

### 3.8 Write a slip `/slips/new`

- Live preview card. `TextArea` "I owe you…", 3–100 characters. Optional "Small print", max 60 (placeholder "no
  complaints"). Six papers (6.3) and an `EmojiPicker`.
- **Ideas**: tag chips (Food, Rest, Fun, Errands, Kindness) over template cards; tapping one fills text, small
  print and emoji, all still editable. "Another handful" reshuffles.
- `Button primary block` "Fold and send". The card folds into a boat and sails off the top; then `/slips`.
- At 20 open slips from me: "The tin's pretty full. Let a few get cashed in first." and no send button.

### 3.9 One slip `/slip/:id`

Opening a folded slip as its holder plays the unfold (8). Actions depend on viewpoint and state (4.9):

| State | Holder | Writer |
|---|---|---|
| open | "Cash it in" (sheet: optional "When suits?", max 60) · "It already happened" · "Let it go" | "It happened" · "Take it back" |
| asked | "It happened" · "Never mind, later" (withdraws) | "It happened" |
| one paw, mine | "Take my paw off"; after 7 days also "File it away" | same |
| one paw, theirs | "It happened" (adds the second paw) | same |
| done | keepsake note "Kept in Driftwood", `ThanksStamp to={writer}`, `ReactionRow` | `ReactionRow` |

`ThreadButton` is always present. While asked and `canHandoff('us-calendar', 'new-event')`: ghost "Pick a day" →
`handoff({ to: 'us-calendar', action: 'new-event', draft: { title: text, from: slipRef(id) } })`.

### 3.10 Recently removed and Settings

- `/removed`: `useRecentlyRemoved<EntryDoc>('us-tab.entries')`, each with "{name} removed this · {n} days left"
  and "Put it back". Other people's treats show no amount.
- `/settings`: **Our usual** `Slider` 1–99 "You {p} · {name} {100−p}" with "Set by {who}, {day}" and the line "Pick
  whatever feels right. No reasons needed."; **Remembered splits** (each removable); **Currency** (3.11);
  `Switch` "Track money" (`money`); (M2) call-it-even limit and bills; `Button danger` "Put the Tab away" →
  confirm "It disappears for both of you. Every line and slip is kept for if you come back."

### 3.11 Currency

The Tab uses one currency, `cur(settings, profile) = settings.cur ?? profile.currency`. Saving the first entry
also writes `settings.cur`. If the profile currency later differs, Settings shows "Your Raft is in {A}, the Tab is
in {B}": "Switch the Tab to {A}" is enabled only when all square, and sets `settings.cur`. Older lines keep
their own `cur`, are displayed in it, and are not counted.

---

## 4. Rules and mechanics

All time comes from `now()` and `day.today()`. Every function here is pure and takes time, ids and identity as
arguments. `me` and `partner` are member ids; "other" is the member who did **not** pay.

### 4.1 Money tuple

`Money` (5) is always written **whole**: every patch that touches money sends all five keys of `m`. The platform
merges nested objects key by key, so a partial patch from two phones could combine one person's amount with
the other's split. Sending all keys means the later write wins as a unit.

### 4.2 From chip to stored split

The chips are viewer-relative; storage is payer-relative. `toMoney(form, usual, me, partner)`:

| Chip | Paid by me | Paid by partner |
|---|---|---|
| Even | `even` | `even` |
| Our usual | `usual`, `pct` = my usual share | `usual`, `pct` = partner's usual share |
| All mine | `all-payer` | `all-other` |
| All {name}'s | `all-other` | `all-payer` |
| Exact | `exact` | `exact` |
| My treat | `treat` | not offered |

- `usualPct(settings, member) = u.of === member ? u.pct : 100 − u.pct`, and 50 when unset or when `u.of` is not
  a current member. `pct` is stored on the entry as a snapshot, so changing "our usual" never rewrites history.
- `otherShare = splitShares(amount, mode, { usualPayerPct: pct, otherExact }).other`. No other arithmetic.
- **Changing who paid** keeps the chip (All mine stays All mine), except: My treat becomes Even; Exact keeps each
  *person's* part, so `otherExact` becomes `amount − otherExact`.
- `chipOf(m, me)` is the inverse, used by edit mode and by row wording. Round trip is a tested property.

Vectors: 4250, usual (me 60), I paid → `pct` 60, other 1700, me 2550. Same, partner paid → `pct` 40, other (me)
2550. 1001 even → other 500, payer 501. 1 even → other 0, payer 1.

### 4.3 Validation

- `amount`: integer, 1 to 99 999 999 999 minor units; a treat may be 0 (the amount is optional for treats).
- `exact`: `0 ≤ otherExact ≤ amount`. Lowering the amount below it keeps the typed part and blocks Save.
- `treat` requires `paidBy === me`. Text is trimmed; empty strings are not stored.
- `day`: from five years ago to today. Payments: `mode: 'all-other'`, `otherShare === amount`.
- **Keypad reducer** `press(buf, key, digits)`: at most 9 whole digits and `digits` decimals; extra keys are
  ignored; a leading `0` is replaced by the next digit; a decimal key first gives `0.`; `toMinor(buf, digits)`
  builds the integer from the digit strings, never through a float. `press` stores `.` whatever the locale shows.
- **Double tap**: the new id is created on the first Save and reused, so two taps write one document.
- `isEntry(data)`: rejects a document missing `kind`, `cur`, `day` or a well-formed `m` (integers,
  `0 ≤ otherShare ≤ amount`). Rejected documents are ignored everywhere, which covers fragments left by long
  offline phones.

### 4.4 Balance and headline

```ts
const counted = (docs, cur) => liveDocs(docs).filter(d => isEntry(d.data) && d.data.cur === cur)
  .sort(byIdAscending).map(d => ({ paidBy: d.data.m.paidBy, otherShare: d.data.m.otherShare, kind: d.data.kind }));
const balance = balanceOf(counted(docs, cur), me);       // > 0: I am up. Memoised on `docs`. Never stored.
```

Id order, not `day`, is ledger order: it only matters for `even-out`, which resets everything logged before it.
Display order is `day` descending, then id descending.

`headline(balance)`: 0 → "All square"; > 0 → "You're up by {x}"; < 0 → "{name} is up by {x}", with
`x = formatMoney(Math.abs(balance), cur)`. The words owe, owes, debt, due and overdue never appear in money copy.

Worked ledger, from A's side: A pays 1001 even → +500. B pays 2000, all A's → −1500. B pays 999, usual with A at
60 → B's `pct` is 40, A's part is 599 → −2099. A notes a payment of 2099 → 0, "All square". Removing the first
line afterwards → −500, "{B} is up by 5.00". B's phone shows the exact negative at every step.

`whatIf(docs, change, me, cur)` returns the balance with one entry added, replaced or removed; it feeds the
before/after lines in edit, settle up and remove.

### 4.5 Treats

- `otherShare` is 0, so the balance cannot move. The amount is shown only when `paidBy === me`; everywhere else
  the treat shows a bow, including history rows, Recently removed and confirm dialogs. This is a courtesy in the interface, not a secret: the number is in the shared document.
- On the first save as a treat: `said: true` is stored, `moment('tab.treat', { about: entryRef, text: title })`
  fires, and the gift notice is sent. Later edits never repeat them, even if it stops being a treat and becomes
  one again. Turning a treat into an ordinary split, or removing it, calls `notify.clear` on its key.

### 4.6 Edits, history and crossed edits

- An edit is one `db.merge` with the changed fields and one new log item under a fresh id:
  `log: { [newId()]: { by, at, f: { field: [from, to] } } }`. Because each item has its own key, two phones'
  histories merge without loss. Money is logged as one field `m` with the two whole tuples; the UI spells out
  only the parts that differ. A no-change save writes nothing.
- When a log passes 20 items, the same patch sets the oldest to `null`.
- `crossed(log)`: sort by `at`, then id. If the newest item with `f.m` has a `from` that differs from the `to` of
  the previous `f.m` item, the edits crossed. "Looks right" adds `{ by, at, ok: true }`; an `ok` or any later
  edit that started from the shown value ends the warning.
- Remove is `softDelete`; "Put it back" is `restore` plus a log item `{ by, at, back: true }`. On opening the
  ledger, once per session: `purgeRemoved('us-tab.entries')`.

### 4.7 Twins

Two live entries are twins when all hold: same `kind` (not `even-out`), `m.amount`, `m.paidBy` and `cur`;
different `by`; `at` within 36 hours; `day` within 1 day; neither has `twinOk`; and, for expenses, the categories
are equal or one is missing. Pair greedily in id order; an entry joins at most one pair.

"Keep one" soft-deletes the later id, so both phones remove the same one. "Both are real" sets `twinOk: true` on
the later. Nothing is ever removed automatically, and both lines count until someone chooses.

### 4.8 Again chips and category memory

- `againChips(entries, me)`: walk live expenses newest first, skip treats and untitled ones, key by
  `normalizeName(title)`, take the first 4 distinct from the last 90 days. Each carries the title, category, and
  the split only if it was Even or Our usual.
- `settings.cats[cat]` holds `'even' | 'usual'`, written only by the "Remember for" checkbox.
- Initial split: remembered for the category → else the split of a tapped again chip → else Even. A split chip
  the user touched by hand is never overridden by picking a category afterwards.

### 4.9 Slips

The **writer** (`by`) promises; the **holder** is the other partner. `slipState(s)` returns the first match:

1. both members have a `paws` entry → `done`
2. `filed` → `filed` (shown with the done ones, with one paw print)
3. `letGo` → `gone` (hidden from both)
4. exactly one paw → `one-paw`
5. `asked` → `asked`
6. `tookBackAt` → `gone`
7. otherwise → `open`

The order is the conflict rule. If the writer takes a slip back offline while the holder cashes it in, the
promise stands, because `asked` outranks `tookBackAt`.

- Slips never expire, never remind, never touch the balance, and are not divisible in v1.
- **Take it back** (writer) is offered only in `open`. **Let it go** (holder) only in `open`. Both confirm first.
- **Paws**: `db.merge(slips, id, { paws: { [me]: now() } })`; removing mine sets that key to `null` while not done.
- **File it away**: offered to the paw's owner when `now − paws[me] ≥ 7 days`. No reward and no keepsake.
- **On done**: each phone that observes `done` with `claimed[me]` unset runs once: `keep({ kind: 'gift', day:
  day.key(later paw time), title: text, by: 'both', source: slipRef(id) }, { auto: true })`, then the reward (7),
  then `claimed: { [me]: true }`. The kit makes the keepsake converge on one document, and `auto` means a
  keepsake someone removed stays removed.
- **Folded**: a slip from my partner is folded for me while its id is greater than
  `useMySetting('us-tab.slipSeen', '')` and it is not `gone`. Unfolding sets the setting to that id; boats are
  offered oldest first, so one value is enough. Opening a newer slip by link also unfolds the older ones. The
  setting is private; the writer is never shown whether a slip was opened.

### 4.10 Switching on and off

`settings/main` is one shared document, always patched with `db.merge`. Either partner writes `{ on, money,
toggled: { by, at } }`; last write wins. Off means: every route shows Welcome, no notices, no moments, `todayItem`
null. Nothing is deleted. Entries queued offline by the partner still sync and are counted if it is reopened.

### 4.11 Call it even (M2)

- Limit `evenMax` in minor units: default 1000 for currencies with 0 or 2 minor digits, 10 000 for 3; 0 turns the
  feature off. `canOffer = money && balance ≠ 0 && |balance| ≤ evenMax`.
- Offer: merge `evenOffer: { id: newId(), by, at }`. It is live while `canOffer` holds and it is under 7 days old;
  otherwise it is ignored and quietly replaced by the next one.
- Offerer sees "Offered to call it even" with "Take it back". The other sees a card: offerer is up → "{name}
  says: call it even?"; offerer is not up → "{name} asks: call it even?" Buttons "Paws on it" · "Not this time"
  (sets `evenOffer: null`, tells nobody).
- **Accept** needs the server: `db.batch([ merge settings { evenOffer: null } with ifRev, set entries/newId() {
  kind: 'even-out', m: { amount: |balance|, otherShare: |balance|, paidBy: <who was up>, mode: 'all-other',
  pct: null } } ])`. `ConflictError`: re-read; retry once if the same offer id is still live, otherwise show the
  current state. `OfflineError`: toast "This one needs a connection." Then `moment('tab.evened')`; the otters bump
  paws. The ledger line reads "Called it even · {who was up} let {x} go".
- A line logged offline *before* but synced *after* an even-out sorts below it and so is covered. When its
  `doc.createdAt` is later than the even-out's, tag it "covered when you called it even", with "Count it", which
  writes a copy under a new id and soft-deletes the original.

### 4.12 Recurring bills (M2)

- A bill has a usual amount, payer, split, a `schedule` repeat (`RepeatPicker` without after-done) and a heads-up
  of 0, 1, 3 or 7 days. It never creates an entry by itself.
- It is **ready** from `due − headsUp` days. Home then shows "{title} comes round {formatDay(due)}" with "Log it"
  (no amount). `todayItem` returns the same line, state `open`, only while the Tab is on and a bill is ready.
- **Log it** opens Add prefilled with the usual values; amounts vary, so the user always confirms. Save runs
  `planLog(bill, expectedDue, entryData, entryId)`:
  - `bill.due !== expectedDue` → `'already'`.
  - otherwise a batch: merge the bill `{ due: nextOccurrence(rule, due), last: { due, entryId, by } }` with
    `ifRev: doc.rev`, plus `set` of the entry with `bill: { id, due }`.
  - `ConflictError`: re-read. If `due` moved → "{name} already logged this one", nothing written. If only other
    fields changed → retry once. `OfflineError` → "Logging a bill needs a connection. Your numbers are kept
    here." and the form stays. Await `db.flush()` first when `doc.rev === 0`.
- **Skip this one** is the same batch without the entry. Next is always the occurrence after `due`, **not**
  `completeRepeat`, which jumps past missed dates: two missed rents are two bills. `null` ends the bill.

### 4.13 Split dial (M2)

A half-circle between the two otters, mine at the left. `p` is **my** share, 0–100. The handle sits at
`x = cx + r·cos(π(1 − p/100))`, `y = cy − r·sin(π(1 − p/100))`; the arc from the left to the handle is my colour.
From a pointer: `p = 100·(1 − atan2(cy − y, x − cx)/π)`, clamped, and below the baseline 0 left of centre or 100
right of it. Snap to the nearest of 0, 100/3, 50, 200/3, 100 and my usual when within 3 points (ties: 50, then
usual); otherwise round to a whole number.

Stored result: 50 → `even`; my usual → `usual`; 0 and 100 → the All chips; thirds → `exact` with
`floor(amount·k/3)` for the non-payer's `k` thirds; anything else → `exact` with
`floor(amount·otherPct/100)`. 1000 at one third for the other → 333, payer 667. If the amount changes, the share is
recomputed from `p`. The number field stays available under "Type it".

---

## 5. Data model

```ts
type CatId = 'larder' | 'eating-out' | 'den' | 'getting-around' | 'lights' | 'outings' | 'away' | 'wellbeing'
  | 'fur-and-leaf' | 'odds';

interface Money {                       // written whole, every time (4.1)
  amount: number;                       // integer minor units
  paidBy: MemberId;
  mode: SplitMode;                      // from us-plan-kit, payer-relative
  otherShare: number;                   // the non-payer's part, computed by splitShares
  pct: number | null;                   // payer's percentage snapshot; only for 'usual'
}
interface LogItem { by: MemberId; at: number; f?: Record<string, [Json, Json]>; ok?: true; back?: true }

// us-tab.entries        id: newId()
interface EntryDoc {
  kind: 'expense' | 'payment' | 'even-out';
  m: Money; cur: string;                // ISO 4217, fixed at creation
  title?: string; cat?: CatId; note?: string; day: LocalDay;
  by: MemberId; at: number;             // who logged it, when
  log?: Record<string, LogItem>; said?: true; twinOk?: true;
  bill?: { id: string; due: LocalDay }; // M2
  deletedAt?: number; deletedBy?: MemberId;
}

// us-tab.slips          id: newId()
interface SlipDoc {
  by: MemberId; text: string; small?: string; emoji: string; paper: 0 | 1 | 2 | 3 | 4 | 5; at: number;
  asked?: { at: number; when?: string };
  paws?: Record<MemberId, number>; claimed?: Record<MemberId, true>;
  filed?: { by: MemberId; at: number }; letGo?: { at: number }; tookBackAt?: number;
}

// us-tab.settings       id: 'main'
interface TabSettings {
  on: boolean; money: boolean; toggled?: { by: MemberId; at: number };
  cur?: string;
  usual?: { of: MemberId; pct: number; by: MemberId; at: number };   // written whole; `of` carries `pct` percent
  cats?: Partial<Record<CatId, 'even' | 'usual'>>;
  evenMax?: number; evenOffer?: { id: string; by: MemberId; at: number };        // M2
}

// us-tab.bills (M2)     id: newId()
interface BillDoc {
  title: string; cat?: CatId; guess: Money; cur: string; rule: RepeatRule; due: LocalDay | null;
  headsUp: 0 | 1 | 3 | 7; by: MemberId; at: number;
  last?: { due: LocalDay; entryId: string | null; by: MemberId }; deletedAt?: number; deletedBy?: MemberId;
}
```

- **Private or sealed documents:** none. **Channel traffic and presence written:** none.
- **Compare-and-set:** none in Milestone 1; (M2) accepting an even-out and logging or skipping a bill.
- **Never stored:** the balance, monthly totals, or any per-person tally.
- **Per-member settings** (`useMySetting`, private): `us-tab.slipSeen`, `us-tab.treatSeen` (entry id),
  `us-tab.digestLog` `{ day, count }`. **Device-local:** the add draft.
- **Size:** about 0.4 KB a line. Ten lines a week is roughly 500 documents a year; the balance needs them all, so
  the collection is not sharded (11.5).
- No other module may read these collections. This is a rule, not an omission.

---

## 6. Content needed

All text is freshly written, PG-13 and inclusive: no assumption of a shared home, a car, alcohol, or ability.

### 6.1 Categories (10, complete)

| id | label | emoji | | id | label | emoji |
|---|---|---|---|---|---|---|
| `larder` | Larder | 🧺 | | `outings` | Outings | 🎟️ |
| `eating-out` | Eating out | 🍜 | | `away` | Away days | 🧳 |
| `den` | The den | 🛋️ | | `wellbeing` | Wellbeing | 🩹 |
| `getting-around` | Getting around | 🚲 | | `fur-and-leaf` | Fur & leaf | 🐾 |
| `lights` | Lights & water | 💡 | | `odds` | Odds & ends | 🧦 |

### 6.2 Slip templates (40; 8 per tag)

`{ id, tag: 'food' | 'rest' | 'fun' | 'errands' | 'kindness', text, small?, emoji }`. Text completes "I owe you…",
at most 60 characters. Tone: specific, doable in a day, a little funny, never servile, nothing sexual, nothing
that costs much. At least 10 must work for couples who are apart. Examples:

| tag | text | small print | emoji |
|---|---|---|---|
| food | one breakfast in bed | crumbs are your problem | 🥞 |
| food | the last bite of anything | even the good one | 🍰 |
| rest | one lie-in, fully defended | I'll guard the door | 😴 |
| rest | an evening where I decide everything | you may only nod | 🛋️ |
| fun | one film of your choice | no complaints, one sigh allowed | 🎬 |
| fun | a rematch at the game I always win | | 🎲 |
| errands | one phone call you've been dreading | I'll do the voice | 📞 |
| errands | a trip out in the rain on your behalf | | ☔ |
| kindness | ten minutes of listening, no fixing | | 👂 |
| kindness | a long goodnight call | I won't fall asleep first | 🌙 |

### 6.3 Papers and copy

- Six papers, drawn in CSS and SVG from semantic tokens: plain sand, kelp stripe, chart grid, ticket stub, lined
  notebook, night sky. Colour is never the only difference.
- Empty and success lines as given in section 3. Boat send lines, picked at random (write 6): "Off it sails",
  "Folded and floating", "Promise launched".
- Copy lint for this module: money strings must not contain "owe", "debt", "overdue", "behind", "pay back",
  "reminder" or "should". "Owe" is allowed only on slips.

---

## 7. Rewards, notifications, activity-feed moments, stats

Rewards and feed go only through the kit's `moment()`.

| Event | Call | Effect |
|---|---|---|
| Expense or payment saved | `moment('tab.entry')` | silent by design |
| First save as a treat | `moment('tab.treat', { about, text: title })` | 1 Shell + 1 XP, first 2 a day; feed line (below) |
| Slip done, each phone once | `moment('tab.slip-redeemed', { key: slipId })` | 1 Shell + 1 XP to each partner |
| (M2) Called it even | `moment('tab.evened')` | silent by design |

**File `docs/requests/us-tab--moments.md` first.** The kit's table has the slip row, but its `tab.treat` has no feed
line. Ask for exactly:

```ts
'tab.treat': { feature: 'us-tab', actor: { shells: 1, xp: 1 }, perDay: 2,
               feed: 'made it a treat: {title}', feedBare: 'made it a treat', icon: '🎀' },
```

"Treated you to…" is the wording of the partner's *notice*. A feed line is one stored predicate read by both
people ("You …" / "Sam …"), so it cannot say "you"; hence "made it a treat". Until the row lands the feed line
simply does not happen; do not call `activity` or `rewards` directly. Note it in the README.

**Notifications** (`notify.partner`, `feature: 'us-tab'`). No amount, note or ordinary title ever leaves the
module.

| Event | kind | Title | Link | Key |
|---|---|---|---|---|
| Tab switched on | `info` | "{me} set up a Tab for you two" | `/` | `us-tab:on` |
| Lines added or changed | `info` | digest, below | `/ledger` | `us-tab:digest:{me.id}` |
| Treat | `gift` | "{me} treated you to {title}" / "{me} treated you" | `/entry/:id` | `us-tab:treat:{entryId}` |
| Slip written | `gift` | "{me} sent you a slip" | `/slip/:id` | `us-tab:slip:{slipId}` |
| Slip cashed in | `info` | "{me} would like to cash in a slip" | `/slip/:id` | same |
| First paw on a slip | `info` | "{me} put a paw on a slip" | `/slip/:id` | same |

- **Digest.** Sender-side and in memory: a burst ends after 2 minutes without another change, or at once when the
  module unmounts or the page is hidden. Only adds: "{me} added {n} things to the Tab" (one: "added something
  to"). Any edit or removal in the burst: "{me} updated the Tab". Skip it when `usePresence().at` starts with
  `/f/us-tab`, or after 4 digests that local day. Changing "our usual" counts as an update.
- `notify.clear(key)` clears both inboxes, so for a slip clear the old key first, then send. Opening Home or the
  ledger clears `us-tab:digest:{partner.id}`; opening a treat or a slip clears its key. Taking a slip back or
  letting it go clears its key.
- Never: a reminder to settle, a notice of the balance, or anything on a timer.

**Stats:** none. No `stats.record`, no streaks, no Raft number, nothing for the Almanac or recap to read.

---

## 8. Juice and delight

Everything goes through `@/core/fx`; motion uses the `motion` package.

- **The plank.** Driftwood on a round stone, my otter at the left on both phones, the partner's at the right
  (`OtterAvatar`). Tilt is exactly 4° down on the side of whoever is up, whatever the amount, so a large gap never
  looks worse than a small one. It springs (stiffness 180, damping 14) with a soft `sfx.play('slide')` on the
  acting phone.
- **All square.** On a change from non-zero to 0 while Home is visible: the plank levels, the otters shuffle
  together and hold paws, `sfx.play('success')`, `haptics.success()`. On the partner's phone: same motion, no
  sound. No confetti; it is a sigh, not a jackpot.
- **Keypad.** Each key `haptics.tap()` and a short `sfx.tone`; the amount gives a tiny squash.
- **Treat.** A ribbon ties itself around the line (400 ms), `sfx.play('pop')`. On the receiver's Home the bow
  wiggles once.
- **Slip → boat.** The card folds in four steps (700 ms total), becomes a boat, bobs twice, and sails off the top,
  `sfx.play('whoosh')` then `sfx.play('splash', { volume: 0.5 })`. The receiver's boat bobs on a 3 s loop and
  unfolds in reverse with `sfx.play('flip')`.
- **Paw prints** stamp with a 6° twist, `sfx.play('place')`, `haptics.medium()`. The second gives
  `celebrate('hearts')` on the phone that added it.
- **Reduced motion:** the plank steps to its new angle, folding and sailing become 120 ms cross-fades, and
  nothing loops.

---

## 9. Accessibility and settings

- The plank is `role="img"` named with the headline, which is also real text. Headline changes are announced
  through `aria-live="polite"`.
- Keypad keys are buttons named "One" … "Delete"; the amount input accepts a hardware keyboard and paste. Split
  chips are a `radiogroup`, each with its result in its name ("Our usual, Sam's part 17 dollars").
- (M2) the dial is `role="slider"`, `aria-valuetext` "You 60 percent, 25.50. Sam 40 percent, 17.00"; arrows move
  1, Page keys jump between snap points. The chips and number field do everything it does.
- Colour is never the only signal: payer is named in text, treats have a bow and a word, crossed edits have words.
- Targets are at least 44 px. At 200% text the chips wrap, the keypad scrolls with the page, and a long amount
  shrinks to no less than 60% before wrapping. No horizontal scroll at 360 px. Both themes, semantic tokens only.
- The folding slip can be skipped by tapping; its text is in the DOM from the start.
- Settings are those in 3.10. Sound, haptics and motion follow the device preferences.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs us-tab` is clean. The module imports only `@/core/*`, its two kits, installed packages
   and its own folder, and writes only `us-tab.*`.
2. On a new Raft, both phones show Welcome. A taps "Switch on the Tab"; B's phone shows Home within two seconds.
   "Just the slips" hides every money screen on both.
3. Typing 4 2 . 5 0 and Save logs 42.50 paid by me, split evenly, in one screen; two quick taps on Save write one
   document. In JPY the decimal key is blank.
4. Every row of the table in 4.2 stores the stated mode, all vectors in 4.2 pass, and `payer + other === amount`
   for every mode over amounts 0 to 2,000.
5. **Two-phone:** A adds 42.50 evenly. B sees "{A} is up by 21.25", and A sees "You're up by 21.25". B settles all
   of it; both read "All square" and the otters hold paws.
6. The worked ledger in 4.4 gives +500, −1500, −2099, 0 and then −500 from A's side, and its negative from B's.
7. The headline is the only number on Home (excluding text the couple wrote and dates).
8. **Offline:** with both phones offline, each adds two lines; after reconnecting both show the same four lines
   and the same headline. Pending rows showed `SyncWave`.
9. Editing an amount shows the before and after headline, and both phones list "changed the amount from … to …".
   Two offline edits of one line leave a consistent `m` and show the crossed notice until "Looks right".
10. Removing a line states its effect; it appears in Recently removed on both phones, and "Put it back" restores
    the balance. A line removed on one phone and edited offline on the other stays removed.
11. The same dinner logged by both shows the twin hint on both phones; "Keep one" leaves one line even when both
    tap it at once; "Both are real" never asks again.
12. Changing "our usual" from 50 to 60 changes new lines only.
13. **Treat:** A logs a treat titled Ramen. The headline does not move; B gets "{A} treated you to Ramen", sees
    the bow and no amount anywhere in the interface, and can stamp thanks. B cannot change it. It pays once.
14. **Two-phone slip:** A sends "one breakfast in bed". B sees a boat, unfolds it, cashes it in with "Sunday?".
    A sees "Asked · Sunday?". Each adds a paw; both see it under Cashed in, exactly one `gift` keepsake exists,
    and the headline has not changed.
15. A slip taken back offline while the holder cashes it in ends as `asked` on both phones. A single paw can be
    filed after 7 days, not before.
16. No notice contains an amount, a note or an ordinary title; five quick adds produce one digest; no digest is
    sent while the partner is looking at the Tab.
17. Changing the profile currency does not change any existing line; the Tab switches only when all square, and old
    lines read "not counted".
18. "Put the Tab away" shows Welcome on both phones and stops all notices; switching it on again restores
    everything.
19. The copy lint in 6.3 passes; `stats.record`, `streaks`, `rewards` and `activity` are not imported.
20. Both themes at 360 px with no horizontal scroll; full use by keyboard; reduced motion has no loops.
21. (M2) Two phones logging the same bill at once produce one entry, and the slower one reads "{name} already
    logged this one". Two missed months are offered one after the other.
22. (M2) An accepted "call it even" writes one zeroing line even when both tap; an offer disappears when the
    balance passes the limit. The dial snaps and stores as in 4.13.

---

## 11. Build notes

### 11.1 Size and files (`src/features/us-tab/`)

M. Milestone 1 is about 1,500 lines without tests, the top of the band; Milestone 2 adds about 600.

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | manifest (11.2) | 20 |
| `App.tsx` | `useUs`, `PartnerGate`, on/off gate, routes, slip-done effect, digest flush | 110 |
| `types.ts`, `refs.ts` | section 5, refs, collection names, limits | 90 |
| `logic/money.ts` | `toMoney`, `chipOf`, `usualPct`, `validate`, `isEntry`, `counted`, `headline`, `whatIf` | 150 |
| `logic/keypad.ts` | `press`, `toMinor`, `fromMinor` | 50 |
| `logic/ledger.ts` | `editEntry`, `crossed`, `twinPairs`, `againChips`, grouping, history wording | 170 |
| `logic/slips.ts` | `slipState`, `slipActions`, `foldedFor` | 70 |
| `logic/digest.ts` | burst reducer and thin timer wrapper | 60 |
| `store.ts` | every write and notice | 150 |
| `Plank.tsx`, `Boat.tsx`, `SlipCard.tsx` | art | 200 |
| `Home.tsx`, `Welcome.tsx`, `Add.tsx`, `Settle.tsx`, `Ledger.tsx`, `Entry.tsx`, `Slips.tsx`, `SlipNew.tsx`, `Slip.tsx`, `Settings.tsx`, `Removed.tsx` | screens | 620 |
| `content/categories.ts`, `content/slips.ts`, `content/copy.ts` | section 6 | 110 |
| (M2) `logic/dial.ts`, `Dial.tsx`, `logic/bills.ts`, `Bills.tsx`, `logic/even.ts`, `EvenCard.tsx` | 4.11 to 4.13 | 600 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | tests, two-phone run, notes | — |

Build order: types, `logic/*` with tests, content, store, Add and Home, Ledger and Entry, Settle, slips, art.

### 11.2 Manifest and the opt-in tile

`id: 'us-tab'`, title "The Tab", tagline "Who got what, and small promises", icon 🪵, `order: 900`, `shelf:
'plan'`, `models: ['shared-state']`, `minutes: [1, 3]`, `soloPlay: 'full'`, `offlineSolo: true`,
`featurable: false`, `needsPartner: true`, keywords `['money', 'expenses', 'split', 'iou', 'coupon']`. No
`widget`, no `quickActions`; (M2) `todayItem` for bills only.

Manifests are static, so the hub cannot yet hide a feature a couple has switched off: the tile sits last in
Together and opens Welcome. File `docs/requests/us-tab--opt-in-tile.md` proposing an optional manifest hook
`useListed?: () => boolean`, so that a feature that is off appears only under "More for two" and in search.

### 11.3 Unit tests required

- `money`: every split mode for amounts 0 to 2,000 (sum, non-negative, payer takes the odd unit); the 4.2 table
  both ways and the `chipOf` round trip; changing who paid; `validate` limits; `isEntry` on fragments.
- Balance: the 4.4 ledger; both viewpoints are negatives for 200 seeded random ledgers; after edits, removals and
  restores; a foreign `cur` ignored; `even-out` resets by id order; `whatIf` equals actually applying the change.
- `keypad`: 0, 2 and 3 digits, leading zeros, limits, delete to empty, `toMinor` never off by one.
- `ledger`: log merge from two phones, pruning at 20, `crossed` in all four orders, `twinPairs` boundaries (36 h,
  1 day, same author, missing category), `againChips`.
- `slips`: every precedence pair in 4.9, the 7-day boundary, folded order. `digest`: burst, wording, skip, cap.
- (M2) `planLog`: both phones with one `rev` (second gets `'already'` after re-reading), unrelated edit retried
  once, two missed months, `until` reached; dial geometry, snapping and thirds; even-out offer lifetime.

### 11.4 Behaviour relied on

| Assumption | Used for | If it does not hold |
|---|---|---|
| `db.merge` removes keys set to `null` and merges nested objects | `m`, `log`, `paws` | none; report it, the design depends on it |
| `splitShares`, `balanceOf`, `parseMoney`, `minorDigits` as in the plan kit spec 4.11 | all money | none; file a request rather than re-implementing |
| `newId()` sorts by server-synchronised time | ledger order | sort by `at`, then id |
| `keep(…, { auto: true })` is idempotent by source and never revives a removed one | done slips | guard with `claimed` only |
| `ThanksStamp`, `ReactionRow`, `ThreadButton`, `SyncWave`, `WhoDot` are exported by the kit | rows, details | leave that element out and note it |
| `usePresence().at` is an in-app path | digest skip | always send; it is still collapsed by key |

### 11.5 Risks

- **Tone.** A ledger can make a relationship feel like a transaction. The fixed tilt, the single number, the
  silent rewards and the absence of reminders are the design. Refuse "just show totals per person".
- **Merge semantics of `m`.** Any new write that patches part of `m` reintroduces inconsistent splits. Route all
  money writes through `store.ts` and cover it with a test.
- **Growth.** The whole ledger is loaded to derive the balance. That is fine for several thousand lines. If a Raft
  passes about 5,000, add yearly archives with a carried-forward line written by compare-and-set.
- **Treat amounts** are hidden by the interface only. Say so in the README; anything truly secret belongs in the
  Wishes gift stash.
- **Slip farming** pays at most a few Shells and is bounded by the platform's daily cap. Accept it.

### 11.6 v1 versus later

**Milestone 1 (must ship):** Welcome with both options; Home with the plank; Add with keypad, all six split chips,
categories, again chips and remembered splits; settle up; ledger with history, crossed edits, twins, threads,
reactions and Recently removed; treats; slips end to end with about 40 templates; settings; digests and notices.

**Milestone 2 (same module, in this order):** call it even; recurring bills with `todayItem`; the split dial.

**Later:** a second currency with a manual rate; ledger search; a receipt photo on a line; slips with several uses
("three foot rubs") that tear off like a ticket strip; a yearly "look at all these treats" page without amounts;
a CSV copy for couples who want one; the hub's opt-in tile once the registry supports it.

---

## Changes

Corrections made after the first version, for anyone who has already started building.

- **7:** the Common Kit now has `tab.slip-redeemed`, so call it directly without the `US_MOMENTS` guard. The request to the kit is only for the feed line of `tab.treat`.
- **3.4:** the basket in the header art is woven; shells are only ever the currency.
