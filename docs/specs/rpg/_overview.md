# The Adventure — domain overview (`rpg-*`)

One deep, long-term co-op RPG for two: **The Gentle Latitudes**.
This file is the contract between the 21 modules of the domain. Spec writers: read sections 2, 4 and 5 before
writing anything; they settle every place where the three research notes disagreed.

Sources: `docs/BRIEF.md` (binding), `docs/research/rpg--coop-rpg-design.md` (mechanics and numbers),
`docs/research/rpg--narrative-world.md` (world, cast, tone), `docs/research/rpg--rpg-tech.md` (architecture),
and the sibling overviews in `docs/specs/meta/`, `docs/specs/pet/`, `docs/specs/us/` (facades, name collisions).

---

## 1. Vision

A warm sea of small islands is tied together by living kelp-lines. The lines are going slack, islands are
sliding apart, and small creatures made of things left undone — **Loose Ends** — are turning up everywhere.
Each partner creates a **Tender**: one of a pair sworn to walk the lines and re-tie them. The order's whole
creed is *a line has two ends*, which is why Tenders only ever work in twos.

What it must feel like:

- **A saga in three-minute pieces.** A node (one untangling, one scene, one camp) takes 2 to 5 minutes. A chapter
  takes about two weeks of relaxed play. The whole story is ten chapters; after it the sea still needs tending.
- **Every round, both partners decide something.** Battles are simultaneous: both seal a plan, then the round
  reveals. The best move always involves the other hero.
- **Never blocked, never blamed.** If a partner is away, the rope mascot Fray holds their end and their hero
  fights by the Standing Orders they wrote. Absence costs nothing. Presence earns Pearls and Splices.
- **Nobody is hurt.** Loose Ends are *settled*, never killed. Heroes get Frazzled and sit down with a biscuit.
  The worst outcome of any fight is a funny scene and another go.
- **One party, one level.** XP is a single shared number. Whoever plays, both grow. There is no host.
- **It makes you talk.** Sealed votes, lend-a-paw checks, two-key crafts and the Kettle's questions are all
  small reasons to turn to the person next to you (or message them).
- **Built to last.** All content is typed data validated by tests. All rules are integer-only and seeded.
  Saves migrate one small version at a time.

---

## 2. Decisions this overview settles

The research notes proposed overlapping systems under different names. These choices are final for every spec.

### 2.1 Design decisions

