# rpg-expedition — Expeditions (node map)

Domain: Adventure · Type: feature · Size: L · Priority: 1
Code: `src/features/rpg-expedition/` · Route: `/f/rpg-expedition`
Depends on: `rpg-engine` (map, rolls), `rpg-content` (regions, trader, supplies, prices), `rpg-save` (every
transaction and hook), `rpg-art` and `rpg-art-world` (every drawing), `rpg-ui` (Adventure components).

This module is the road between the fights and the scenes: the briefing, the map, the fork vote, Waymarks, the trader,
the cache, supplies and the summary. It never plays an untangling, a scene or a Kettle stop. It opens the run, sends the
player there, and is the place they come back to.

**When documents disagree.** Types: `rpg-engine`'s published types win. Transactions: `rpg-save`'s published signatures
win. Section 11.4 lists every gap or conflict between the kit specs that touches this module, what is done about it, and
a fallback, so nothing here blocks on another module.

---

## 1. Summary and fantasy

A paper chart unrolls upward. At the bottom, two small Tenders on one marker. Above them, rope paths split and meet across
three lanes, past a tangle here, a trader's awning there, always through a Kettle stop halfway, up to something large and
knotted at the top. At every fork each partner quietly picks a way and seals it. The two picks open together. *Same way.*
A pip lands on the Tether and off they go.

One expedition is nine stops, about a third of a week for an ordinary couple. Four make a chapter.

**First thirty seconds.** The briefing says where we are going in one line, with three Paws and three empty pockets each.
"Set off." The chart unrolls from the trailhead and stops at the first fork: left, a Kink and a Stray Thread; right,
something with a question mark over it. I tap right, seal. My partner's shell drops beside mine. Crack. *Left.* The rope
leans my partner's way, the marker hops, and the caption reads "This one is Pip's pick. The next split goes to Wren."
Nobody lost anything. We are already moving.

**After a month.** The chart has become a place where the two of you leave things. There is a Waymark on the Kettle stop
that says "I sat here for a minute, it was nice." There is a joke pinned to the finale that only opens on arrival. The fork
has turned into a small game of guessing each other. Barnaby is on his fourth shell and is selling back the hat you took
apart on Tuesday. Each region brings its own condition, palette, trader and hazards, and the Chart Table lets you see
farther, so routes become plans.

**What this module must never do:** make one partner's evening depend on the other's, hint at how long anybody has been
away, or charge for a mistake.

---

## 2. Modes and two-player model

**One shared party, one shared position, one shared map.** There is no "my map". Two private things exist: a sealed fork
pick, and a half-written Waymark.

| Situation | What A sees and does | What B sees and does | How it works |
|---|---|---|---|
| **Both on the map** (Live) | Taps a way, seals. The other shell shows "choosing". Both picks open together, the marker hops, both phones offer the same "Go in" | The same, a breath apart. Whoever seals second opens the node | Vote seals through `rpg.openNode`; the open run arrives as a synced document; the reveal is derived on both phones. Nodes are free |
| **B is elsewhere in Otter Half** | Seals a pick. "Pip's pick opens the way, or yours stands in about 2 hours." Can change it meanwhile | One `vote` notice. Tapping it lands on the fork | `{ blocked: 'vote' }`, 4.6 of `rpg-save`. Nothing else is locked |
| **B's app is closed** (Relay) | My pick stands at once. The node opens, Fray holds B's end | Later opens the app: the marker has moved, a short "since your last look" strip shows the stops passed and what landed in B's Kitbag | `decidedBy: 'solo'` |
| **B left a pick, then left** | The fork says "Pip has a pick sealed here." I seal; both open; the usual rule decides | Finds out the result as above | Both seals exist, so it resolves |
| **Next stop is a Together moment, B away** | `TogetherCard`: "The Muddle is one for two", with three other things to do. I may go in and get my half ready | An invitation notice. Any time within 24 hours, or later | `{ blocked: 'waiting' }`, then `released`: "Continue with Fray" |
| **B is Ashore, or has no Tender, or unpaired** | Every fork is mine to take, no waiting anywhere | On return: same strip as Relay | `waitsForPartner === false` |
| **I am offline** | Map, summary, my sealed picks and Waymarks all work from cache. Opening nodes, buying and using supplies pause: "Browsing only until the signal is back." | Unaffected | Plain writes queue; compare-and-set transactions reject with `offline` |

**Pacing.** A partner alone may go up to nine stops ahead (`weekends` pace: 21) because Steps bank. A stop opened while
both are in the Adventure is free. Going ahead never costs the other partner: both heroes get the same XP and loot, and a
stop already passed is told as a story, not shown as a hole.

**Two phones, same moment.** Exactly one open run exists per expedition. If both tap "Go in" within a second, one phone
creates the run and the other gets `resumed: true` with the same id. If both taps were on different nodes of a fork, both
are votes and the fork resolves. No screen ever shows an error for a race.

**No live channel is needed.** Presence (`partnerHere`) and synced documents carry everything. One optional garnish: while
both are on the map, `useChannel('rpg-expedition.look')` sends `{ nodeId | null }` (at most 4 a second, only on change)
and the partner's phone draws a small paw print by that node. **It is off while a fork is unresolved**, or it would leak
the pick. Nothing depends on it.

---

## 3. Screens and flows

Router (`App.tsx`, inside `<RpgGate whenNone={<BackToHub />}>`):

| Path | Shows |
|---|---|
| `/` | `resolveEntry` (4.1): the active story expedition, else a pending follow-up, else an unread summary, else the "No chart unrolled" state |
| `/e/:id` | Briefing if this phone's member has not seen it and `path` is empty; Map while `status === 'active'`; Summary when `done`; a closing line when `left` |
| `/e/:id/brief` | Briefing, any time |
| `/e/:id/summary` | Summary, any time after the finale |
| `/r/:runId` | Trader or cache run. Any other run kind redirects with `replace` to `rpgLinks.run(run)` |
| `/dev` | dev builds only (11.5) |

All screens use `RpgScreen` with `regionId`, `steps={useSteps()}`, the party view and `back`. All loading, missing-chapter,
error and update states use `RpgNotice`. Content comes from `useContent([expedition.chapterId])`.

### 3.1 Briefing

**Purpose:** ten seconds of anticipation and one small choice. Never a gate.

**Elements, top to bottom:**

1. A wide `RegionBackdrop variant="scene"` strip with the hero pair. Title: the expedition's own title from the pack, else
   "Leg {n} of {total}". Subtitle "Chapter {index} · {chapter title}"; chapter 0 "Prologue"; Far Lines "Far Lines · {region}".
2. **The way:** "{rows} stops, a Kettle stop halfway" (five-row maps: "{rows} stops, start to finish"), the finale in one
   plain line ("At the top: something knotty." / "At the top: {Snarl name}. One for two."), and the region condition when
   there is one: icon, name, its own `desc`.
3. **What the Chart Table shows:** "From the trailhead you can read {n} rows ahead." `n = revealedTo(...)` (4.4), not hard-coded.
4. **Pockets.** Two rows of three slots, mine first. My slots start from my standing list in `rpg-gear.packs/{me}`
   (read only). Tapping a slot opens a sheet of the supplies I own with the buff sentence from content; the choice applies
   to this trip only. Partner's row is read-only: packed supplies, or "Pip packs on boarding". Link "Keep a standing list"
   → `/f/rpg-gear/stores` when `getFeature('rpg-gear')` exists.
5. **Aboard:** three Paws, the Tether meter at 0, the active meal buff if `buffs` holds one ("Supper aboard: {name}").
6. Footer: **"Set off"** (primary). It loads my pockets (4.8), marks the briefing seen, and unrolls the chart.