| # | Decision | Why |
|---|---|---|
| R1 | **World: The Gentle Latitudes** (narrative note, pitch A). The design note's working title "The Long Current" is retired. | It turns the app's own metaphor into a setting and gives an in-fiction reason for exactly two heroes. |
| R2 | **Battle structure from the design note, arithmetic from the tech note.** We-go rounds, Swift / Steady / Slow speed tags, Focus (max 3), marks, Knots, Splices. Numbers use the tech note's integer formulas (section 4.2). No delay timeline, no elements, no random crits, no misses. | Low randomness in fights, legible numbers, exact integer maths. |
| R3 | **One phone resolves, the other reads.** Round results are written to the encounter document with compare-and-set. Determinism is for tests and replays; a version mismatch cannot fork a save. | Tech note decision 1. |
| R4 | **Plans, votes and answers use a courtesy seal** (the same idea as Together's Seal Kit): an ordinary synced document whose contents the UI refuses to show the partner until both are locked. Co-op has no adversary, and it must open while the author's phone is off. Only Deep Coals answers and unsent drafts use truly private documents. | A strict private document cannot be revealed while its author is offline. |
| R5 | **Sealed plans plus one Signal are the default.** An "open table" setting (both must agree) shows plans while they are drafted. | The reveal is the shared moment, and signals limit one partner steering both turns. |
| R6 | **Three tempos, one engine.** *Live* (both here: one round at a time), *Relay* (async: each seals a 3-round plan), *Echo* (Fray holds the absent hero's end using their Standing Orders). A fight can change tempo between rounds. | Design note idea 2. |
| R7 | **One party level, cap 30.** Level derives from `campaign.partyXp`. Loot is rolled for both heroes at every drop, including the absent one. | Removes level gaps and "you played without me". |
| R8 | **Steps pace playing ahead alone, never playing together.** Each partner gets 3 Steps per local day, banking to 9. Opening a main-path node costs the opener 1 Step. **A node opened while both partners are in the Adventure costs nothing.** Everything off the main path is unlimited. | Stops one partner racing ahead without ever limiting a couple who sit down together. |
| R9 | **Together moments wait, briefly and kindly.** Snarls, chapter Crossroads and the tie-up wait up to 24 hours for both partners. After that, or at once if the partner is Ashore (`@/core/days`) or has switched on "don't wait for me", the present partner continues with Fray. Waiting never spends Steps. | "Never blocked" with room for the big moments to be shared. |
| R10 | **No currency of our own.** Shells are spent through `rewards.spend` at the trader and on Ropewalk upgrades. Pearls are only ever earned here, never spent. Materials are crafting ingredients, not money. | Brief section 3; meta decision D1. |
| R11 | **Heroes are their own characters**, drawn by `rpg-art`. Creation can copy colours from the member's identity. The partners' Cove otters are not the heroes. | Cross-domain kit imports are not allowed, and the brief asks for a created hero. |
| R12 | **Features talk only through `rpg-save` documents and deep links.** No feature imports another feature. | Module boundary; lets twelve engineers work in parallel. |
| R13 | **Nothing decays and nothing expires.** No streaks, no timers that punish, no reward that vanishes, no copy that mentions how long anyone has been away. | Design laws; research on habit-RPG party bosses. |

### 2.2 Vocabulary (binding working titles)

Several research names collide with words other domains already use (the Cove's and Home's "the Float", the
Cove's "Holdfast", "Raft Up" and "Low Tide", Together's "Bottle Notes" and "Driftwood", meta's "Logbook").
Use the left column everywhere: copy, code comments, content ids.

| Use | Meaning | Replaces in research |
|---|---|---|
| **The Gentle Latitudes** ("the Gentles") | the world | The Long Current |
| **Tender** | a hero; always sworn in pairs | — |
| **the Ropewalk** | the Tenders' lodge at Pebble Harbor; the shared base | the Float, the Holt |
| **Mooring** | the great knot tying an island's lines; re-tying it ends a chapter | holdfast |
| **Mooring Festival** | the party an island throws when its Mooring is tied | — |
| **Loose End** / **Snarl** | a creature of something left undone / a chapter boss | enemy / boss |
| **Untangling** | an encounter; Loose Ends are **settled** | fight; defeated |
| **Poise** / **Frazzled** | hero staying power / at zero | HP / Winded |
| **Tangle** | a Loose End's staying power | enemy HP |
| **Focus** | per-hero action resource, max 3, +1 a round | — |
| **Mark** | a setup state on a target: Soaked, Warmed, Snagged, Dizzy, Listening, Lit | Kindled, Tangled, Dazed, Exposed |
| **Tether** | shared pips (max 5) earned by helping each other | Duet pips, Bond meter |
| **Splice** | a joint move: one hero's opener plus the other's finisher; costs 3 Tether | Duet, Tide Combo |
| **Knot** | one lock on a Snarl's wind-up; untie them all to Stagger it | — |
| **Signal** | one of six hints attached to a sealed plan | — |
| **Standing Orders** / **stance** | a partner's if-then rules for their own hero | — |
| **Fray holds their end** | the absent hero is run by Standing Orders (engine term: `echo`) | Echo |
| **Banked Assist** | a skill left behind as a token for the partner to trigger | — |
| **Calling** | class: Breakwater, Whipcord, Weatherhand, Kelpwright, Lightkeeper, Rigger | Tidewarden, Reedblade, Stormcaller, Lanternkeeper, Burrowscout |
| **Trait** | Brawn, Finesse, Wits, Heart (0 to 4) | stat |
| **Kin**, **Origin**, **Temperament** | hero look family, background, two banter words | — |
| **Pair Knack** | a passive the couple picks together at levels 8, 16, 24 | — |
| **Steps** | per-partner pacing tokens for the main path | — |
| **Crossroads** / **Sway** / **In Sync** | a sealed story vote / the token that wins the next split / both chose alike | — |
| **Paw** / **Grit** | lend-a-paw charge (3 per expedition) / +1 banked on a setback (max 3) | Bond charge |
| **Kettle stop** / **the Kettle** | camp / the prompt that asks the two real people a question | rafting up |
| **Sparks, Embers, Deep Coals** | the three Kettle depths; Deep Coals needs a mutual switch | Driftwood, Embers, Deep Water |
| **Waymark** | a short note a partner pins to a map node | message in a bottle, bottle post |
| **the Yarn** | the shared chronicle, spun slightly wrong by the apprentice Dabble | the Log, Tale So Far |
| **Kitbag** | inventory | satchel |
| **Tool, Garb, Charm, Memento** | the four gear slots | Keepsake |
| **Common, Fine, Rare, Storied** | rarities | — |
| **Twin gear** / **two-key craft** | an item in two halves / a recipe needing a part from each partner | — |
| **spare line, tumbled glass, weathered plank, ember salt** | the four materials | driftwood, sea-glass, kelp fibre |
| **Workbench, Galley, Chart Table, Glasshouse, Bunkroom, Hearth** | Ropewalk stations | Map Table, Garden, Den |
| **Errand** / **send-off** / **docket** | timed off-screen trip / the partner's one-tap boost / its return note | wave, postcard |
| **Odd Jobs** on **the Slate** | small daily tasks that roll over | daily quests |
| **Tending** / **Far Lines** | post-chapter visits / repeatable expeditions | deep-water mode |
| **the Weekly Sandbar** | a cache that changes each ISO week | Low Tide Treasure |
| **gentler, standard, knottier** | difficulty by consent | spicier (reserved for the content tier) |

Renamed places and people: **The Mutterings** (was The Mumbles, a real place name), **The First Mooring**
(was The First Holdfast), **Postmaster Hawser** (was Wrack), the order is simply **the Tenders**.

### 2.3 Callings and marks (verified by brute force)

| Calling | Flavour | Applies | Cashes in | Protect or recover tool |
|---|---|---|---|---|
| **Breakwater** | shield and current | Soaked, Listening | Dizzy, Warmed | steps in front of a hit meant for the partner |
| **Whipcord** | quick, exact ropework | Listening, Dizzy | Soaked, Lit | sidestep that refunds Focus |
| **Weatherhand** | nudges small weather | Soaked, Warmed | Dizzy, Snagged | mist that halves the next hit on either hero |
| **Kelpwright** | brewer and mender | Snagged, Warmed | Listening, Lit | brews: Poise over time, cleanse |
| **Lightkeeper** | light and morale | Lit, Dizzy | Soaked, Snagged | steadying song: small party recovery, +1 Tether |
| **Rigger** | traps, decoys, contraptions | Snagged, Lit | Listening, Warmed | decoy that absorbs one Loose End action |

Checked: every mark is applied by exactly two Callings and cashed by exactly two others; no Calling cashes its
own mark; all 15 mixed pairs link in at least one direction (9 in both); every pair can apply at least three
different marks. Mirror rule: two heroes of the same Calling may cash each other's marks at half bonus.

### 2.4 Numbers every module shares (owned by `rpg-engine`; tune only there)

| Quantity | Value |
|---|---|
| Party level cap | 30 |
| XP from level L to L+1 | `floor((2500 + 1000(L-1) + 45(L-1)^2 + 50) / 100)`: 25 at L1, 134 at L9, 658 at L29; 8,253 in total |
| XP rewards | untangling 10, knotty untangling 20, scene 8, Kettle stop 5, Snarl 60, first-time Splice 5, Odd Job 5, side errand 15 to 30; +25% when both partners genuinely took part |
| Expected level | about 24 at the finale from the main path plus light side play; 30 arrives in Tending and Far Lines |
| Hero baseline at level L | Poise `60 + 14L`, power `10 + 3L`, ward `8 + 2L`; Calling and gear apply as percent |
| Hit formula | `raw = floor(skillPower * power / 100)`; `floor(raw * 100 / (100 + ward))`; variance 90 to 110 percent by keyed roll; a cashed mark adds 50 percent; final at least 1 |
| Loose End baseline | Tangle `floor(3.5 * hero basic hit)`, hit `8 + 3L`; bruiser x1.6 / x0.8, slippery x0.6 / x1.4, knotty x2.5 / x1.2, Snarl x8 / x1.3 |
| Focus | max 3, +1 each round; basic move and Guard cost 0; skills cost 1 to 3 |
| Guard | halves hits that round, +1 Focus |
| Frazzled and Rally | at 0 Poise; partner's Rally (Swift, 1 Focus) restores 30 percent |
| Tether | max 5; +1 when a hero cashes the partner's mark, +1 on a full untie, +1 on an In Sync vote; a Splice costs 3 and both heroes' actions |
| Round counts | untangling 3 to 5, knotty 6 to 8, Snarl 9 to 12 |
| Relay plan | up to 3 rounds and 1 Signal per exchange |
| Standing Orders | 3 rules plus a stance (Bold, Steady, Careful); a 4th rule at Bunkroom level 3 |
| Skills | 4 equipped; 3 known at level 1, then one at levels 3, 5, 7, 9 and 11 (v1 has 8 base skills per Calling; the schedule runs on to 19 when 12 exist); Path choice at 10 with a second Path skill at 20; Trait +1 at 5, 10, 15, 20, 25, 30 |
| Banked Assists | 1 per partner; 2 at Bunkroom level 2 |
| Off-path runs | unlimited (side errands, Tending, Far Lines); after 6 in a local day they pay full loot and half XP |
| Checks | `2d6 + Trait - difficulty(0..3)`: 6 or less setback (+1 Grit), 7 to 9 mixed, 10+ clean, 12+ flourish; lend a paw = 3d6 keep best 2 |
| Steps | 3 a day each, bank 9 (21 on the "weekends" pace) |
| Expedition map | 3 lanes by 9 rows; row 0 trailhead, row 4 Kettle stop, row 8 finale; one node per row |
| Chapter | 4 expeditions; the 4th ends at the Snarl and the tie-up. Chapter 0 is one short expedition; chapter 9 is two with no Snarl |
| Gear | 4 slots; one stat line and at most one trait; upgrade +1 to +5; +4, +5 and Storied recipes are two-key crafts |
| Ropewalk | 6 stations by 5 levels |
| Errands | 2 h, 4 h, 8 h; partner send-off +20 percent; nothing accrues past the duration |

---

## 3. Lineup

Sizes follow the brief (S 300–600, M 600–1500, L 1500–3000 lines). Priority 1 is what the first playable
chapter needs.

| # | id | Title | Kind | Pitch | Size | Pri | Deps |
|---|---|---|---|---|---|---|---|
| 1 | `rpg-engine` | Rules Engine | kit | Pure, integer-only, seeded rules: keyed dice, battle resolver, Standing Orders, checks, loot, maps, XP, and every content type. | L | 1 | — |
| 2 | `rpg-content` | Content Core | kit | Callings, skills, marks, Loose End families, items and recipes, plus the lazy pack loader and the content test suite. | L | 1 | `rpg-engine` |
| 3 | `rpg-save` | Campaign Save | kit | The one owner of shared campaign documents: migrations, hooks, idempotent transactions, courtesy seals, timers, and the adapters to rewards, notices, feed and stats. | L | 1 | `rpg-engine`, `rpg-content` |
| 4 | `rpg-art` | Hero and Gear Art | kit | Layered SVG Tenders in six Kin with poses and expressions, gear layers, and every icon the domain needs. | L | 1 | `rpg-engine` |
| 5 | `rpg-art-world` | World Art | kit | Loose Ends, Snarls, the cast, region backdrops, the world map of lit lines, and the Kettle stop scene. | L | 1 | `rpg-engine`, `rpg-art` |
| 6 | `rpg-ui` | Adventure UI Kit | kit | Shared presentational parts: bars, pips, cards, the dice tray, the sealed-pair panel, the scene frame and the domain's sounds. | M | 1 | `rpg-engine`, `rpg-art` |
| 7 | `rpg-pack-shallows` | Pack: The Shallows (chapters 0–3) | kit | Pebble Harbor, Greenhush, The Mutterings, Tin Whistle Cliffs: scenes, encounters, Snarls, camps, jobs. | L | 1 | `rpg-engine`, `rpg-content` |
| 8 | `rpg-pack-midwaters` | Pack: The Midwaters (chapters 4–6) | kit | Ledger Shoals, Emberglass Springs, The Becalm. | L | 2 | `rpg-engine`, `rpg-content` |
| 9 | `rpg-pack-deeps` | Pack: The Deeps (chapters 7–9) | kit | Winterline, Belowdecks, The First Mooring and the finale, plus Far Lines conditions. | L | 2 | `rpg-engine`, `rpg-content` |
| 10 | `rpg-hub` | The Gentle Latitudes (Adventure home) | feature | The map of lit lines, the next tiny thing, the Yarn so far, and the door to everything else. | M | 1 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui` |
| 11 | `rpg-hero` | Tenders (hero creation and sheet) | feature | Make your Tender, choose skills and a Path, write Standing Orders, pick Pair Knacks together. | L | 1 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-ui` |
| 12 | `rpg-expedition` | Expeditions (node map) | feature | Vote a route across a nine-row map, spend Steps, leave Waymarks, visit traders and caches. | L | 1 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui` |
| 13 | `rpg-battle` | Untanglings (co-op battles) | feature | Seal a plan, crack the shell, watch the round: marks, Knots, Splices, and Fray on the other end when needed. | L | 1 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui` |
| 14 | `rpg-story` | Scenes, Crossroads and Tie-ups | feature | The scene player: sealed votes, lend-a-paw dice, and the two-ended pull that lights a line. | L | 1 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui` |
| 15 | `rpg-campfire` | Kettle Stops (camp scenes) | feature | Camp actions that combine, banter in your heroes' voices, and one question from the Kettle for the two of you. | M | 1 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui` |
| 16 | `rpg-gear` | Kitbag and Workbench | feature | Equip, compare, gift with a note, break down, upgrade, and craft with two keys. | L | 1 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-ui` |
| 17 | `rpg-lodge` | The Ropewalk (shared base) | feature | Six stations the two of you build up, guests who move in, and errands with a send-off. | M | 2 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui` |
| 18 | `rpg-quests` | The Slate (Odd Jobs, errands for islanders, Tending, Far Lines) | feature | Small daily jobs that roll over, side stories, visits to islands you saved, and endless seeded expeditions. | M | 2 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui` |
| 19 | `rpg-chronicle` | The Yarn (chronicle and codex) | feature | Dabble's slightly wrong record of everything: recaps, scenes to re-read, the Splice Journal, Lost and Settled, your Kettle answers under named stars. | M | 2 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui` |
| 20 | `rpg-fishing` | Line Fishing | feature | A one-thumb tension game off any tied island; some fish only bite on bait your partner made. | M | 3 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-art-world`, `rpg-ui` |
| 21 | `rpg-galley` | Galley and Glasshouse | feature | Grow slow things, cook meals for the next expedition, and try a pot-luck where each adds a secret ingredient. | M | 3 | `rpg-engine`, `rpg-content`, `rpg-save`, `rpg-art`, `rpg-ui` |

Two-player model and solo behaviour of every feature:

| Feature | Together | Partner away |
|---|---|---|
| `rpg-hub` | Shared state; both see the same map, recap and next step | Fully usable; shows what you can do now and what is waiting for two |
| `rpg-hero` | Each owns a hero; Pair Knacks are a sealed joint pick; you can read the partner's sheet | Everything but the Knack pick; you can seal your Knack choice for later |
| `rpg-expedition` | Sealed route votes; shared position; Waymarks for each other | Your vote stands after 2 hours; nodes play with Fray; Steps pace you |
| `rpg-battle` | Live or Relay we-go rounds with a shared reveal | Echo tempo at full pace; Banked Assists; same XP and loot for both |
| `rpg-story` | Crossroads votes, lend-a-paw checks, two-ended pull | Ordinary scenes play at once; Together moments wait up to 24 h, then continue with Fray |
| `rpg-campfire` | Two camp actions that combine; Kettle answers reveal together | Take your camp action and seal your answer; nothing is lost if the partner passes |
| `rpg-gear` | Gifting, Twin gear, two-key crafts | All solo crafting; start a two-key craft and leave your half |
| `rpg-lodge` | Joint builds with plaques; guest list votes; send-offs | Contribute, send errands, visit guests |
| `rpg-quests` | Pair jobs done in any order; returns split between partners | Own Odd Jobs, Tending visits, Far Lines with Fray |
| `rpg-chronicle` | A shared record; legends written a line each | Read, re-read, add your line |
| `rpg-fishing` | Shared catch ledger; partner-made bait; live two-on-one-line when both are here | Full solo play, offline too |
| `rpg-galley` | Water each other's plots; pot-luck sealed pair | Plant, cook, pack supplies |

---

## 4. Shared concepts, state and owners

### 4.1 Who owns what

| Concept | Owner | Stored in |
|---|---|---|
| Dice, formulas, resolver, rule evaluator, generators, content types | `rpg-engine` | nothing (pure) |
| Core definitions and the pack registry | `rpg-content` | bundled data |
| Campaign (seed, versions, chapter, party XP, Sway, counters, settings) | `rpg-save` | `rpg-save.campaign/main` (CAS) |
| Heroes, Standing Orders, Banked Assists | `rpg-save` (screens in `rpg-hero`) | `rpg-save.heroes/{memberId}`, `.orders/{memberId}`, `.assists/{memberId}` |
| Item instances and materials | `rpg-save` (screens in `rpg-gear`) | `rpg-save.items/{uid}`, `.mats/{memberId}.{materialId}` (atomic increment) |
| Steps | `rpg-save` | `rpg-save.steps/{memberId}` |
| Expeditions (materialised map, position, supplies, Paws, Grit, Tether, buffs) | `rpg-save` (screens in `rpg-expedition`) | `rpg-save.expeditions/{id}` (CAS) |
| Runs: every playable thing (encounter, scene, camp, trader, cache) | `rpg-save` | `rpg-save.runs/{runId}` (CAS) |
| Courtesy seals (plans, votes, answers, picks) | `rpg-save` | `rpg-save.seals/{contextId}.{memberId}` |
| Story flags, quest states | `rpg-save` | `rpg-save.flags/{chapterId}` (merge), `.quests/{questId}` |
| Ropewalk stations and plaques | `rpg-save` (screens in `rpg-lodge`) | `rpg-save.stations/{stationId}`, `.plaques/{id}` |
| Timed tasks (errands, plots, waits) | `rpg-save` | `rpg-save.timers/{id}` (CAS on claim) |
| The Yarn (append-only) and codex discoveries | `rpg-save` (screens in `rpg-chronicle`) | `rpg-save.yarn/{timeSortableId}`, `.codex/{kind}.{id}` |
| Feature-local state (Waymarks, catch ledger, recipe book, plan drafts) | the feature | `<module-id>.*` |
| Hero look model and all drawing | `rpg-art`, `rpg-art-world` | nothing |

Size discipline: encounter state under 4 KB, hero under 1 KB, item under 300 B, expedition under 2 KB. A year
of play is a few hundred KB.

### 4.2 Save safety rules (all modules)

1. **Store choices and rolled values; derive everything else.** Level comes from XP; stats come from Calling,
   level, gear and Knacks. A balance patch changes every hero consistently with no migration.
2. **Materialise** loot rolls and expedition maps when they are created. Never regenerate them from a seed later.
3. **Content ids are forever.** Never rename or reuse. Retire with `deprecated` and `replacedBy`.
   `rpg-content/ids.lock.json` is append-only and tested.
4. Every document carries `v`. `rpg-save` migrates lazily on read, one small hop per version, then writes back
   with compare-and-set. Additive fields need no bump (`doc.field ?? default`).
5. **Newer-than-me guard:** if a document or `campaign.minClientV` is newer than this client, show "update to
   keep adventuring" and write nothing.
6. Every transaction is **idempotent** (keyed by run id or a caller key) and, after a failed compare-and-set,
   **re-reads and re-derives**. Never retry a stale write.
7. No engine code may call `Math.random`, `Date.now`, `Math.pow`, `Math.sin` or `Intl`. Time arrives as an
   integer argument. Every division is floored at once. Percentages are integers.

### 4.3 The run contract (how a node gets played)

```
rpg-expedition                rpg-save                         rpg-battle / rpg-story / rpg-campfire
  tap node ─────────────▶ rpg.openNode(expId, nodeId)
                           spends a Step unless both present
                           creates runs/{runId} with origin + returnTo
  navigate(rpgLinks.run(run)) ───────────────────────────────▶ plays the run from the run document
                                                               rpg.finishRun(runId, outcome)  (idempotent)
                           grants XP, loot, materials, Yarn entry,
                           reward keys, stats; advances the map
  ◀──────────────────────────────────────── navigate(run.returnTo)
```

The same contract serves side errands (`origin: { quest }`), Tending visits and Far Lines. A feature that
plays runs never needs to know where the run came from.

---

## 5. Kit APIs

Signatures are sketches for spec writers; each kit's spec makes them exact. Platform names follow
`docs/PLATFORM.md` once written; `@/core/rewards`, `@/core/notify`, `@/core/feed`, `@/core/days`,
`@/core/consent`, `@/core/keepsakes` and `@/core/registry` are the facades from the meta overview.

### 5.1 `rpg-engine` — `src/kits/rpg-engine/` (pure TypeScript, no React, no SDK)

```ts
export const ENGINE_V: number;
export type Id = string;                       // kebab-case, unique per kind, never reused
export type MemberId = string;
export type TraitId = 'brawn' | 'finesse' | 'wits' | 'heart';
export type MarkId = 'soaked' | 'warmed' | 'snagged' | 'dizzy' | 'listening' | 'lit';
export type CallingId = 'breakwater' | 'whipcord' | 'weatherhand' | 'kelpwright' | 'lightkeeper' | 'rigger';
export type Speed = 'swift' | 'steady' | 'slow';
export type Slot = 'tool' | 'garb' | 'charm' | 'memento';
export type Rarity = 0 | 1 | 2 | 3;            // common, fine, rare, storied
export type Tempo = 'live' | 'relay' | 'echo';
export type Tuning = 'gentler' | 'standard' | 'knottier';
export type NodeKind = 'untangle' | 'knotty' | 'scene' | 'camp' | 'trader' | 'cache' | 'snarl' | 'tieup';

// ---- keyed randomness (golden vectors in the tech research note) -------------
export function hash32(s: string): number;                               // hash32('otter') === 100818881
export function rollInt(seed: string, key: string, n: number): number;   // integer in [0, n)
export type RollPurpose = 'variance' | 'target' | 'intent' | 'loot' | 'trait' | 'map' | 'check' | 'timed' | 'pick';
export function rollKey(scope: string, id: string, round: number, actor: string, purpose: RollPurpose, n?: number): string;
export function stream(seed: string, name: string): () => number;        // mulberry32, for shuffles and maps
export function pickWeighted<T extends { weight: number }>(seed: string, key: string, entries: readonly T[]): T;

// ---- progression ------------------------------------------------------------
export const LEVEL_CAP = 30;
export function xpToNext(level: number): number;
export function levelFromXp(partyXp: number): { level: number; into: number; toNext: number };
export type Unlock = { level: number; kind: 'skill' | 'path' | 'trait' | 'knack' | 'capstone' };
export function unlocksBetween(fromLevel: number, toLevel: number): Unlock[];

export interface HeroLook { kin: Id; fur: Id; face: Id; ears: Id; tail: Id; markings?: Id;
  palette: { main: string; accent: string; trim: string } }
export interface HeroBuild {
  memberId: MemberId; name: string; calling: CallingId; origin: Id; temperaments: [Id, Id];
  look: HeroLook; traits: Record<TraitId, number>; skillIds: Id[] /* max 4 */; knownSkillIds: Id[];
  path?: Id; equip: Partial<Record<Slot, string /* item uid */>>;
}
export interface HeroStats { maxPoise: number; power: number; ward: number; traits: Record<TraitId, number> }
export function deriveStats(h: HeroBuild, level: number, gear: ItemInstance[], knacks: Id[], c: ContentIndex): HeroStats;

// ---- checks -----------------------------------------------------------------
export type CheckBand = 'setback' | 'mixed' | 'clean' | 'flourish';
export function rollCheck(i: { seed: string; key: string; trait: number; difficulty: 0 | 1 | 2 | 3;
  pawLent: boolean; gritSpent: 0 | 1 }): { dice: number[]; kept: [number, number]; total: number; band: CheckBand };
export function checkOdds(modifier: number, pawLent: boolean): Record<CheckBand, number>;   // percent, for the UI

// ---- rules shared by Standing Orders and Loose End behaviour ----------------
export type Cond =
  | { k: 'always' } | { k: 'selfPoiseBelow'; pct: number } | { k: 'partnerPoiseBelow'; pct: number }
  | { k: 'partnerFrazzled' } | { k: 'foeHasMark'; mark: MarkId } | { k: 'foeCountAtLeast'; n: number }
  | { k: 'focusAtLeast'; n: number } | { k: 'tetherAtLeast'; n: number } | { k: 'knotsShowing' }
  | { k: 'partnerSignal'; signal: Signal };
export type TargetRule = 'mostTangled' | 'leastTangled' | 'threatening' | 'markedForMe' | 'self' | 'partner' | 'sameAsPartner';
export interface Order { when: Cond; use: Id /* skill id, 'basic', 'guard', 'rally' */; target: TargetRule }
export interface StandingOrders { stance: 'bold' | 'steady' | 'careful'; rules: Order[] }
export function validateOrders(o: StandingOrders, hero: HeroBuild, maxRules: number, c: ContentIndex): string[];

// ---- battle -----------------------------------------------------------------
export type Signal = 'setting-up' | 'cover-me' | 'going-big' | 'your-call' | 'untying' | 'saving-up';
export interface Action { use: Id; targets: string[]; splice?: 'open' | 'finish'; assistOf?: MemberId }
export interface Unit {
  uid: string; side: 'hero' | 'foe'; defId: Id; level: number;
  hp: number; maxHp: number; cover: number; focus: number;
  marks: { id: MarkId; turns: number; by: string }[];
  statuses: { id: Id; turns: number; stacks: number; by: string }[];
  frazzled?: boolean; settled?: boolean;
}
export interface Knot { id: string; need: MarkId | 'any'; by?: 'a' | 'b' | 'either'; untied: boolean }
export interface BattleState {
  round: number; units: Unit[];                 // heroes first, stable order
  tether: number; knots: Knot[]; windUp?: { foe: string; lands: number; effectId: Id };
  weather?: Id; flags: string[]; outcome?: 'settled' | 'regroup' | 'withdrew';
}
export type BattleEvent =
  | { t: 'act'; uid: string; use: Id; speed: Speed; byRule?: number }
  | { t: 'hit'; src: string; dst: string; amount: number; cashed?: MarkId }
  | { t: 'steady'; src: string; dst: string; amount: number }
  | { t: 'mark'; dst: string; id: MarkId; op: 'add' | 'cash' | 'fade' }
  | { t: 'status'; dst: string; id: Id; op: 'add' | 'tick' | 'end' }
  | { t: 'tether'; delta: number; why: 'cash' | 'untie' | 'insync' | 'skill' | 'spent' }
  | { t: 'knot'; id: string; op: 'show' | 'untie' } | { t: 'stagger'; uid: string }
  | { t: 'splice'; opener: string; finisher: string; openId: Id; finishId: Id }
  | { t: 'frazzle'; uid: string } | { t: 'rally'; uid: string } | { t: 'settle'; uid: string }
  | { t: 'say'; uid: string; lineId: Id } | { t: 'end'; outcome: BattleState['outcome'] };

export interface PartySnapshot { level: number; heroes: { build: HeroBuild; stats: HeroStats; uid: string }[];
  tether: number; tuning: Tuning; buffs: Id[] }
export function startBattle(def: EncounterDef, party: PartySnapshot, c: ContentIndex, seedKey: string): BattleState;
export function foeIntents(s: BattleState, c: ContentIndex, seedKey: string, rounds: 1 | 2 | 3): FoeIntent[][];
export function legalActions(s: BattleState, heroUid: string, c: ContentIndex): ActionOption[];
export function previewAction(s: BattleState, heroUid: string, a: Action, c: ContentIndex): ActionPreview;
export function resolveRound(s: BattleState, plans: Record<string /* hero uid */, Action>,
  c: ContentIndex, seedKey: string): { state: BattleState; events: BattleEvent[] };
export function resolveVolley(s: BattleState, plans: Record<string, Action[]>,
  c: ContentIndex, seedKey: string): { state: BattleState; events: BattleEvent[]; rounds: number };
export function echoAction(s: BattleState, heroUid: string, o: StandingOrders,
  c: ContentIndex, seedKey: string): { action: Action; ruleIndex: number | null };
export function spliceOf(opener: CallingId, finisher: CallingId, c: ContentIndex): { open: SpliceHalfDef; finish: SpliceHalfDef; name: string };
export function stateHash(s: BattleState): string;

// ---- loot, maps, timed tasks, recap ----------------------------------------
export interface ItemInstance { v: number; uid: string; baseId: Id; ilvl: number; rarity: Rarity; plus: 0 | 1 | 2 | 3 | 4 | 5;
  stat: { id: 'poise' | 'power' | 'ward'; value: number }; traitId?: Id; twinOf?: string;
  ownerId: MemberId; foundBy: MemberId; foundAt: number; giftedBy?: MemberId; note?: string; craftedBy?: MemberId[] }
export function rollLoot(i: { tableId: Id; level: number; heroes: HeroBuild[]; pity: Record<string, number>;
  seed: string; key: string }, c: ContentIndex): { drops: Record<MemberId, Drop[]>; pity: Record<string, number> };

export interface MapNode { id: string; row: number; lane: 0 | 1 | 2; kind: NodeKind; defId?: Id; next: string[]; tags?: string[] }
export interface ExpeditionMap { genV: number; nodes: MapNode[]; start: string[]; finale: string }
export function generateExpedition(i: { seed: string; chapterId: Id; index: number; kind: 'story' | 'far' | 'short';
  rules: RegionRules; chartLevel: number }, c: ContentIndex): ExpeditionMap;      // validated, falls back to a hand-made layout
export function validateMap(m: ExpeditionMap): string[];

export interface TimedTask { kind: Id; startedAt: number; durationMs: number; seedKey: string; payload: unknown; sendOff?: boolean }
export function resolveTimed(t: TimedTask, nowMs: number, c: ContentIndex): { done: boolean; rewards?: Bundle };

export interface YarnEntry { id: string; at: number; by: MemberId | 'both' | 'fray'; kind: Id; chapterId: Id; data: Record<string, string | number> }
export function recap(entries: YarnEntry[], since: number, forMember: MemberId): { lines: string[]; highlights: YarnEntry[] };

// ---- content types (the engine imports no content; everything arrives through ContentIndex) ------
export type Effect =
  | { op: 'hit'; power: number; hits?: number }            // lowers Tangle (heroes) or Poise (Loose Ends)
  | { op: 'steady'; power: number } | { op: 'cover'; power: number; turns: number }
  | { op: 'mark'; mark: MarkId; turns: number }
  | { op: 'cash'; mark: MarkId; bonusPct: number; then?: Effect[] }
  | { op: 'status'; id: Id; turns: number } | { op: 'cleanse'; tag: string }
  | { op: 'focus'; amount: number } | { op: 'tether'; amount: number } | { op: 'untie'; n: number }
  | { op: 'redirect' } | { op: 'decoy' } | { op: 'delay'; rounds: 1 }
  | { op: 'if'; cond: Cond; then: Effect[]; else?: Effect[] };               // FROZEN at 16 ops for v1
export type Behavior =                                                        // Loose End family signatures
  | 'repeat-lock' | 'flees-unless-cornered' | 'mimic' | 'weather' | 'cling' | 'dawdle' | 'adapts' | 'fuse';
export interface SkillDef { id: Id; name: string; desc: string; icon: Id; calling: CallingId; unlock: number; path?: Id;
  cost: 0 | 1 | 2 | 3; speed: Speed; target: 'foe' | 'allFoes' | 'partner' | 'self' | 'party'; effects: Effect[]; lineIds?: Id[] }
export interface SpliceHalfDef { id: Id; calling: CallingId; half: 'open' | 'finish'; nameFragment: string; effects: Effect[] }
export interface LooseEndDef { id: Id; name: string; family: Id; tier: 1 | 2 | 3 | 4; archetype: 'plain' | 'bruiser' | 'slippery' | 'knotty';
  behaviors: Behavior[]; ai: Order[]; becomes: Id /* what it turns into when settled */; lootTableId: Id; art: Id }
export interface SnarlDef { id: Id; name: string; chapterId: Id; phases: { belowPct: number; ai: Order[]; knots: KnotPattern; sayLineId?: Id }[];
  center: Id; pull: PullDef; art: Id }
export interface EncounterDef { id: Id; level: number; foes: Id[]; snarl?: Id; band: { settledPct: [number, number]; rounds: [number, number] } }
// also exported: CallingDef, OriginDef, TemperamentDef, KnackDef, ItemBaseDef, ItemTraitDef, MaterialDef, RecipeDef,
// LootTableDef, RegionDef, RegionRules, ChapterDef, SceneDef (beats below), CampDef, KettlePromptDef, OddJobDef,
// QuestDef, NpcDef, ErrandDef, ConditionDef, CorePack, ChapterPack.

export type Beat =
  | { k: 'line'; who: Id; text: string; if?: FlagCond[] }
  | { k: 'banter'; setId: Id }                                   // picked by the heroes' temperaments
  | { k: 'choice'; lead: 'alternate' | 'either'; options: Option[] }
  | { k: 'crossroads'; options: Option[]; together: boolean }
  | { k: 'check'; trait: TraitId; difficulty: 0 | 1 | 2 | 3; setback: Id; mixed: Id; clean: Id; flourish?: Id; sealed?: boolean }
  | { k: 'spotlight'; trait: TraitId; atLeast: number; text: string }
  | { k: 'pull'; pullId: Id } | { k: 'toast' } | { k: 'name'; what: 'star' | 'legend' | 'guest-room' }
  | { k: 'pick'; listId: Id } | { k: 'unsaid' } | { k: 'give'; bundle: Bundle } | { k: 'goto'; to: Id };

export interface ContentIndex {
  contentV: number;
  calling(id: CallingId): CallingDef; skill(id: Id): SkillDef; looseEnd(id: Id): LooseEndDef; snarl(id: Id): SnarlDef;
  encounter(id: Id): EncounterDef; item(id: Id): ItemBaseDef; recipe(id: Id): RecipeDef; scene(id: Id): SceneDef;
  chapter(id: Id): ChapterDef; region(id: Id): RegionDef; has(kind: string, id: Id): boolean; all<K extends string>(kind: K): unknown[];
}
export function buildIndex(core: CorePack, chapters: ChapterPack[]): ContentIndex;
export const fixtures: { index: ContentIndex; party: PartySnapshot; battle: BattleState };   // for features and tests
```

Tests the engine must ship: golden replays that report the first divergent round, a twin-run test, invariants
under random legal plans (`0 <= hp <= maxHp`, integers only, JSON round-trip identity, every battle ends), the
"hits to Frazzle a hero stays between 6 and 9 at every level" curve check, and the mark matrix check.

### 5.2 `rpg-content` — `src/kits/rpg-content/`

```ts
export const CONTENT_V: number;
export const manifest: { chapters: { id: Id; index: number; title: string; regionId: Id; packId: string; available: boolean }[] };
export function loadCore(): Promise<CorePack>;                    // Callings, skills, marks, families, items, recipes ...
export function loadChapter(chapterId: Id): Promise<ChapterPack>; // lazy chunk; cached for offline by the service worker
export function hasChapter(chapterId: Id): boolean;               // false until that pack is built
export function useContent(chapterIds?: Id[]): { index: ContentIndex | null; status: 'loading' | 'ready' | 'missing' };
export function definePack(p: ChapterPackInput): ChapterPack;     // fills defaults; packs call this
export function definePrompts(p: KettlePromptDef[]): KettlePromptDef[];
export const CORE_IDS: { skills: readonly Id[]; marks: readonly MarkId[]; families: readonly Id[]; materials: readonly Id[]; npcs: readonly Id[] };

// test-only entry point (never imported at runtime): 'rpg-content/testing'
export function validateAll(o: { core: CorePack; chapters: ChapterPack[]; artIds: readonly Id[] }): { path: string; rule: string; message: string }[];
export function balanceGate(o: { index: ContentIndex; seeds: number }): { encounterId: Id; settledPct: number; medianRounds: number; ok: boolean }[];
export function lintText(s: string): string[];                    // length limits, deny-list, inclusive-language rules
```

Pack contract: each pack kit is `src/kits/rpg-pack-<name>/index.ts` exporting `default: ChapterPack[]`. The
registry discovers packs with `import.meta.glob('../rpg-pack-*/index.ts')` (lazy; this one cross-folder glob
is the documented exception to the import rule, so that packs can be built after the core without anyone
editing `rpg-content`). Packs import only types from `rpg-engine` and helpers and core id constants from
`rpg-content`. They refer to art by id; the content test checks every id against the art kits' `ART_IDS`.

### 5.3 `rpg-save` — `src/kits/rpg-save/`

```ts
export const SAVE_V: number;
export const COLLECTIONS: { campaign: 'rpg-save.campaign'; heroes: 'rpg-save.heroes'; orders: 'rpg-save.orders';
  assists: 'rpg-save.assists'; items: 'rpg-save.items'; mats: 'rpg-save.mats'; steps: 'rpg-save.steps';
  expeditions: 'rpg-save.expeditions'; runs: 'rpg-save.runs'; seals: 'rpg-save.seals'; flags: 'rpg-save.flags';
  quests: 'rpg-save.quests'; stations: 'rpg-save.stations'; plaques: 'rpg-save.plaques'; timers: 'rpg-save.timers';
  yarn: 'rpg-save.yarn'; codex: 'rpg-save.codex' };

export interface Campaign { v: number; seed: string; engineV: number; contentV: number; minClientV: number;
  chapterId: Id; phase: 'prologue' | 'chapter' | 'tending'; partyXp: number; knacks: Id[];
  swayHeldBy: MemberId | null; pity: Record<string, number>; linesTied: Id[]; stars: { id: string; name: string; chapterId: Id }[];
  settings: { pace: 'daily' | 'weekends'; tuning: Tuning; openTable: boolean; dontWaitFor: MemberId[] } }
export interface RunDoc { v: number; id: string; kind: NodeKind; defId: Id; level: number; seedKey: string;
  origin: { expeditionId: string; nodeId: string } | { questId: Id } | { free: true }; returnTo: string;
  status: 'open' | 'done'; together: boolean; openedBy: MemberId; openedAt: number; waitUntil?: number;
  battle?: { engineV: number; round: number; phase: 'plan' | 'done'; state: BattleState; lastEvents: BattleEvent[];
             resolvedBy: MemberId; tempo: Tempo; real: MemberId[] /* who sealed a real plan at least once */ };
  scene?: { at: Id; history: { beat: Id; pick?: Id; band?: CheckBand; by: MemberId | 'both' }[] };
  outcome?: { result: string; bundleKey: string } }

// ---- hooks -----------------------------------------------------------------
export function useCampaign(): { campaign: Campaign | null; status: 'loading' | 'none' | 'ready' | 'needs-update' };
export function useParty(): { level: number; xp: { into: number; toNext: number }; me?: HeroBuild; partner?: HeroBuild;
  stats(memberId: MemberId): HeroStats | undefined; partnerHere: boolean; partnerAshore: boolean };
export function useItems(f?: { ownerId?: MemberId; slot?: Slot }): ItemInstance[];
export function useMaterials(memberId?: MemberId): Record<Id, number>;
export function useSteps(): { banked: number; cap: number; freeNow: boolean /* both present */ };
export function useExpedition(id?: string): ExpeditionDoc | undefined;      // default: the active one
export function useRun(runId: string): RunDoc | undefined;
export function useStations(): Record<StationId, { level: number; progress: Record<Id, number> }>;
export function useTimers(kind?: Id): TimerDoc[];
export function useFlags(chapterId: Id): Record<string, number>;
export function useYarn(o?: { chapterId?: Id; limit?: number; since?: number }): YarnEntry[];
export function useCodex(kind: 'splice' | 'looseEnd' | 'recipe' | 'fish' | 'legend'): Record<Id, { firstAt: number; by: MemberId | 'both'; count: number }>;

// ---- courtesy seals ---------------------------------------------------------
export interface SealedPair<T> { mine?: { payload: T; locked: boolean }; theirsLocked: boolean;
  theirs?: T;                              // defined only when both are locked (or openTable for plans)
  bothLocked: boolean; draft(p: T): void; lock(p: T): Promise<void>; unlock(): Promise<void> /* until both locked */ }
export function useSealedPair<T>(contextId: string, o?: { open?: boolean; strict?: boolean }): SealedPair<T>;

// ---- the battle driver (keeps the resolve loop out of the battle screen) ----
export function useBattleDriver(runId: string): {
  run: RunDoc | undefined; tempo: Tempo; plan: SealedPair<{ actions: Action[]; signal?: Signal }>;
  continueWithFray(): Promise<void>;       // seals a plan from the partner's Standing Orders, flagged byFray
  bankAssist(skillId: Id): Promise<void>; eventsToPlay: BattleEvent[]; ackPlayed(round: number): void };

// ---- transactions (all idempotent; compare-and-set with re-read) ------------
export const rpg: {
  createCampaign(): Promise<void>; createHero(b: HeroBuild): Promise<void>; updateHero(patch: Partial<HeroBuild>): Promise<void>;
  setOrders(o: StandingOrders): Promise<void>; setSettings(p: Partial<Campaign['settings']>): Promise<void>;
  startExpedition(i: { chapterId: Id; index: number; kind: 'story' | 'far' | 'short' }): Promise<string>;
  openNode(expeditionId: string, nodeId: string): Promise<{ runId: string } | { blocked: 'steps' | 'vote' | 'waiting' }>;
  openRun(i: { kind: NodeKind; defId: Id; origin: RunDoc['origin']; returnTo: string; together?: boolean }): Promise<string>;
  finishRun(runId: string, outcome: { result: string; bundle: Bundle }): Promise<GrantReceipt>;
  grant(bundle: Bundle, key: string): Promise<GrantReceipt>;          // XP, items, materials, flags, codex, Yarn
  spendMaterials(cost: Record<Id, number>, key: string): Promise<boolean>;
  equip(slot: Slot, uid: string | null): Promise<void>; gift(uid: string, note?: string): Promise<void>;
  breakDown(uid: string): Promise<Bundle>; upgrade(uid: string): Promise<boolean>;
  startTimer(t: Omit<TimedTask, 'startedAt'> & { id?: string }): Promise<string>; sendOff(timerId: string): Promise<void>;
  claimTimer(timerId: string): Promise<Bundle | null>;                 // first phone to open it claims for both
  contribute(stationId: StationId, part: { shells?: number; mats?: Record<Id, number> }): Promise<void>;
  setFlag(chapterId: Id, flag: string, n?: number): Promise<void>; questStep(questId: Id, stepId: Id): Promise<void>;
  tieLine(chapterId: Id): Promise<void>; nameStar(chapterId: Id, name: string): Promise<void>;
  passSway(to: MemberId | null): Promise<void>; say(entry: Omit<YarnEntry, 'id' | 'at'>): Promise<void>;
};

// ---- platform adapters: the only place the domain calls rewards, notices, feed and stats -------
export const rpgMoments: {
  nodeDone(runId: string, moduleId: string): Promise<RewardReceipt>;          // rewards.grant('quest.scene') + stampDay('quest')
  jointAct(pairId: string, moduleId: string): Promise<RewardReceipt>;         // rewards.pairHalf('pair.play')
  milestone(id: 'chapter' | 'finale' | 'level' | 'splice-book', n?: number): Promise<void>;
  waiting(kind: 'plan' | 'vote' | 'together' | 'two-key' | 'kettle', runId: string, link: string): Promise<void>;  // cls 'turn', one per tag
  resolved(runId: string): Promise<void>;                                     // notify.resolve
  tell(kind: 'gift' | 'waymark' | 'errand-back' | 'flag-up', o: { link: string; line: string }): Promise<void>;
  post(kind: string, line: string, o?: { weight?: 1 | 2 | 3; dedupeKey?: string; link?: string }): Promise<void>;
  bump(stat: string, n?: number): void;
};
export const rpgLinks: { hub(): string; hero(m?: MemberId, tab?: string): string; expedition(id?: string): string;
  run(r: Pick<RunDoc, 'id' | 'kind'>): string; gear(uid?: string): string; lodge(station?: StationId): string;
  slate(): string; yarn(entryId?: string): string; fishing(): string; galley(): string };
export function migrate<T>(collection: keyof typeof COLLECTIONS, doc: unknown): T;
```

### 5.4 `rpg-art` — `src/kits/rpg-art/`

```tsx
export const KIN: { id: Id; name: string; ears: Id[]; tails: Id[]; faces: Id[] }[];   // otter, hare, stoat, heron, seal, newt
export const FUR_PALETTES: { id: Id; main: string; accent: string; trim: string }[];
export function lookFromIdentity(member: { color: string }, seed: string): HeroLook;  // "start from my colours"
export function randomLook(seed: string): HeroLook;
export type Pose = 'idle' | 'ready' | 'act' | 'guard' | 'cheer' | 'frazzled' | 'sit' | 'pull' | 'wave';
export type Expression = 'calm' | 'grin' | 'oops' | 'determined' | 'sleepy' | 'touched';

export function HeroFigure(p: { look: HeroLook; gearArt?: Id[]; pose?: Pose; expression?: Expression;
  size?: number; facing?: 'left' | 'right'; aura?: MarkId | 'tether'; title?: string }): JSX.Element;
export function HeroPortrait(p: { look: HeroLook; size?: number; ring?: string; expression?: Expression }): JSX.Element;
export function HeroPair(p: { a: HeroLook; b: HeroLook; scene: 'side-by-side' | 'high-paw' | 'pulling' | 'one-holds'; size?: number }): JSX.Element;
export function ItemIcon(p: { baseId: Id; rarity?: Rarity; plus?: number; twin?: boolean; size?: number }): JSX.Element;
export function SkillIcon(p: { id: Id; size?: number }): JSX.Element;
export function MarkIcon(p: { mark: MarkId; size?: number }): JSX.Element;      // shape and colour, never colour alone
export function CallingCrest(p: { calling: CallingId; size?: number }): JSX.Element;
export function MaterialIcon(p: { id: Id; size?: number }): JSX.Element;
export function NodeGlyph(p: { kind: NodeKind; state: 'ahead' | 'next' | 'here' | 'done'; size?: number }): JSX.Element;
export function Fx(p: { kind: 'splash' | 'glow' | 'spark' | 'knot-undo' | 'line-light' | 'shell-crack' | 'confetti'; at?: [number, number]; onDone?(): void }): JSX.Element;
export function heroBitmap(look: HeroLook, gearArt: Id[], px: number): Promise<ImageBitmap>;   // cached, for long lists
export const ART_IDS: readonly Id[];
```

Layer order (back to front): cape-back, tool-back, tail, body, garb, arm-back, head, face, hat-back, ears,
hat-front, arm-front, tool-front, fx. One 64 by 64 viewBox, shapes as shared path strings, recolour through
CSS custom properties, gradient ids from `useId`. Every figure takes a `title` for screen readers.

### 5.5 `rpg-art-world` — `src/kits/rpg-art-world/`

```tsx
export function LooseEnd(p: { defId: Id; family: Id; tier: 1 | 2 | 3 | 4; mood: 'tangled' | 'wary' | 'winding-up' | 'settling' | 'settled';
  marks?: MarkId[]; size?: number }): JSX.Element;
export function SnarlFigure(p: { snarlId: Id; phase: number; knots: { need: MarkId | 'any'; untied: boolean }[]; staggered?: boolean; size?: number }): JSX.Element;
export function NpcPortrait(p: { npcId: Id; expression?: 'plain' | 'pleased' | 'huffy' | 'moved'; size?: number }): JSX.Element;
export function RegionBackdrop(p: { regionId: Id; variant: 'map' | 'battle' | 'scene' | 'camp'; weather?: Id }): JSX.Element;
export function WorldMap(p: { islands: { regionId: Id; state: 'far' | 'reachable' | 'current' | 'tied'; flag?: boolean }[];
  lines: { from: Id; to: Id; tied: boolean; justLit?: boolean }[]; stars: { name: string; x: number; y: number }[];
  onIsland?(regionId: Id): void }): JSX.Element;
export function CampScene(p: { regionId: Id; a: HeroLook; b?: HeroLook; guests?: Id[]; kettle: 'cold' | 'warming' | 'whistling'; frayHolds?: boolean }): JSX.Element;
export function FrayMascot(p: { mood: 'bouncy' | 'holding' | 'tangled' | 'proud' | 'asleep'; size?: number }): JSX.Element;
export function RopewalkScene(p: { stations: Record<string, number>; guests: Id[]; onStation?(id: string): void }): JSX.Element;
export const REGION_PALETTES: Record<Id, { a: string; b: string; c: string; amber: string; motif: Id }>;
export const WORLD_ART_IDS: readonly Id[];
```

Eight Loose End base shapes (squiggle, object on legs, speech bubble, cloud, dome, spiral, rings, box), each
with four tiers made by one added mark and a palette shift. Snarls are built from repeated family shapes around
a visible centre object. Each region is three flat colours plus the shared amber and one repeating motif.

### 5.6 `rpg-ui` — `src/kits/rpg-ui/` (presentational: props in, callbacks out)

```tsx
export function RpgScreen(p: { title: string; back?: string; steps?: { banked: number; freeNow: boolean }; regionId?: Id; children: ReactNode }): JSX.Element;
export function PoiseBar(p: { value: number; max: number; cover?: number; frazzled?: boolean }): JSX.Element;
export function TangleBar(p: { value: number; max: number; settled?: boolean }): JSX.Element;
export function FocusPips(p: { value: number; preview?: number }): JSX.Element;
export function TetherMeter(p: { value: number; pulse?: boolean }): JSX.Element;
export function MarkChip(p: { mark: MarkId; turns?: number; mine?: boolean; cashableByMe?: boolean }): JSX.Element;
export function SpeedTag(p: { speed: Speed }): JSX.Element;
export function SignalPicker(p: { value?: Signal; onPick(s: Signal): void }): JSX.Element;
export function HeroCard(p: { build: HeroBuild; stats: HeroStats; level: number; compact?: boolean; onPress?(): void }): JSX.Element;
export function SkillCard(p: { skill: SkillDef; affordable?: boolean; selected?: boolean; preview?: string; onPress?(): void }): JSX.Element;
export function ItemCard(p: { item: ItemInstance; base: ItemBaseDef; compareTo?: ItemInstance; onPress?(): void }): JSX.Element;
export function RewardSummary(p: { bundle: Bundle; receipt?: RewardReceipt; forBoth?: boolean; onDone(): void }): JSX.Element;
export function DiceTray(p: { dice: number[]; kept: [number, number]; modifier: number; band: CheckBand; onSettled?(): void }): JSX.Element;
export function OddsHint(p: { odds: Record<CheckBand, number> }): JSX.Element;
export function SealedPairPanel(p: { state: 'draft' | 'mine-sealed' | 'theirs-sealed' | 'both'; partnerName: string;
  mine?: ReactNode; theirs?: ReactNode; onSeal?(): void; onUnseal?(): void; revealStyle?: 'shell' | 'kettle' | 'envelope' }): JSX.Element;
export function SceneFrame(p: { regionId: Id; speaker?: { npcId?: Id; hero?: HeroLook; name: string }; text: string;
  choices?: { id: Id; label: string; tag?: string; disabled?: boolean }[]; onChoice?(id: Id): void; onNext?(): void }): JSX.Element;
export function FrayBanner(p: { heroName: string; rule?: string }): JSX.Element;       // "Fray is holding Mo's end"
export function TogetherCard(p: { what: string; waitUntil?: number; onContinueWithFray?(): void; onElsewhere(): void }): JSX.Element;
export const rpgSfx: { reveal(): void; hit(): void; mark(): void; cash(): void; knot(): void; settle(): void;
  splice(): void; dice(): void; levelUp(): void; kettle(): void; lineLit(): void };     // synthesized via the Game kit
export function fmt(template: string, v: Record<string, string | number>): string;     // name-safe, pronoun-free templating
```

---

## 6. How it all connects

### 6.1 The loop

```
 rpg-hero ──builds──▶ heroes, orders ─┐
                                      ▼
 rpg-hub ──▶ rpg-expedition ──openNode──▶ run ──▶ rpg-battle   (untangle, knotty, snarl)
   ▲              ▲   ▲                       ├──▶ rpg-story    (scene, crossroads, check, tieup)
   │              │   └── trader, cache       └──▶ rpg-campfire (Kettle stop)
   │              │                                   │
   │              └────────── finishRun: XP, loot, materials, Yarn, map advance ◀──┘
   │
   ├──▶ rpg-gear      loot in, gear and brews out          ├──▶ rpg-lodge   stations raise caps everywhere
   ├──▶ rpg-quests    Odd Jobs, side errands, Tending,     ├──▶ rpg-fishing ─┐ ingredients
   │                  Far Lines (all open runs)            └──▶ rpg-galley ◀─┘ meals and supplies for expeditions
   └──▶ rpg-chronicle reads the Yarn and the codex
```

What each Ropewalk station changes elsewhere (read through `useStations()`):

| Station | Effect per level | Read by |
|---|---|---|
| Workbench | higher upgrade steps and recipe tiers | `rpg-gear` |
| Galley | more meal slots and recipe tiers | `rpg-galley`, `rpg-expedition` (meal buff) |
| Chart Table | node kinds revealed further up the map | `rpg-expedition` |
| Glasshouse | more plots, rarer seeds | `rpg-galley` |
| Bunkroom | level 2: a second Banked Assist; level 3: a 4th Standing Order; level 4: a second errand slot | `rpg-hero`, `rpg-battle`, `rpg-lodge` |
| Hearth | scene replays, legend pages, guest rooms | `rpg-chronicle`, `rpg-campfire` |

If `rpg-lodge` is not built yet, every station reads as level 1 and everything still works.

### 6.2 Fairness rules (every module)

1. Any node that is not a Together moment can be played at once with Fray.
2. Fray fights at full stats, can finish a Splice but not start one, and can trigger Banked Assists.
3. Both heroes always get the same XP. Loot is rolled for the absent hero too and waits in their Kitbag.
4. Pearls only come from genuinely joint acts, through `rpgMoments.jointAct`: both sealed real plans in one
   encounter, an In Sync vote, both Kettle answers, a two-key craft, a two-ended pull. A pair pays when the
   second half lands, on any later day.
5. Nothing decays. No streaks, no expiring rewards.
6. No screen or notice says how long a partner has been away, or what they have not done.
7. No answer is scored or compared. No check or vote can lock main-story content for good.

### 6.3 Platform services

| Service | How the Adventure uses it |
|---|---|
| Synced documents | Everything in section 4.1. Compare-and-set for the campaign, expeditions, runs, timers and station builds. Atomic increment for materials, codex counts and party XP. Private documents only for Deep Coals answers and the optional "unsaid" beat. |
| Realtime channel and presence | Garnish only: "sealed" pulses, target hovers, emotes, the live two-ended pull and live fishing. Nothing on the channel changes state. Presence reports "in the Adventure" and nothing finer; a run-scoped channel tells a battle that both are in it. |
| Rewards (`@/core/rewards`) | Keys, never amounts. `quest.scene` per finished run on the player's own client; `pair.play` halves for joint acts; `first.try` per feature; `milestone.rpg.*` for chapters tied, the finale and level 10 / 20 / 30. `rewards.spend` (Shells) at the trader and on station builds. Pearls are never spent here. |
| Days (`@/core/days`) | `stampDay('quest', moduleId)` on a finished run. `localDay` for Steps and Odd Jobs. `useAshore(partner)` so Together moments do not wait for someone who has said they are away. No breakable counter anywhere. |
| Notices (`@/core/notify`) | Class `turn`, one per run tag, resolved when acted on: plan sealed and waiting, vote waiting, Together moment ready, two-key half waiting, Kettle answer sealed. Class `partner`: a gift with a note, a Waymark. Class `app` (digest): errands back, a Tending flag. Copy is an invitation, never a debt. |
| Feed (`@/core/feed`) | Hero created; chapter tied (weight 3); Snarl settled; first use of a new Splice (merged per day); party level 5, 10, 15, 20, 25, 30; station built; star named; Twin gear completed; festival toast. Ordinary nodes do not post. |
| Stats | "We" counters only: `rpg.nodes`, `rpg.settled`, `rpg.together`, `rpg.splices`, `rpg.insync`, `rpg.flourishes`, `rpg.chapters`, `rpg.kettle`, `rpg.fish`, `rpg.meals`. No head-to-head records. |
| Keepsakes (`@/core/keepsakes`) | Keystones from the counters above; sets for the Splice Journal, Lost and Settled and the catch ledger; a `KeepsakeCard` per chapter tied (date, both hero names, the star's name, one line each). |
| Consent (`@/core/consent`) | Mutual switches `custom.rpg.deep-coals`, `custom.rpg.open-table`, `custom.rpg.knottier`. Gentler tuning needs only one partner to ask and never reduces story or loot. |
| Registry (`@/core/registry`) | `rpg-hub` is the Adventure tab's main screen and the only module that supplies a `todayItem` ("2 Steps ready", "your half of a plan is waiting") and a `homeCard` (the Yarn so far). `rpg-fishing` and `rpg-galley` are also listed. See open question 1 for the rest. |
| Core kits | UI kit everywhere. Game kit for sound, haptics, particles and the fishing canvas loop (the engine's own keyed dice replace the Game kit's random numbers inside rules). Live kit only for the ready check and countdown of the live pull. Match kit is not used: turns are simultaneous, not alternating. |

### 6.4 Boundaries with other domains

| Topic | Owner | The Adventure's side |
|---|---|---|
| The otters' own timed trips, souvenirs, Cove decor | Cove | Heroes are separate characters; the Ropewalk has stations and guests, not furniture. |
| Short self-contained branching stories | Party | Our scenes are 60 to 120 seconds inside a campaign; no standalone story shelf. |
| Daily question, love notes, memories | Together | The Kettle only asks at Kettle stops and festivals. "Talk it over" deep-links to chat. Chapter keepsakes go through `@/core/keepsakes`. |
| Currencies, caps, push, home dashboard | meta | We request keys and supply one today item and one home card. |

---

## 7. Recommended build order

| Wave | Modules | Notes |
|---|---|---|
| 0 | `rpg-engine`, `rpg-art`, `rpg-content` | The engine publishes `types.ts` and `fixtures` first, so everyone else compiles against them within minutes. `rpg-content` publishes the loader and one fixture chapter before the full core. |
| 1 | `rpg-save`, `rpg-ui`, `rpg-art-world`, `rpg-pack-shallows` | `rpg-save` publishes hook and transaction signatures first, backed by an in-memory fake store for tests. |
| 2 | `rpg-hub`, `rpg-hero`, `rpg-expedition`, `rpg-battle`, `rpg-story`, `rpg-campfire`, `rpg-gear` | All seven in parallel; they meet only at the run contract. |
| 3 | `rpg-lodge`, `rpg-quests`, `rpg-chronicle`, `rpg-pack-midwaters`, `rpg-pack-deeps` | |
| 4 | `rpg-fishing`, `rpg-galley` | |

First vertical slice to prove on two phones: **chapter 0, "Two Ends"**. Both partners make a Tender; one short
expedition; an untangling played Live, one in Relay and one with Fray; a Crossroads; a Kettle stop; the Harbor
Knot; the two-ended pull; the first line lights on the map.

Tests that must be in the default test command from day one: engine golden replays and the twin-run test,
the content suite (shape, ids, references, text lint, 1,000 map seeds per region), the Monte-Carlo balance
gate, save migration fixtures, and the resolve loop against the fake store with two simulated clients.

---

## 8. Naming and tone

- **Voice.** Seaside warmth with dry maritime-bureaucracy humour. Heroic means showing up. Three registers:
  Dabble's Yarn (earnest, slightly wrong), official forms ("Form 7-C: Notice of Intent to Be Brave, two
  signatures required"), and item text (dry understatement). Dialogue in emotional scenes stays plain.
- **Where jokes go.** Quest titles, item text, codex entries, Loose End names, loading lines, the Yarn. Never
  at a partner's expense; no sarcasm aimed at the player; no pop-culture references; no "nagging spouse" humour.
- **Verbs of care and ropework.** Tug, Soothe, Listen, Coax, Hitch, Whip, Belay, Splice. Never kill, slay,
  destroy, defeat, die, dead, attack, weapon, damage in player-facing copy. Loose Ends are settled; heroes get
  Frazzled; a lost fight is "regrouping at the Kettle".
- **Places:** two plain words (Pebble Harbor, Ledger Shoals) or "The" plus an ordinary word used oddly (The
  Becalm). **People:** a garden plant or weather first name, a boat-part or ropework surname (Marigold Bilge,
  Sorrel Quay). **Loose Ends:** idioms made literal (Odd Sock, Cold Snap, Old Habit). **Snarls:** "The" plus
  the plain name of the problem (The Rut). **Gear:** modest and specific (Second-Best Oar, Scarf of Reasonable
  Warmth). No apostrophes, no invented alphabets, US spelling, species are real animals named plainly.
- **Salt with the sweet.** The cast may be grumpy, petty, vain and wrong. Warmth is earned over chapters.
- **No lesson is ever spoken.** No character explains the relationship theme. The finale shows it.
- **Banned in copy** (as in the Cove): streak, missed, failed, lapsed, forgot, overdue, waiting on you, should,
  must. Also banned here: host, guest, carry, sidekick, behind, catch up.
- **Inclusive prompts.** No Kettle prompt assumes living together, marriage, children, alcohol, religion,
  income or ability; none fishes for complaints about the partner; passing is free and leaves no record.
- **Before any public launch:** collision-check the headline names. A small unrelated game called "Otter-Half"
  exists; "Holdfast" is an existing game title and is not used anywhere in this domain.

Accessibility defaults for every module: reduced-motion versions of every reveal and battle animation with a
skip button; nothing depends on colour alone (marks and Knots have shapes); touch targets at least 44 px;
every figure and scene has a text description; the battle log is readable as plain text; sound and haptics are
optional and independent; no timed input anywhere except fishing, which has a relaxed mode.

---

## 9. Explicitly deferred

- Full Paths (four skills each) and level 30 capstones: v1 ships two Paths per Calling with two skills each.
- Fork-and-reunite maps where partners split and merge; v1 maps are one shared path.
- A Cove crossover (settled Loose Ends visiting the Cove, camp comforts bought there) and a "fair weather"
  bonus from the Raft's both-in days: both need facades that do not exist yet.
- An arcade stall at Mooring Festivals borrowed from the Play domain.
- Photo dares at the Kettle ("the sky where you are"): needs image blobs and a moderation-free design pass.
- A real-calendar layer (seasonal bunting, a festival on the couple's own date) through `@/core/almanac`.
- Sorrel's leaflets arriving in the inbox with a jointly written reply.
- Seed souvenirs replayed as time trials; Snarl rematch leaderboards of any kind.
- More Kin, voice, and chapters beyond the finale. Far Lines and Tending carry the long tail in v1.
- Any versus mode. A shared seed must never hide information from one partner.

## 10. Open questions for the platform and meta

1. **Unlisted manifests.** `rpg-battle`, `rpg-story` and `rpg-campfire` are reachable only through runs, and
   most others through the hub. Request a `listed: false` flag on `FeatureManifest`.
2. **Run-scoped realtime channel** names and presence granularity ("in the Adventure").
3. **`rewards.spend` while offline** returns `offline`; trader and station screens then queue nothing and say so.
4. **Field-level atomic increment** on a document. If only whole-document counters exist, the one-document-per-
   material layout in section 4.1 already copes.
5. **Reward keys** `milestone.rpg.chapter`, `milestone.rpg.finale`, `milestone.rpg.level` and mutual switch ids
   `custom.rpg.*` need adding to meta's config.
6. **Seal helper.** `rpg-save` and Together's Seal Kit implement the same courtesy seal. A core facade would let
   both drop their copy.
7. **Member avatar in the UI kit.** If the core re-exports the otter avatar, the Yarn and the hub can show the
   partners' otters reading along. Without it, nothing is lost.