**Interactions:** "Set off" with empty pockets just goes. The other partner gets the same Briefing on a first visit while
`path` is empty; after that the Map shows a chip "Your pockets are empty · Pack" until used or dismissed.

**Empty:** no supplies owned: the row reads "True words, sturdy patches and such turn up when Loose Ends settle." **Offline:**
"Set off" still opens the Map; packing waits, slots keep their draft, and a line says "Pockets load when the signal is back."
**Error:** out of stock on load → those slots empty themselves with "Out of {supply} for now." The rest is packed.

### 3.2 Map

**Purpose:** where we are, what is next, one obvious thing to tap.

**Layout (360 by 640 reference).** A scroll area over `RegionBackdrop variant="map"`; a 40 px party strip under the header; a
bottom dock with the current action. The chart is one positioned box, width 100 percent (max 430 px), height `rows * 96 + 80`.
Lane centers at 23, 50 and 77 percent; row `r` sits at `bottom: 56 + r * 96`. Paths are one `<svg>` beneath; nodes are real
`<button>`s above it, 56 by 56 px, holding `NodeGlyph` at 44.

- **Paths** are soft rope curves (cubic, control points at half the row gap). Traveled: solid `adventure`, 5 px. From here:
  solid `ink-2`, 4 px. Others: dashed `line`, 3 px. Rope crossings are impossible by map validation.
- **Nodes.** `done` (glyph with a small knot tick), `here` (hero pair marker), `next` (gentle bob, name under it), `ahead`
  (kind shown), and **fogged**: a paper-colored disc with a "?" drawn by this module, for rows past `revealedTo`. The Kettle
  stop and the finale are never fogged, since every route passes both.
- **Adornments** on a node, at most three, 18 px: a Together double ring, a folded-note Waymark flag, a small knot for a
  chained follow-up.
- **Party strip:** both portraits, `TetherMeter compact`, Paws ("3"), Grit ("1"), active buffs as chips, the condition icon.
  Each has a text label for assistive technology; tapping any opens one sheet that explains all of them in a line each.
- **Dock.** One card, always present, chosen by `dockState` (4.3).
- On open the map scrolls so that the party sits at 65 percent of the viewport height. A "Back to us" pill appears when the
  party is off screen.
- Header actions: Waymarks list, "As a list" (3.9).

**Tap a node → Node card** (`Sheet`): glyph, kind name, one trade-off line (6.1), then what is known: for untanglings the
Loose Ends' names and pictures (`index.encounter(defId).foes`) when the node is one row away, for the finale always; the
Waymark(s); then the action button when the node is reachable, or one quiet line when it is not: "Past the next fork." /
fogged: "Too far to read from here. A better Chart Table reads farther." Second button on every node: "Leave a Waymark".

**Action button on a reachable node:**

| State | Label | Caption | Calls |
|---|---|---|---|
| Only one way | "Go in" | Step line (below) | `openNode` |
| Fork, partner online and may still pick | "Seal this way" | "Both picks open together." | `openNode` |
| Fork, partner's pick is in | "Seal and see" | "{partner} has a pick sealed here." | `openNode` |
| Fork, nobody to wait for | "Take this way" | Step line | `openNode` |
| My pick is sealed, this is it | "Sealed" (disabled look, focusable) | "{partner}'s pick opens the way, or this one stands in about {time}." | none |
| My pick is sealed, this is another | "Change to this way" | same | `openNode` |
| My pick waited its two hours | "Take this way" | Step line | `openNode` |
| No Steps, only one way | none | the resting line (3.4) | none |
| No Steps, fork | "Seal my pick" | "Your pick counts now. A Step opens the way tomorrow, or right away once you are both here." | `voteRoute` |
| A run is open here | "Back in" · "Join {partner}" when the partner opened it and is here | none | `goTo(rpgLinks.run(...))` |
| A run is open elsewhere | none | "One stop at a time. {title} is open." | link to it |

Step line: free now → "Free while you are both here" · Together or already paid → "No Step needed" · else "Uses 1 of your
{n} Steps". Labels are a best guess; what `openNode` returns decides what happens.

**Loading:** backdrop plus three skeleton discs. **Missing chapter:** `RpgNotice kind="missing-chapter"`; the map geometry
and Waymarks still draw from the stored map, with kind names only. **Error:** toast `rpgErrorLine(reason)`; `stale` is never
shown, the map just re-renders. **Offline:** banner; action buttons disabled with that reason; Waymarks and picks work.

### 3.3 The fork reveal

**Purpose:** the best two seconds on the map.

Triggered on **both** phones when a run opens on a fork where both route seals are locked, once per fork per device
(`rpg-expedition.seen-forks` in `getPref`, last 20 ids). The dock becomes a `SealedPairPanel` with `what="vote"`,
`revealStyle="shell"`, each side a node glyph with its hero's portrait. Then:

- **Agreed:** both shells show the same glyph; the two rope ends snap into one line; "In Sync. Tether +1."
- **Split:** the rope tugs left, right, and settles on the winner: "This one is {winner}'s pick. The next split goes to
  {other}." The first split of an expedition is a coin: "The coin says {winner}. The next split goes to {other}." If
  one phone cannot tell a coin from a turn it shows the turn line.
- The marker hops along the rope to the node (600 ms). Then "Go in".

Total 1.8 s, tap to skip. With `quickReveals` or reduced motion the final frame shows at once. Solo takes (`decidedBy: 'solo'`)
skip the shells: the marker just hops. The phone that opened the node enters the run after the reveal; the other phone gets
the "Join {partner}" button, never a forced navigation.

### 3.4 Pauses

Three calm states, all in the dock, all with something to do:

- **No Steps.** "Steps are resting until morning. The trail keeps." Then up to three chips. If the next node is a Together
  moment this never appears, as those need no Step.
- **Pick sealed.** "Your pick is sealed." plus the soft countdown and "Change my pick". Same chips.
- **A Together moment is open.** `TogetherCard` with `what` = the pack's title, `waitUntil`, `nowMs`, `invited` true (the kit has
  sent the invitation), `onElsewhere` = back to the hub, and **"Get my half ready"** beside it → enters the run. When the
  gate is `released`: "Continue with Fray" → enters the run. When `ready`: the dock is a single pearl button "Go in together".

Chips (`meanwhile`, first three that exist, using `getFeature`): "Leave a Waymark" (always), "Look through the Slate"
(`rpg-quests`), "Sort the Kitbag" (`rpg-gear`), "Cast a line" (`rpg-fishing`), "See what is cooking" (`rpg-galley`), "Back to the
Ropewalk" (`rpg-hub`).

### 3.5 Waymarks

**Write** (sheet from any node card): six stamps (10 more after chapter 3's line is tied), a `TextArea` of 120 characters with a
counter that appears at 100, a switch "Opens when we get there" (off by default), "Pin it". Text may be empty if a stamp is
chosen. Placeholder rotates: "Mind the third step." / "This one looked like you." / "Save me some."

**Read:** a flag on the node. Tapping the node shows the note as a paper tag with the author's hero portrait. An unread one
unfolds with a small rustle. "Opens when we get there" shows a folded tag: "For when we get there." It unfolds by itself
when the marker reaches that row, on both phones.

Mine: Edit, Unpin. Theirs: nothing to do but read; a "Reply" button opens my own Waymark on the same node. The Waymarks list
shows all of this expedition's, by row, unread first. **Empty:** "Nobody has pinned anything yet. The trail is suspiciously
tidy." Finished expeditions keep theirs, readable from the summary.

### 3.6 Trader (`/r/:runId`, kind `trader`)

**Purpose:** a comic pause and a small shared treat. **Barnaby deals in pairs:** every purchase gives **each** hero one,
for one price. That is why nobody has to ask whose turn it is to spend.

- `NpcPortrait npcId="barnaby-crank"` under this region's shell, a greeting, and the shell's name as a subtitle ("Today's
  shell: a teapot, mostly").
- Four to six goods as rows: `ItemCard` or material icon with count, "one each", stock left, `Currency` price. The last row may
  be tagged **"Brought back"**.
- The Shell balance (mine, from the wallet the platform uses) sits in the header.
- Tap a good → sheet with full item details and a compare line for my worn item in that slot → **"Buy, {n} Shells"**. Success:
  coin sound, "One each. {partner}'s is in the Kitbag." Not enough: the button shows "{n} more Shells" and is disabled; no other comment.
- A `last bought by` line appears live when the partner buys: "Pip bought the glass."
- Footer: **"Wave goodbye"** finishes the run and returns to the map. Leaving with Back keeps the run open.
- **After goodbye** the stall can still be visited by tapping the finished trader node, until the expedition ends, so a partner
  who comes along later can shop too. The footer is then "Back to the map".

**Loading:** awning down, "Barnaby is changing." **Offline:** goods visible if the stall is already set up; buying disabled:
"Barnaby counts Shells by hand. That takes a signal." **Nothing affordable:** no special state; "Wave goodbye" is primary.

### 3.7 Cache (`/r/:runId`, kind `cache`)

A tide-worn chest with a loop on each side. "Something was left here on purpose."

1. Tap the lid (or hold for 400 ms) → it opens with a line from the pack's `finds`.
2. Two baskets, each one material with a count: "Room for one of these." Tapping leans toward a basket; the partner's lean shows
   live as a paw print on it. Leaning is a hint and binds nobody.
3. **"Take this one"** finishes the run: loot for both heroes plus that basket for both.
4. `RewardSummary` with both heroes' finds; "Onward" → the map.

Whoever taps "Take this one" first decides. The other phone sees "{partner} took the {material}. One lot each." and the same summary.
**Offline:** the lid opens, step 3 waits: "The chest wants a signal. It is not going anywhere."

### 3.8 Regrouped

When the last run ended in `regroup` and the party comes back to the map: the marker walks back down the rope to the last
Kettle stop (or the trailhead if none was passed) with a biscuit crumb trail, and the dock says "Back at the Kettle. The way up
is already clear." The rope between there and the fork stays solid. The fork is open again: the same stop, already paid, or
the other way. If supplies were aboard: "The tide borrowed your supplies. It left the good stuff." Full rule in 4.9.

### 3.9 As a list

The same expedition as a plain ordered list: "Row 3: Kink and Stray Thread. Untangling. You can go here." Same buttons, same
sheets. It is the screen-reader-friendly view, remembered per device, and it is how the two-phone test drives the map.

### 3.10 Summary

Opened after the finale (and after any chained follow-up), by each partner on their own time.

- Title: "Leg {n}, tied off" · a Snarl leg: "{Snarl name}, settled" · Far Lines: "Home from the Far Lines".
- The route as a small vertical rope of glyphs, with split and In Sync ticks. Tap a glyph: one Yarn line.
- **XP** as one number for the party. **Finds** side by side, mine and the partner's, equal in size.
- **Highlights:** up to three lines (4.11).
- "Leftovers: {supplies} went back to your Kitbag."
- Footer: "Set out again: leg {n} of {total}" when there is one, else "Back to the Ropewalk"; secondary "Read the Yarn" (if
  `rpg-chronicle` exists).

**Loading:** glyph rope first, numbers as they arrive. **Older than 30 days:** drawn from the stored digest (5.4).

### 3.11 No chart unrolled

`EmptyState`: "No chart unrolled", "The next leg is ready when you are." Button "Set out" → `startExpedition` for the next leg,
then its Briefing. If the chapter is not available: "The next island is still being charted." with "Back to the Ropewalk".
Past expeditions of the chapter are listed under it as links to their summaries.

---

## 4. Rules and mechanics

### 4.1 Which expedition, which screen

```
resolveEntry(campaign, exps, trips, me):
  1. active story/short expedition                                       -> /e/{id}
  2. newest finished expedition with a pending follow-up (4.10)          -> /e/{id}
  3. newest finished expedition whose trip has no `read.{me}`, done < 14 days ago  -> /e/{id}/summary
  4. active Far Lines expedition                                         -> /e/{id}
  5. otherwise                                                           -> none (3.11)
```

Resolution renders in place; it does not redirect, so Back leaves the feature. With both a story and a Far Lines expedition
active, the Map header shows a two-way switch.

### 4.2 Map shape

`rpg-engine` generates and validates; this module only draws. It relies on: at most three lanes; one node per row on a path;
row 0 trailhead scene; nine-row maps have the Kettle stop at row 4 on every path and one finale at row 8; chapter 0 has five rows
and is fully pinned; no `knotty` in rows 1 to 2; never two scenes in a row on a path (row 0 is not counted); no crossing ropes.
`assertDrawable(map)` checks these in dev and in tests and logs; production always draws whatever is stored. Row count is
`max(row) + 1`, never the constant 9.

### 4.3 What the dock shows

`dockState(input): DockState`, pure, first match wins:

| # | Condition | State |
|---|---|---|
| 1 | reveal not yet watched on this device for the open run's fork | `reveal` |
| 2 | a run is open, Together, gate `waiting` or `released` | `together` |
| 3 | a run is open | `resume` ("Back in" / "Join {partner}" / "Go in together") |
| 4 | a follow-up is pending (4.10) | `follow-up` ("First: {title}") |
| 5 | expedition `done` | `finished` ("See how it went") |
| 6 | last finished run regrouped and not yet acknowledged | `regrouped` |
| 7 | my pick is sealed and still waiting | `sealed` |
| 8 | one node reachable, no Step to spend, it costs one | `resting` |
| 9 | one node reachable | `go` (its button works from the dock, no sheet needed) |
| 10 | two or more reachable | `fork` ("Which way?", each option as a tappable glyph with its name) |

### 4.4 How far we can read

```
rowNow      = at === null ? 0 : row of `at`
revealedTo  = min(lastRow, revealedRows(rowNow, chartLevel) + (buffs includes 'scouted' ? 2 : 0) + conditionReveal)
visible(n)  = n.row <= revealedTo || n.kind === 'camp' || n.id === map.finale || path includes n.id
```

`chartLevel = useStations()['chart-table'].level`. `conditionReveal` is the Far Lines `reveal` mod when present, else 0.
The result never goes down inside one expedition: the highest
value seen is kept in the trip document (`seenTo`).

Fog is presentation. The stored map is readable by anybody with developer tools, which is fine between two people.

### 4.5 Opening a node

`openStop(expId, nodeId)`, the only path that calls `rpg.openNode`:

```
1. Offline -> banner, stop.
2. r = await rpg.openNode(expId, nodeId)
3. r.blocked 'steps'   -> dock 'resting' (the vote, if a fork, is already locked by the kit)
   r.blocked 'vote'    -> dock 'sealed', until r.until
   r.blocked 'waiting' -> the stop IS open: settleSync(expId, expedition.openNodeId), the reveal if it was a fork, then dock
                          'together'. Stay here.
   otherwise           -> settleSync(expId, r.nodeId) (4.6), at most 1.5 s, then the reveal, then goTo(rpgLinks.run(...))
4. first time ever: rpgMoments.firstTry('rpg-expedition')
```

Always use `r.nodeId` and `r.runId`, never the tapped node. A double tap is swallowed while a call is in flight. The button shows
its busy state after 200 ms. `RpgError('stale')` re-reads and re-renders silently.

### 4.6 Forks

The vote rules are `rpg-save` 4.6 (only one way; agreed; split alternates, first split by coin; solo at once when there is nobody
to wait for or after 2 hours). Sway plays no part. This module adds the In Sync payout, which the kit leaves to it.

```
syncOf(seals, node): both route seals locked, neither by Fray, both naming `node`, and the fork had 2+ nodes
settleSync(expId, nodeId):
  if !syncOf(...) return
  claimed = claim(expId, 'sync.' + row)                       // 4.7
  if (!claimed) return
  await rpg.patchExpedition(expId, e => e.tether >= 5 ? null : { tether: e.tether + 1 })
  rpgMoments.bump('rpg.insync'); rpgMoments.jointAct('route.' + expId + '.' + row, 'rpg-expedition')
```

It is derived from the seals and not from `decidedBy`, so a lost reply (the retry says `resumed`) still pays. It runs in the opener
**before** the run is entered, because a battle takes the Tether when it starts; and on either phone's map mount while the run is
open, as a net. If a battle has already started, the pip is skipped but the joint act and the counter still count. At
Tether 5 the line reads "In Sync. The Tether is already singing."

Peeking: route seals are courtesy seals. The UI never renders the partner's pick before both are in, and shows only "has a pick
sealed here". No text anywhere says a partner has *not* picked.

### 4.7 Claims: doing something exactly once

Several effects follow a finished run and may be noticed by either phone at once. All use one helper:

```
claim(expId, key): Promise<boolean>
  db.update('rpg-expedition.trips', expId, t => t.claims[key] ? unchanged : { ...t, claims: { ...t.claims, [key]: 1 } })
  true only for the phone whose write added the key; OfflineError -> false, tried again on the next map open
```

**Claim first, then act.** If the app closes in between, the effect is lost, and every effect here is chosen so that losing it
favors the players (a spent buff stays, supplies stay) or costs at most one Tether pip. Nothing that a player owns ever hangs on
this order.

`settleTrip(expId)` runs on map mount, when `openRunId` turns null, and on reconnect. In order: `settleSync` for the
open run's fork; for the newest finished run: spend buffs (4.8), regroup (4.9); then follow-ups (4.10); then, if done, the
digest (4.11).

### 4.8 Supplies and buffs

Four supplies, three slots per hero, the same one may fill several slots.

| Supply | Buff | Charge is spent by |
|---|---|---|
| `true-word` | `straight-story`: +1 on the next check | the next scene that rolled a check |
| `fair-weather-token` | `fair-weather`: no weather, both +1 Focus | the next untangling |
| `sturdy-patch` | `patched`: both start with cover 60 | the next untangling |
| `now-stamp` | `stamped-now`: each hero's first Slow skill resolves Swift | the next untangling |

Names, effects and scopes are read from content (`MaterialDef.buffId`, `BuffDef`), never written here.

**Packing** (each phone, own member, once per expedition):

```
1. counts = my slots, clamped to my stock. Empty -> mark packed.{me} = {} and stop.
2. trip.packed[me] = { counts, state: 'loading' }                          (own key, plain merge)
3. ok = await rpg.spendMaterials(counts, 'pack.' + expId + '.' + me)       (false -> clear the mark, refresh the slots)
4. await rpg.patchExpedition(expId, e => ({ supplies: add(e.supplies, counts), each clamped to 9 }))
5. trip.packed[me].state = 'aboard'
```

A phone that finds its own mark at `loading` repeats from step 3; the key makes the spend free the second time. A crash exactly between
4 and 5 can load the same pockets twice. That is accepted: it is rare, capped at 9, and in the players' favor. Packing is
allowed any time before the finale is opened.

**Using** (party strip or dock, "Supplies ({n})"): any partner may use any supply aboard, only while no run is open (a battle has
already taken its snapshot). One patch does both halves: `supplies[id] - 1` and `buffs + buffId`. Refused, with the reason on the button, when that
buff is already on ("Already ready for the next one") or eight buffs are held. "Put it back" reverses it until a run
opens. There is no cooldown and no need for the other partner's word; a line says who did it: "Pip slapped on a sturdy patch."

**Spending charges.** Nobody else removes a used buff, so this module does (this answers the open question in `rpg-campfire` 11.4).
When the newest finished run **advanced** and key `buff.{runId}` is claimed: remove every buff in `buffs` with `charges === 1` whose
scope matches: kinds `untangle`, `knotty`, `snarl` → `'untangling'`; kinds `scene`, `tieup` → `'check'`, only when the run's
Yarn entry carries a `band` (a check was rolled). Buffs without a charge (a meal, `scouted`) stay for the whole expedition.
**A regroup spends no charge**: "Once more" starts with the same help.

**Leftovers.** At the end, unused supplies go home: `unpack(trip.packed, expedition.supplies)` gives seat a back up to what
seat a packed, the rest to seat b up to what seat b packed, and any found on the way go to seat a, then b, alternating by id.
Each phone claims its own share: `rpg.grant({ mats: mine }, 'unpack.' + expId + '.' + me, { to: me })`.

### 4.9 Regrouping

If both heroes were Frazzled, `rpg-save` keeps `at` where it was, leaves the stop reachable and paid, and pays no XP. All XP and loot from
earlier stops is safe. On top of that:

1. **Position.** The marker is *drawn* at the last passed `camp` in `path`, else the trailhead. No stored position changes and no stop is
   ever replayed: the way back up is already clear. The fork is open again and may be voted afresh.
2. **Supplies.** Only if the newest finished run is a `regroup` when the map opens, and `regroup.{runId}` is claimed: `supplies = {}`.
   So "Once more" straight from the Kettle keeps everything aboard; walking back to the map is what the tide charges for.
   Buffs already used stay.
3. Paws, Grit and Tether are untouched here.
4. The dock's `regrouped` state clears on "Onward" (local pref) or when a run opens.

Copy comes from the pack's `chapter.regroup.lines` or regroup line ids, else 6.4.

### 4.10 Follow-ups (chained stops)

Some stops have a second half: the prologue's camp leads into a scene, a finale into the chapter's Turn, a Snarl into the tie-up.

```
followUpOf(node, chapter):
  tag 'then:<kind>:<defId>' in node.tags                       -> { kind, defId }
  else node.kind === 'snarl' && chapter.tieupSceneId           -> { kind: 'tieup', defId: chapter.tieupSceneId }
  else none
pending(exp): the last node of `path` that has a followUp and no FINISHED run for it
  runs of a follow-up = trip.follow[node.id], plus every free run with the same defId and the same returnTo opened after it
  finished             = one of those runs is 'done' with a result other than 'regroup' or 'withdrew'
  a run that has been swept (30 days) counts as finished, except a tie-up, which is finished only when the line is tied
```

- `tieupSceneId` is a field of the engine's `ChapterDef`. If it is absent, `packExtras` looks in the packs' older places
  (Shallows: `beats.tieup`; Midwaters and Deeps: `tieup`).
- Opening: `rpg.openRun({ kind, defId, origin: { free: true }, returnTo: rpgLinks.expedition(expId), together, key: 'then.' + expId +
  '.' + nodeId })`, then merge `trip.follow[nodeId] = runId`. The key makes both phones land in the same run. No Step.
  `together` is true for `tieup`, and for a scene that holds a `crossroads` beat with `together: true`.
- **After a regroup** (a chained untangling can go wrong) the follow-up stays pending. "First: {title}" then opens the retry with
  the key `'again.' + lastRunId` and the same other arguments. That is the key `rpg-battle` uses for "Once more", so whichever
  screen it is tapped on, both phones land in one run. Then merge `trip.follow[nodeId]` = the new run id.
- A follow-up has a `free` origin, so a chained untangling starts with Tether 0 and without the expedition's buffs, and changes
  neither. Packs keep chained fights short for that reason.
- It opens by a tap on "First: {title}", not by itself, so nobody is thrown from a fight into a Crossroads.
- While one is pending the dock offers it ahead of the next stop. If the couple leaves, it is the first thing here next time, for as
  long as it takes. Should the next stop get opened from elsewhere, the follow-up simply stays offered.
- After a Snarl the expedition is already `done` and the hub shows the chapter as untied. `resolveEntry` step 2 leads to the
  tie-up. `finishRun` on a `tieup` ties the chapter's line; this module never calls `tieLine`.
- A chapter whose line is already tied has no pending tie-up, whatever the trip says.

### 4.11 Digest and highlights

When an expedition is `done`, claim `digest` and store it (5.4) from `path`, the receipts `run.{runId}` and the Yarn entries carrying those
run ids. Until then the Summary computes the same thing live with the same pure function `digestOf`.

Highlights, first three that exist, no more than one per kind: first Splice of the expedition · a roll of 12 or more (`band: 'clean'`) · In Sync
at three or more forks ("Same way, {n} times running.") · an untangling won with `closest` under 15 · the funniest setback · Fray
holding an end · a Waymark that opened on arrival. If there are none: "Nine stops, no fuss. Suspicious."

Highlights never compare the partners, count who opened more, or mention who was away.

### 4.12 The stall

Set up once by whichever phone opens the run first online: `buildStall(...)` → `rpg-expedition.stalls/{runId}` with `ifRev: 0`. The loser of
that race reads the winner's. Goods are concrete before anybody pays; there are no surprise boxes.

1. **Read the pack.** The engine's `TraderDef` (`shell`, `greetings`, `stock` of `{ baseId? | materialId?, n?, price, limit }`) is the
   shape to expect. `traderOf(content, chapter, run.defId)` also accepts the older pack spellings and returns one:

   | Pack field | Becomes |
   |---|---|
   | `baseId` / `itemId` | an item, Fine, rolled at the expedition's level |
   | `materialId` / `matId` with `n` | a material bundle, default `n` 3 |
   | `price: 'small' \| 'medium' \| 'large'` / `priceTier: 1 \| 2 \| 3` | tier 0, 1, 2 |
   | `limit` | copies in stock; default 1 for items, 2 for materials |
   | a row marked "short of", or fewer than 4 rows | 4 of the core material the party holds least of (sum of both heroes; ties in the order spare line, tumbled glass, weathered plank, ember salt; ember salt only from chapter 5) |

2. **Brought back.** One extra slot when `lately` (4.13) has an entry: the newest one, seat a and b alternating by
   `rollInt(..., 'stall-owner', 2)`, at `plus` 0, tagged with a line: "This washed up. Funny, it looks like your hat."
3. Fill to at least 4 from the generic stock (three spare line · two tumbled glass · a `sturdy-patch`), cap at 6 by dropping from the
   end, never the brought-back slot.
4. **Prices** in Shells, from `tuning.trader`: items `itemShells[tier]` with tier from the pack, else by rarity (Common 0, Fine 1, Rare 2);
   materials `materialShells[id] * n`. Then `traderPct` when a condition sets it, rounded up, at least 1. If `materialShells` lacks an
   id: spare line 3, tumbled glass 5, weathered plank 8, ember salt 20, any supply 10. A pack's own Shell numbers in prose are ignored.

**Buying.** `key = 'stall.' + runId + '.' + slotId + '.' + n` with `n` = copies already sold + 1:

```
r = await rpg.buy({ key, shells, bundle, moduleId: 'rpg-expedition', itemRef: 'rpg-expedition:' + slotId })
'short'   -> "{n} more Shells" ; 'offline' -> banner
receipt   -> merge stalls/{runId}.sold[slotId][n] = me
```

`rpg.buy` grants to each real hero, which is exactly the "deals in pairs" rule; with one Tender there is one copy. Two taps on the last
copy use the same key, so it is charged once: the later phone gets `duplicate: true` and sees "{partner} just bought that. One each."
Shells only. Pearls never appear here, and nothing here can only be had here.

**Finishing.** "Wave goodbye": `rpg.finishRun(runId, { result: 'traded', bundle: {}, took, yarn: { bought: n, shell } })`, then
`rpgMoments.nodeDone`. `took` = the members in `stall.here` (each phone merges its own key when it shows the screen while the run is
open). XP 0.

### 4.13 What was lately broken down

`rpg-save` deletes a broken-down item and keeps no copy, so each phone keeps its own memory. `rpg-expedition.kitlog/{me}` holds a slim copy of
my items. On map mount: `gone` = entries of the old copy whose uid is no longer in `useItems()` of **either** owner (a gift is still
there under the other owner, so it does not count). Push `gone` to `lately` (newest first, at most 5), then store the new copy. Never
Storied, never a Twin half. Skipped while items are loading or offline, so an empty cache can never look like a clear-out. The first run
only stores the copy.

### 4.14 The cache

- **Loot table:** `defId` if it is a loot table; else `cacheDef.lootTableId`; else the region's `cacheTableId`; else `loot-cache`.
- **Baskets:** two different materials drawn with `stream(run.seedKey, 'cache-baskets')` from spare line ×4, tumbled glass ×3, weathered plank ×2, and
  ember salt ×1 from chapter 5. Same on both phones without a write.
- **Finish:** `rpg.finishRun(runId, { result: 'opened', bundle: { loot: [{ tableId, level: run.level }], mats: { [picked]: n } }, took, yarn: {
  pick } })`, then `nodeDone`. `took` = me plus the partner if they leaned or opened the lid. A second finish returns the first receipt.

### 4.15 Waymark rules

- One Waymark per author per node; writing again replaces it. Any node of the map, fogged, passed or ahead. At most 12 per author per
  expedition; at the limit: "That is a lot of Waymarks. Unpin one to pin this."
- Text: trimmed, `cleanText` (control and bidi characters removed, line breaks become spaces), 120 code points, rendered as a text node.
- "Opens when we get there": hidden from the partner until `at` (or an open run) is on a row at or past the node's row. It is a courtesy, the same
  as sealed picks. Its flag and stamp are visible; the text is not rendered or exposed to assistive technology before.
- A new Waymark sends one `partner` notice: `rpgMoments.tell('waymark', { link: rpgLinks.expedition(expId), line })`. Edits, unpins and
  Waymarks written while the partner is on the map send none. The notice never contains the text.
- The first Waymark per author per expedition writes a Yarn entry `waymark.left` with `{ expeditionId, nodeId, row }`; never the text.
- Reading marks `readAt` for the reader's own flag state. The author sees nothing about it.
- Open from the very first map. The pack's `waymarks` unlock at chapter 3 opens the other ten stamps, so it still means something.

### 4.16 Far Lines

Started by `rpg-quests` with `startExpedition({ kind: 'far' })`; played here. Differences: five or nine rows, every stop free, no
follow-ups, conditions listed on the Briefing and the party strip, and "Come home early" in the header menu → `confirmDialog` ("Everything
you found stays yours.") → `rpg.leaveExpedition`. `laneTags` (Winterline: north, between, south) label the lanes in small caps at the top of the map
for any region that has them.

---

## 5. Data model

The expedition, runs, route seals, supplies, Paws, Grit, Tether and buffs live in `rpg-save` and are changed only through its transactions.

### 5.1 Collections of this module

| Collection / id | Shape | Kind | Written by |
|---|---|---|---|
| `rpg-expedition.trips/{expId}` | `TripDoc` | shared; `claims` and `digest` by `db.update` (compare-and-set), own-member keys by plain merge | both |
| `rpg-expedition.waymarks/{expId}.{nodeId}.{memberId}` | `WaymarkDoc` | shared, plain | the author; the reader merges only `readAt` |
| `rpg-expedition.stalls/{runId}` | `StallDoc` | shared; created with `ifRev: 0`, then plain merges | both |
| `rpg-expedition.caches/{runId}` | `CacheDoc` | shared, plain merges of own key | both |
| `rpg-expedition.kitlog/{memberId}` | `KitLogDoc` | shared (the trader may offer either hero's), plain, one writer | the owner |

```ts
interface TripDoc { v: 1; id: string;
  claims: Record<string, 1>;                       // 'sync.3', 'buff.<runId>', 'regroup.<runId>', 'digest'
  briefed: Record<MemberId, number>;               // when I set off
  packed: Record<MemberId, { counts: Record<Id, number>; state: 'loading' | 'aboard' }>;
  follow: Record<string /* nodeId */, string /* runId */>;
  seenTo: number;                                  // farthest row ever readable
  read: Record<MemberId, number>;                  // I have opened the summary
  digest?: Digest }

interface WaymarkDoc { v: 1; id: string; expeditionId: string; nodeId: string; row: number; from: MemberId;
  text: string; stamp: Id | null; onArrival: boolean; at: number; editedAt?: number; readAt?: number }

interface StallDoc { v: 1; runId: string; expeditionId: string; shell: string; greetingId: number;
  goods: StallGood[];                              // 4 to 6
  sold: Record<string /* slotId */, Record<string /* copy n */, MemberId>>;
  here: Record<MemberId, 1>; at: number }
type StallGood = { id: string; shells: number; limit: number; tag?: 'brought-back' } & (
  | { k: 'item'; seed: ItemSeedLike } | { k: 'mat'; materialId: Id; n: number });
type ItemSeedLike = Pick<ItemInstance, 'baseId' | 'ilvl' | 'rarity' | 'plus' | 'stat' | 'traitId'>;

interface CacheDoc { v: 1; runId: string; lid?: MemberId; lean: Record<MemberId, 0 | 1> }

interface KitLogDoc { v: 1; memberId: MemberId; items: Record<string /* uid */, ItemSeedLike>;   // newest 80
  lately: { uid: string; item: ItemSeedLike; at: number }[] }                                 // at most 5
```

### 5.2 Rules

- **Shared read contract:** `rpg-expedition.trips` may be read by `rpg-hub` (only `follow`), which uses the rule in 4.10 to offer a
  pending follow-up. This module stays the only writer; `follow` keeps its shape.
- A document with `v` above 1 is read-only to this build; the feature it serves hides itself.
- **Compare-and-set:** `trips` claims and digest, creation of `stalls`. Everything else tolerates last-write-wins because keys have one writer.
- **Private:** none needed. Fork picks are `rpg-save` seals. Waymark drafts live in `localStorage` through `getPref`.
- **Ephemeral:** the optional look channel (section 2).
- **Never written here:** any `rpg-save.*` or `rpg-gear.*` document. `rpg-gear.packs/{memberId}` is read with `useDoc` and tolerated when absent.

### 5.3 Reading runs of an expedition

`runsOf(expId)` reads `COLLECTIONS.runs` from the cache through `migrate()`, filtered by `origin.expeditionId`, sorted by `openedAt`. One adapter
file. Missing runs (swept after 30 days) are fine: the digest covers them.

### 5.4 Digest

```ts
interface Digest { v: 1; route: { nodeId: string; kind: NodeKind; defId?: Id; sync?: 1; split?: MemberId }[];
  xp: number; finds: Record<MemberId, { baseId: Id; rarity: Rarity }[]>; mats: Record<MemberId, Record<Id, number>>;
  highlights: { id: Id; v: Record<string, string | number> }[] }                        // template id and values, no prose
```

At most 24 finds per hero, 3 highlights; under 4 KB. **Sizes:** trip under 6 KB, Waymark 400 B, stall 2 KB, kitlog about 10 KB.
**Cleanup:** on mount, at most 20 deletes a session: `caches` and `stalls` whose expedition ended more than 30 days ago. Waymarks and trips are kept;
they are the couple's.

---

## 6. Content needed

Regions, titles, foes, trader stock, greetings, cache lines and regroup lines come from the packs. This module ships about 90 strings in
`strings.ts`, all through `fmt` and `lintTemplate`. Tone: overview section 8. Every line below is final unless marked as an example.

### 6.1 Kinds: name and trade-off line

| Kind | Name | Line |
|---|---|---|
| `untangle` | Untangling | "A few Loose Ends. Good practice, decent pockets." |
| `knotty` | Knotty one | "Tighter than usual. Better finds." |
| `scene` | Something going on | "Voices up ahead. Could be anything." |
| `camp` | Kettle stop | "Fire, biscuits, both of you sitting down." |
| `trader` | Barnaby Crank | "Bring Shells. Admire the shell." |
| `cache` | A cache | "Somebody left this here on purpose." |
| `snarl` | {Snarl name} | "The middle of it all. One for two." |
| `tieup` | The tie-up | "Both ends, one pull." |

### 6.2 Stamps

Eighteen-pixel inline line drawings in this module (no emoji, no assets). First six: paw, wave, biscuit, heart, warning puddle, arrow. Ten
more after chapter 3: kettle, sock, star, umbrella, feather, oar, moon, button, whistle, crab.

### 6.3 Generic Barnaby lines (when the pack has none; 8 in all, examples)

- "You have the look of two people about to own a second hat."
- "Everything comes in twos. I had a bad experience with a single glove."
- "New shell. It was a teapot. I was not told it still pours."
- "I also take good stories. Not today. Today I take Shells."
- Brought back: "Found this in the shallows. You two would not know anything about it."

### 6.4 Other lines (examples; the builder completes each set in this voice)

| Set | Count | Examples |
|---|---|---|
| Set off | 4 | "Lines coiled. Pockets checked. Off we go." |
| Since your last look | 5 templates | "{hero} and Fray made it past {n\|one stop\|# stops}. Your finds are in the Kitbag." |
| In Sync | 6 | "Same way, no discussion." · "Two picks, one path. Show-offs." |
| Split | 6 | "The rope leans {winner}'s way." · "{winner} calls it. {other} has the next one." |
| Regroup | 5 | "Back at the Kettle. The way up is already clear." |
| Cache lid | 5 | "It opens like it was hoping you would." |
| Summary closers | 6 | "The chart rolls itself up. It has seen enough for one day." |
| Steps resting | 3 | "Steps are resting until morning. The trail keeps." |

No line says how long anything took or how long anybody was away. "Since your last look" lists what happened, in the past tense, with no dates.

---

## 7. Rewards, notifications, activity-feed moments, stats

| Moment | What | Through |
|---|---|---|
| First node ever opened | `first.try` | `rpgMoments.firstTry('rpg-expedition')` |
| Trader or cache finished | quest reward and day stamp for a partner who took part; Pearl halves when both did | `finishRun` with honest `took`, then `nodeDone` |
| In Sync fork | +1 Tether, one joint act, counter `rpg.insync` | 4.6 |
| All other stops | paid by the module that plays them | none here |

Party XP: 0 for trader and cache. This module mints no Shells or Pearls and is a small Shell sink (4.12).

**Notices.** `vote` and `together` are sent and resolved by `rpg-save`. This module sends one `partner` notice per new Waymark (4.15) and nothing
else. Example: "Wren left a Waymark on the map."

**Activity feed.** One line per finished story expedition whose finale is not a Snarl (the Snarl and the tied line are posted by their owners):
`rpgMoments.post('expedition-done', line, { weight: 1, dedupeKey: 'exp.' + expId, link })`, sent by the phone that wins the `digest` claim. Example:
"Leg 2 of Too Much of a Good Thing: tied off, three times In Sync." Ordinary stops, splits and regroups are never posted.

**Stats:** `rpg.nodes` is counted by the kit; `rpg.insync` here. No per-partner count of picks won, stops opened or Shells spent exists.

---

## 8. Juice and delight

| Moment | Visual | Sound | Haptic |
|---|---|---|---|
| Set off | the chart unrolls upward from the trailhead, 700 ms | `slide` | tap |
| Seal a pick | shell closes on the glyph | `click` | light |
| Fork reveal | shells crack; the rope tugs left, right, settles | `rpgSfx.reveal` | medium |
| In Sync | two rope ends become one line; a pip flies to the Tether | `rpgSfx.splice` at low volume | success |
| Travel | the pair hops along the rope in three little hops; Fray slides after, late | `tap` ×3 | none |
| A stop done | the glyph gains a knot tick; new rope brightens upward | `rpgSfx.settle` | light |
| Fog lifts | the "?" disc turns over like a card, one row at a time, 80 ms apart | soft `pop` | none |
| Waymark opens on arrival | the tag unfolds on both phones as the marker lands | `slide` | tap |
| Barnaby sells | he ducks into the shell and comes up with two | `coin` | light |
| Cache lid | creaks, sticks, opens | `rpgSfx.knot` | medium |
| Regroup | the marker walks down leaving crumbs; the Kettle on the map puffs | `rpgSfx.kettle` | none |
| Finale passed | `celebrate('confetti')`, the traveled rope glows bottom to top | `win` | success |

Small touches: the marker shows both heroes' real looks and gear; Fray sits on the partner's side of it when holding an end. Idle for 20 s, one hero
shades their eyes and looks up the trail. The trader's awning is visible from one row away and is always a different shell. A partner arriving in the
Adventure makes the Steps chip turn pearl with "Free while you are both here".

Sound names not in `rpgSfx` come from `sfx` in `@/core/fx`; if a name is missing, use the closest that `docs/api/fx.md` lists.

---

## 9. Accessibility and settings

- Every node is a button named in full: "Row 3, left lane. Untangling: Kink and Stray Thread. You can go here. Has a Waymark." DOM order is row by row from
  the current row upward, then passed rows. "As a list" (3.9) gives the same without geometry.
- State is never color alone: done has a tick, reachable has a name label and solid rope, fogged has "?", Together has a double ring, my pick has a shell badge.
- Targets are at least 44 px; at 360 px, neighboring 56 px nodes keep 40 px between them. Nothing scrolls sideways.
- The reveal and the outcome of `openNode` are announced once through a polite live region: "Both picks are in. Same way. Tether plus one."
- Reduced motion: no unroll, hops, tugs or bobbing; states cross-fade in 200 ms. `quickReveals` skips reveals. Every sequence can be skipped with a tap.
- Text at 200 percent: node labels wrap to two lines, then hide in favor of the dock and the list; no information is lost.
- Both themes: rope and glyph strokes keep 3:1 against the backdrop's center column; labels sit on a `surface` chip and keep 4.5:1.
- Times are soft ("in about 2 hours"), never a ticking clock.

**Settings** belong to the hub (pace, don't wait for me, reveal style). Per device here: map or list view, last-read forks.

---

## 10. Acceptance checklist

1. `/f/rpg-expedition` with an active expedition shows the Briefing on a member's first visit with an empty path, and the Map after that; with none it offers
   "Set out", which starts the right leg.
2. A stored 9-row and a 5-row map both draw without horizontal scroll at 360 px, in both themes, with the party in view on open and no crossing ropes.
3. Rows past `revealedTo` show "?" except the Kettle stop and the finale; Chart Table level 3 reveals more than level 1; `scouted` adds two rows; the value never
   shrinks within an expedition.
4. **Two phones, agree:** both on the map, A seals left, B seals left. Both phones play the reveal, the Tether goes up by exactly 1, `rpg.insync` by exactly 1, one joint
   act exists, no Step is spent, and both can enter the same run.
5. **Two phones, split twice:** the first split is won by one partner, the second by the other, and the caption names them correctly on both phones.
6. Before both picks are in, B's DOM and accessibility tree do not contain which way A picked, and no text says that somebody has not picked.
7. With B's app closed, A's pick stands at once, costs A one Step, and the stop plays with Fray. With B online but elsewhere, A sees the sealed state, can change
   the pick, and after 2 hours (fake clock) can take it.
8. With 0 Steps and B away, an only-way stop shows the resting state with at least one working chip; a fork still accepts my pick; the moment B enters the
   Adventure the stop opens for free.
9. A Together stop shows `TogetherCard`, lets A get ready inside, turns into "Go in together" when B arrives, and offers Fray after 24 hours or when B is Ashore.
10. Simultaneous "Go in" on both phones yields one run id and no error message.
11. Packing takes exactly the packed counts from my materials once, also when the app is reloaded mid-pack; B's pockets are packed from B's materials on B's phone.
12. Using `sturdy-patch` adds its buff once; after the next settled untangling the buff is gone; after a regroup it is still there; a meal buff and `scouted` survive all stops.
13. After a regroup, "Once more" keeps supplies; returning to the map empties them, draws the marker at the last Kettle stop or the trailhead, and asks for no
    Step to try again. XP and loot are unchanged.
14. A node with a `then:` tag offers its follow-up before the next stop; both phones open the same follow-up run; after a regroup in a
    chained untangling it is offered again and both phones land in the same retry; after a Snarl the tie-up is offered, survives an app
    restart, and disappears once the line is tied.
15. A Waymark written offline appears on B's phone after reconnecting, sends one notice without its text, and "Opens when we get there" stays closed in the DOM until arrival.
    Pasted markup shows as plain text.
16. The trader shows 4 to 6 concrete goods, identical on both phones, for each pack's trader shape and for a pack with none. Buying charges once and gives each hero one;
    two phones buying the last copy charge once in total; the stall can be revisited until the expedition ends.
17. An item broken down since the last map visit can turn up as "Brought back"; a gifted item never does.
18. The cache gives both heroes loot and the chosen basket once, whichever phone finishes and even if both do.
19. The Summary shows the same route, XP, finds for both heroes and highlights on both phones, returns leftovers to whoever packed them, and still opens after the runs have been swept.
20. Offline: map, list, summary and Waymarks work from cache; every blocked button says why. `node scripts/check.mjs rpg-expedition` and
    `node scripts/play.mjs rpg-expedition` pass; no banned word from overview section 8 appears in `strings.ts` (tested with `lintTemplate`).

---

## 11. Build notes

### 11.1 Size and files

About 2,400 lines plus tests. Build in this order; each step leaves something playable.

| File | Contents | Lines |
|---|---|---|
| `feature.ts`, `App.tsx`, `README.md` | manifest (id `rpg-expedition`, title "Expeditions", icon 🧭, `shelf: 'adventure'`, `models: ['coop', 'async-turns']`, `soloPlay: 'stand-in'`, `listed: false`: the hub is the door), routes, gate | 120 |
| `logic/adapt.ts` | the one place that reads pack and kit fields that may differ: `packExtras`, `traderOf`, `cacheOf`, `runsOf`, seeds | 220 |
| `logic/map.ts` | geometry, `visible`, `revealedTo`, `assertDrawable`, labels, `markerNode` | 170 |
| `logic/flow.ts` | `resolveEntry`, `dockState`, `syncOf`, `buttonFor`, `followUpOf`, `pending` | 230 |
| `logic/supplies.ts` | pack counts, use, `spentBuffs`, `unpack` | 120 |
| `logic/stall.ts`, `logic/digest.ts`, `logic/kitlog.ts` | `buildStall`, prices, buy keys; `digestOf`, highlights; `diffKit` | 300 |
| `data.ts` | documents, hooks, `claim`, `settleTrip`, `openStop`, packing | 260 |
| `screens/Map.tsx`, `MapNode.tsx`, `Ropes.tsx`, `MapList.tsx` | 3.2, 3.9 | 380 |
| `screens/Dock.tsx`, `ForkReveal.tsx`, `NodeCard.tsx` | 3.2 to 3.4, 3.8 | 300 |
| `screens/Briefing.tsx`, `Summary.tsx`, `NoChart.tsx` | 3.1, 3.10, 3.11 | 300 |
| `screens/Waymarks.tsx`, `stamps.tsx` | 3.5, 6.2 | 200 |
| `screens/Trader.tsx`, `Cache.tsx` | 3.6, 3.7 | 260 |
| `strings.ts` | 6 | 140 |
| `e2e.play.mjs` | 11.3 | 160 |

Lazy-load Trader, Cache and Summary. Target at most 40 KB gzipped for this module's own code.

### 11.2 Pure units that need tests

`resolveEntry` (all five branches) · `dockState` (one case per row, plus precedence) · `buttonFor` (every row of the table in 3.2) · `visible` and `revealedTo` (5 and 9 rows, each
chart level, `scouted`, clamping) · `syncOf` (agreed, split, one seal, Fray's seal, single way) · `spentBuffs` (each scope, no check, regroup, meal) · `unpack` (conserves every
supply; found ones; one Tender) · `followUpOf` / `pending` (tag, Snarl default, tied chapter, two phones, regroup then retry, swept run) · `buildStall` (three pack shapes, none, brought back, cap and floor,
determinism, prices from `tuning`) · `diffKit` (broken down, gifted, first run, loading) · `digestOf` (size cap, no highlights, swept runs) · Waymark text cleaning · `strings.ts` lint.

With `createFakeServer` from `@/kits/rpg-save/testing`: two clients racing `settleTrip` (each claim once), packing with a crash after every step, last copy bought twice, both phones
finishing one cache.

### 11.3 Two-phone scenario (`e2e.play.mjs`)

Seed fixture chapter `fx0` through `/dev`. (1) A and B open the map; A pins a Waymark that opens on arrival. (2) Both seal the same way: reveal, Tether 1. (3) They finish the stop
(the dev route can finish a run without playing it), the Waymark unfolds on B. (4) They split: the turn caption matches on both. (5) B closes; A takes the cache alone with a Step. (6) B
returns: the strip and B's finds are there. (7) Trader: B buys, A's balance and Kitbag follow. (8) Finale, follow-up, Summary on both. Screenshots: briefing, map, sealed, reveal, trader, cache,
regrouped, summary, list, in both themes at 360 px.

### 11.4 Requests to siblings, each with a fallback

File `docs/requests/<module>--<topic>.md` for each row still open at build time. The fallback is what this spec describes, so none of them blocks.

| # | To | Gap or conflict | Request | Until then |
|---|---|---|---|---|
| S1 | `rpg-save` | `finishRun` neither spends buff charges nor empties supplies on a regroup | do both in the same batch | claims in 4.7 to 4.9 |
| S2 | `rpg-save` | `decidedBy: 'agreed'` pays nothing by itself | +1 Tether, counter and joint act inside `openNode` | `settleSync` (4.6) |
| S3 | `rpg-save` | packing is two transactions | `rpg.pack(expId, counts)` in one batch | 4.8 |
| S4 | `rpg-save` | a follow-up run has a `free` origin, so the hub lists it as a side run and solo ones count toward the off-path XP limit | allow `openRun` with `origin: { expeditionId, nodeId, then: true }` that does not move `at` | `free` origin with a key. If a tie-up scene is ever opened below full XP, that is accepted |
| S5 | `rpg-save` | `breakDown` keeps no copy of the item | keep the seed on receipt `break.{uid}` | `kitlog` (4.13) |
| E1 | `rpg-engine` | **Resolved**: `rollItem(baseId, rarity, ilvl, seed, key, c)` | call it with key `stall.{slot}` | none needed |
| E2 | `rpg-engine` | **Resolved**: `then:<kind>:<defId>` and `together` arrive on `MapNode.tags`; `revealedRows` is exported | none | none needed |
| E3 | `rpg-engine`, `rpg-save` | **Resolved**: `Bundle` has `loot` and `items` in both | none | still built only in `adapt.ts` |
| C1 | packs | **Mostly resolved**: the engine types `TraderDef`, `ChapterPack.traders` and `ChapterDef.regroup.lines`. The Midwaters and Deeps specs still spell some differently | use the engine's types | `traderOf`, `cacheOf`, `packExtras`; generic stock and lines |
| C2 | `rpg-content` | **Resolved**: it defines `scouted` and `warm-supper` | none | an unknown buff id draws a plain chip and is never spent |
| H1 | `rpg-hub` | **Resolved** in its 4.4: rows `follow-up` and `tie-up` lead here | none | none needed |

### 11.5 Dev route, risks

`/dev` (guarded by `import.meta.env.DEV`): seed a campaign and Tenders on `fx0`, jump to any row, finish the open run with a chosen result, set Steps, toggle "partner Ashore", advance the clock.

| Risk | Mitigation |
|---|---|
| The map becomes the home of every sibling's edge case | `dockState` and `adapt.ts` are the only two places that know; both are pure and tested |
| Effects applied twice by two phones | claim first, then act; race tests on the fake server |
| Chart jank on older phones | one static SVG for ropes, transforms only for the marker, no filters; 27 buttons at most |
| Shell prices feel wrong | numbers live in `tuning.trader`; nothing in the trader is needed to progress |
| The reveal gets old | 1.8 s, one tap to skip, `quickReveals` |

### 11.6 v1 and later

**v1 must have:** routes and entry, Map with fog and list view, forks with the reveal and In Sync, the full `openStop` flow with all pauses, follow-ups, trader, cache, Summary.
**v1, cut last if time runs short, in this order:** the look channel, "Brought back", stamps beyond six, "Opens when we get there", highlights beyond one, standing pack list.

**Later:** fork-and-reunite stretches, where each partner walks a branch and the finds merge · "a good story" as payment (each partner's hero tells half) · ingredients as part payment · penciling picks for
forks further up · Waymarks from earlier couples of legs turning up on Tending maps · a shareable picture of a finished chart · weather drifting over the map.

---

## Changes

Items marked * touch something that may already be coded.

1. * 4.10: a follow-up is finished only by a run that advanced. A regroup leaves it pending; the retry uses the key
   `'again.' + runId`, shared with `rpg-battle`. Before, a regroup in chapter 0's chained untangling dropped it for good.
2. * 4.5: `blocked: 'waiting'` also settles the In Sync bonus and plays the reveal; the kit has already opened the stop.
3. 4.10: which follow-ups are `together`; what a free origin means for Tether and buffs.
4. 4.4, 4.12, 11.4: `revealedRows`, `rollItem`, `TraderDef`, tags and `Bundle` are published by the kits; those rows are closed.
5. 5.2: `trips.follow` is a read contract for `rpg-hub`.
