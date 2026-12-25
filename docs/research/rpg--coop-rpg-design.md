# Research: Mechanics for an async-friendly two-player co-op RPG

Domain: The Adventure (`rpg-*`) · Angle: mechanics, pacing and numbers for a months-long campaign played by two
partners on phones, mostly asynchronously.

Method: 22 web searches plus general genre knowledge. Per the brief's originality rules this file records
**structures, patterns and sentiment only**. Every name in the recommended design (sections 4 and 5) is our own
working title; nothing here should be copied from another product's text, item lists, characters or art.
Where a number comes from a fan wiki or a single guide it is marked "(unverified)".

---

## 1. Inventory of what was found

### 1.1 Turn models that survive players not being online together

| Model | How it works | Async fitness | Co-op feel | Notes |
|---|---|---|---|---|
| Strict alternating turns | A acts, then B, then enemies | Poor: every single action is a round trip; a 6-round fight takes days | Fine | The classic async-word-game shape; too slow for RPG combat |
| Fixed initiative order | Units act in a rolled or stat order | Poor: the slowest player gates everyone; designers of one browser co-op RPG removed order-jumping abilities because waiting was already costly | Fine | Initiative works as *resolution order*, not as *input order* |
| "Team turn" (unordered) | All players act in any order inside the party's turn, then all enemies act | Good: either partner can go first; nobody waits on a specific person | Good: lets one player set up and the other finish | Used by a phone-as-controller local co-op RPG and a browser co-op RPG |
| Simultaneous selection ("we-go") | Everyone commits secretly, then actions reveal and resolve together | Very good: both inputs can arrive hours apart in either order | Very good: the reveal is a shared moment ("we both guarded!") | A leading mobile card battler chose it explicitly to remove idle time and add reading-your-partner tension; matches are about 6 turns, about 3 minutes |
| Queued multi-round plans | Each player queues N actions; N rounds resolve in one go | Best: one round trip covers several rounds | Good if enemy intent is visible, frustrating if blind | Needs telegraphed enemy plans so queuing is a puzzle, not a guess |
| Programmed stand-in | Absent hero follows player-written if-then rules | Perfect: zero waiting | Medium: only feels co-op if the absent partner authored the rules or left something behind | See 1.8 |
| Auto-battle with pre-set formation | Players only choose loadout; fight plays itself | Perfect | Weak: little shared decision-making | The idle-RPG default; good for *errands*, bad for the main event |

Key reading from a well-known design essay on asynchronicity: async formats work best when **every player
makes a decision every turn**, and simultaneous phases are the cleanest way to get that.

### 1.2 Initiative and action economy patterns

- **Speed-tagged actions**: in one large co-op dungeon board game each player secretly picks two cards; one is
  the "lead" card whose number sets initiative for the round. Fast actions are usually weak, slow ones strong.
  The decision "do I need to go before the enemy, or before my partner?" is the core tactical tension.
- **Limited table talk**: the same game lets players discuss general intent ("I'll hit the middle guard
  mid-round") but not exact numbers. Community consensus is that the rule exists mainly to stop one person
  steering everybody's turns. Its rulebook treats fully open information as an *easier* variant that needs a
  difficulty bump.
- **Telegraphed enemy intents**: roguelite deckbuilders show what each enemy will do next turn. This converts
  simultaneous planning from guessing into coordination.
- **Interruptible wind-ups**: a recent retro-style RPG telegraphs big enemy attacks with a countdown and a row
  of typed "locks"; hitting with matching damage types weakens the attack, clearing them all cancels it. It is
  praised for stopping brute-force play and for giving every party member a job each turn.
- **Slot / dice-pool attacks**: one tabletop-style co-op roguelike resolves an attack as several independent
  success rolls and lets a scarce "focus" resource pre-buy guaranteed successes. Praised as a simple
  risk-management lever; the game overall is criticized for swingy randomness (one freak roll ending a run).

### 1.3 Combo and synergy systems between two heroes

| Pattern | Structure | Why it matters for two |
|---|---|---|
| Pair techniques | Each pair of characters unlocks a small fixed set (reportedly three per pair) of joint moves once both know the component solo skills; using one spends both characters' resource and both characters' turn | The best-loved combo system in the genre; cost in *both* turns makes it a real joint decision |
| Combo meter | Ordinary good play (breaking locks, well-timed hits, simply taking turns) fills a shared gauge that pays for two-character moves; no other cost | Rewards cooperation continuously rather than gating it behind grinding |
| Setup / payoff statuses | One hero applies a state (wet, oiled, chilled); another hero's element converts it (shocked, burning, frozen); ground "surfaces" extend this spatially | Emergent rather than authored; players *discover* combos, which is the fun |
| Adjacency / support ranks | Units that fight near each other build a rank (C → B → A → S) that grants growing stat bonuses when together | A visible long-term "bond" number that grows from simply playing together |
| Cross-class build puzzles | In a 2–4 player co-op deckbuilder the most-praised activity is fitting pieces across classes into one engine | Build discussion between sessions is itself couple content |

### 1.4 Class and role systems when the party is exactly two

- The tank / healer / damage triangle cannot be staffed by two heroes. Two-hero designs that work give
  **every class one way to protect, one way to recover and one way to set up or pay off**, then differentiate
  by *how*.
- The most praised co-op adventure for couples gives the two players **different, complementary toolkits** in
  every chapter, so neither is a sidekick, and changes the toolkits often. Its director's stated principle:
  design for co-op from day one rather than bolting it onto a solo game.
- Design writing on co-op warns of the "tag-along trap": if one role is strictly more interesting, the other
  player feels like an assistant. Fix: both roles must own decisions that matter.
- Late specialization (a branch choice around one third of the level range) gives a second identity moment
  months in, and pair-level talents (bonuses defined by the *pair* of classes) give couples something unique.

### 1.5 Roguelite node-map expeditions

- Structure: a bottom-to-top directed graph that branches and merges; you can only move along drawn links.
  The archetype uses roughly 15 rows per act plus a boss, generated on about a 7-wide grid.
- About seven node kinds: fight, elite fight, rest, shop, treasure, mystery/event, boss.
- Reported generation rules (unverified, single guide): no elites in the first few rows, a guaranteed treasure
  near the middle, a guaranteed rest before the boss, no two rests/elites/shops in a row on a path.
- Why it works: the *route* is a strategic decision with visible trade-offs (risk an elite for better loot
  versus a rest), and it takes five seconds to make. Excellent for a joint vote.
- Expedition-length tiers (short / medium / long) in a gothic dungeon-management RPG change what tools you
  get: short runs allow no camp, medium runs one camp, long runs two. A camp gives a fixed budget (about 12
  points) to spend on each hero's camp-only skills (heal, buff, stress relief, scouting).

### 1.6 Interactive fiction, stat checks and dice

- **2d6 plus stat, three bands**: 6 or less is a miss, 7–9 a success with a cost, 10 or more a clean success.
  Designers of this family treat the middle band as the main result and insist a miss must *move the story*
  rather than mean "nothing happens". A cited drawback is the improvisation burden on a human game master;
  for us this means every mixed result needs pre-written consequences.
- **Retryable versus one-shot checks**: a celebrated detective RPG marks checks as retryable (only after you
  raise the relevant skill or learn something new) or one-shot. Reviewers love that failure usually opens an
  alternative path or a memorable scene; critics note it tempts hoarding points to retry and save-scumming.
  Hidden passive checks (the game silently rolling your skills to add extra lines) are widely loved.
- Exact probabilities (computed for this report):

| Modifier | 2d6: setback (≤6) | mixed (7–9) | clean (10+) | of which flourish (12+) | 3d6 keep best 2: setback / mixed / clean |
|---|---|---|---|---|---|
| −1 | 58.3% | 33.3% | 8.3% | 0% | 31.9 / 48.1 / 19.9 |
| +0 | 41.7% | 41.7% | 16.7% | 2.8% | 19.4 / 44.9 / 35.6 |
| +1 | 27.8% | 44.4% | 27.8% | 8.3% | 10.6 / 37.0 / 52.3 |
| +2 | 16.7% | 41.7% | 41.7% | 16.7% | 5.1 / 26.9 / 68.1 |
| +3 | 8.3% | 33.3% | 58.3% | 27.8% | 1.9 / 17.6 / 80.6 |
| +4 | 2.8% | 25.0% | 72.2% | 41.7% | 0.5 / 10.2 / 89.4 |

  A partner "helping" (roll three dice, keep the best two) is worth roughly +1.5: big enough to feel, small
  enough to keep tension.

### 1.7 Progression, loot, crafting and base building

- **Level curves**: exponential growth per level is the common default; multipliers of about 1.05–1.15 per
  level are described as gentle (story games), 1.26–1.40 as steep (grind games). Practical advice from design
  writing: fix *time per level* and *XP per unit of time* first, derive the curve second, and tune by changing
  encounter rewards rather than the curve.
- **Loot**: colour-coded rarity tiers are a universal shorthand. Developer write-ups stress that affixes must
  change decisions, not just add numbers, and that "everyone wants it" stats create false choices. Once pure
  upgrades run out, **sidegrades** (trade one strength for another) carry long-term interest. Fewer slots with
  distinct traits beat long tier ladders, and meaningful gear is expensive to author.
- **Base building**: the hub town in the dungeon-management RPG is upgraded with several distinct currencies
  brought back from expeditions; each building improves one system (training, gear, recovery, recruits). The
  town persisting while individual runs fail is what makes failure tolerable.
- **Habit-RPG party quests** (from a task-tracker RPG): boss damage comes from members' completed tasks, and
  missed daily tasks make the boss hit *everyone*. A member can "rest" to stop hurting the party but still
  takes damage from others. See complaints below: this is the clearest cautionary tale for a couples app.

### 1.8 Solo fallbacks and AI stand-ins

- **Player-authored if-then rule lists** (a console RPG's party-AI system): each ally runs a prioritized list
  of "condition → action" rules that players collect and order. Loved as "programming for beginners" and for
  removing babysitting; disliked by players who feel they are watching rather than playing. Design notes from
  analyses: keep the rule list short and the condition menu small.
- General sentiment about AI companions in action RPGs: they feel useless when they do not use their kit
  sensibly, and players ask for exactly this kind of rule control as the cure.
- Co-op deckbuilders that let one player drive the whole party prove a solo fallback can be fully playable;
  reviews say such games are still *much* better with a real partner, and that co-op makes runs longer.

### 1.9 Idle progress, dailies and session design

| Finding | Detail |
|---|---|
| Offline progress caps vary widely | Reported caps: none, 24 h, 16 h (extendable), 12 h. Players split: some want short caps with upgrades, others cannot play daily and want 24 h |
| Different timers per resource | One designer staggers caps (20 min, 5 h, 2 days) so a player can succeed at some loops even when missing others |
| Idle must not replace active play | Guides for several idle RPGs note offline gains are deliberately less efficient than playing |
| Rested bonus as a session cue | One mobile battler banks bonus XP while you are away; when the reserve runs out, wins pay about a quarter XP, signalling a natural stop without a hard lock |
| Daily quests are widely resented | Opinion pieces and an academic study describe a "quests or pests" split: rewards for consistency feel good, penalties and fear-of-missing-out feel like chores. Rollover of missed dailies (stack up to a cap) is cited as a kind fix |
| Burnout is treated as a design failure | Mobile designers quoted in trade press: burnout comes from demanding more than the game gives back |

---

## 2. What people love

- **Being needed in a specific way.** Complementary abilities where each partner does something the other
  cannot, in a game built for two from the start.
- **The reveal.** Simultaneous commit then reveal turns planning into a shared story beat and kills dead time.
- **Pair combos.** Joint moves that need both heroes and both turns; combos that emerge from mixing statuses.
- **Telegraphed threats with a team answer.** Interrupting a wind-up together feels like teamwork, not maths.
- **Fast, visible route choices.** Node maps offer a five-second strategic decision with clear trade-offs.
- **Failing forward.** Missed checks that open a different scene; mixed results with a cost and a consequence.
- **A persistent home that grows** while individual expeditions succeed or fail.
- **Build tinkering across two characters**, especially talking about it between sessions.
- **Not babysitting.** Rule-based companions that reliably do the sensible thing.
- **Low-friction joining**: phone in hand, no controller literacy, one tap to rejoin.
- **Rewards for coming back** (rested bonuses, rollovers) rather than punishments for being away.

## 3. What people complain about

- **Being punished for a partner's absence or bad day.** Shared boss damage from someone else's missed tasks
  is the single most-cited sore point in habit-RPG parties; some guides tell people not to join boss quests at
  all. In a couple this would become resentment and surveillance. Hard rule for us: **one partner's inactivity
  never damages the other.**
- **Waiting.** Ordered turns that stall on one person; co-op runs that take hours longer than solo.
- **Quarterbacking.** One player solving the turn and directing the other; reviewers flagged it even in a
  phone-controlled co-op tactics game designed for accessibility.
- **Sidekick roles and skill gaps.** One role having the interesting decisions; tethering or resetting the
  weaker player makes them feel like a burden.
- **Swingy randomness.** A single freak roll erasing an hour; red one-shot checks locking content forever.
- **Daily chores and FOMO.** Dailies built from the dullest activity; streak loss; time-limited rewards.
- **Loot that is only bigger numbers**, loot rivalry between players, and inventories full of junk.
- **Level gaps.** One partner out-levelling the other makes joint content trivial for one, lethal for the other.
- **Useless AI companions**, or the opposite: the game playing itself.
- **Forgettable story** wrapped around good mechanics; players remember characters and consequences.
- **Meta-upgrades that feel like padding** (progress inflated by grind rather than by decisions).

---

## 4. Ideas for Otter Half

All names are original working titles. Each idea is two-player by construction and never blocks on an absent
partner.

1. **Plans in a Shell (we-go rounds with a reveal).** Both partners lock an action privately; when the second
   plan arrives the round resolves on both phones with a shell-cracking reveal. Enemy intents are always
   visible, so planning is coordination rather than guessing.
2. **Three tempos, one engine.** *Live* (both online, round by round), *Relay* (async: each partner queues a
   three-round plan, one round trip resolves three rounds), *Echo* (solo: the absent hero runs on rules their
   owner wrote). The same fight can switch tempo mid-way when a partner comes online or leaves.
3. **Standing Orders.** Each partner writes up to three if-then rules plus a stance (Bold / Steady / Careful)
   for their own hero. The Echo follows them, and the battle log quotes them back ("as instructed, covered
   you at low health"), so even an absent partner's personality shows up.
4. **Banked Assist.** Before putting the phone down, a partner can bank up to two of their own skills as
   tokens. The present partner triggers them at the perfect moment, with the absent partner's otter popping in.
   Absence becomes a gift left behind instead of a hole.
5. **Composed Duets.** Every Calling contributes one *opener* and one *finisher* half. A Duet is opener from
   hero A plus finisher from hero B, so 6 Callings give 36 ordered combinations from only 12 authored halves,
   and any one couple has two Duets of their own (A opens for B, B opens for A). Duets cost shared Duet pips earned by helping each other.
6. **Knots to untie.** Bosses wind up big attacks shown as 2–4 coloured knots. Each knot needs a specific
   element or mark; most heroes can cover at most two, so the pair must split the job. Untie all and the boss
   is Staggered for a round.
7. **Marks: setup and payoff.** Six marks (Soaked, Kindled, Tangled, Dazed, Exposed, Lit). Every Calling
   applies two and cashes in two *different* ones, so the best damage always comes from finishing your
   partner's setup. First discovery of each pairing is logged in a shared Combo Journal.
8. **Hints, not orders.** In Relay and Live each partner may attach one of six tiny signals to a locked plan
   ("I'll set up", "cover me", "going big", "your call", "untying", "saving up"). Exact actions stay hidden
   until the reveal. This keeps the surprise and gently prevents quarterbacking. An "open table" setting
   shares full plans for couples who prefer it.
9. **Crossroads votes with a Sway token.** Story decisions are voted privately and revealed together.
   Agreement gives an "In Sync" bonus (a Duet pip and a Pearl chance). On disagreement the game offers "talk it
   over" (deep link to chat) or lets the current decide by coin flip, and the overruled partner gets a Sway
   token that automatically wins the next split. Nobody loses twice in a row.
10. **Paw-in checks.** Any stat check can be attempted by either hero; the screen shows both heroes' odds. The
    other hero can "lend a paw" (roll three dice keep two) by spending a Bond charge, and the lender narrates
    with a one-tap flavour choice. A setback grants a Grit point (bank 3) spendable for +1 later: built-in
    bad-luck protection.
11. **One party level.** XP is shared; both heroes are always the same level. Whoever plays, both grow. This
    removes level gaps, guilt and "you played without me" entirely.
12. **Steps that bank.** Each partner gets 3 Steps a day (one Step = one map node), banking up to 9. Missed
    days are not lost. A "Reunion" bonus doubles XP for the first node played together after three or more
    days apart. No streaks anywhere in the Adventure.
13. **Twin gear.** Some items drop as two halves, one per partner (for example a lantern and its flint). Each
    half is fine alone; worn together they unlock a third trait. Loot is always rolled per hero, and any item
    can be gifted to the partner with a note.
14. **Two-key crafting.** Top-tier recipes need one component from each partner's satchel. Either can start
    the craft; the other "adds their half" whenever they open the app. The finished item records both names.
15. **The Holt (shared base).** A riverside den with six stations. Upgrades cost Shells plus expedition
    materials; either partner can contribute to a build over several days, and the station shows a tiny
    plaque of who added what.
16. **Errands with a wave.** Each hero can be sent on a 2 h / 4 h / 8 h off-screen errand for materials.
    The partner can tap the errand once to "wave", adding +20% yield and a line to the return postcard.
17. **Camp scenes.** Every expedition has a camp node where each partner picks one camp action (Cook, Mend,
    Scout, Tinker, Tell a tale). Certain pairs combine (Cook + Tell a tale = feast buff). Camp also asks one
    light in-character question whose answers both partners see: story content that doubles as couple content.
18. **The Tale So Far.** An auto-written illustrated recap of what happened while you were away: choices made,
    best roll, funniest failure, what your Echo did. Readable in 20 seconds, and exportable to the Raft's
    memories.
19. **Washed ashore, never dead.** A hero at 0 HP is Winded and can be Rallied by the partner. If both are
    Winded the party washes ashore at the last camp with all XP and loot kept and only expedition supplies
    lost. No permadeath, no lost hours.
20. **Pair Knacks.** At party levels 8, 16 and 24 the couple picks one of three passive talents generated by
    their specific pair of Callings. This is the one build decision they must make together.
21. **Message in a bottle.** On any node a partner can leave a short in-world note pinned to the map (a
    warning, a joke, a "save this elite for us"). Notes are part of the map, not the chat.
22. **Passive spotlights.** Hidden checks against each hero's highest stat add bonus lines to scenes ("your
    partner's Wits notices the false floor"). Each hero regularly saves the day without anyone having to
    optimize for it.

---

## 5. Recommended design: one cohesive original system, with numbers

Working title: **The Long Current** — a tidal-fantasy campaign in which two heroes travel downriver chapter by
chapter from the Holt to the open sea.

### 5.1 Pillars

1. Every round, both partners decide something.
2. Presence is rewarded with Pearls and Duets; absence is never punished.
3. A session ends naturally in under ten minutes.
4. The best move always involves the other hero.
5. Failure is a scene, never a wall.

### 5.2 Session and campaign pacing

| Unit | Size | Real time |
|---|---|---|
| Round (Live or Echo) | each hero picks one action | 15–30 s |
| Relay plan | queue three actions and one signal | 60–90 s |
| Node | one fight, scene, camp or shop | 2–5 min |
| Daily sitting | up to 3 Steps per partner (bank to 9) | 5–12 min each |
| Expedition | 10–12 nodes on a 3-wide, 7-row map | 2–4 days |
| Chapter | 4 expeditions and a chapter boss | about 2 weeks |
| Campaign | 12 chapters, then a repeatable deep-water mode | about 6 months casual |

- Normal fight: 3–5 rounds (one or two Relay exchanges). Elite: 6–8 rounds. Boss: 9–12 rounds.
- Boss and Crossroads nodes are "Together moments": the game waits up to 24 h for both partners, shows a
  friendly countdown, then lets the present partner continue with the Echo. Waiting never consumes Steps and
  there is always something else to do (errands, crafting, the Holt, side nodes).

### 5.3 Heroes

- Four stats: **Brawn, Finesse, Wits, Heart**. Creation array +2 / +1 / +1 / 0, a further +1 at levels 5, 10,
  15, 20, 25 and 30 (maximum +4 in one stat).
- Six Callings, each able to protect, recover and both set up and pay off, so all 21 pairings (15 mixed plus
  6 mirrored) are viable and no pairing needs a dedicated healer.

| Calling (working name) | Flavour | Applies | Cashes in | Protect / recover tool |
|---|---|---|---|---|
| Tidewarden | shield and current | Soaked, Exposed | Dazed, Kindled | guard that redirects a hit to self |
| Reedblade | quick duelist | Exposed, Dazed | Soaked, Lit | dodge that refunds Focus |
| Stormcaller | weather magic | Soaked, Kindled | Dazed, Tangled | mist that halves the next hit on either hero |
| Kelpwright | brewer and mender | Tangled, Kindled | Exposed, Lit | brews: heal over time, cleanse |
| Lanternkeeper | light and morale | Lit, Dazed | Soaked, Tangled | rallying song: small party heal, bonus Duet pip |
| Burrowscout | traps and tricks | Tangled, Lit | Exposed, Kindled | decoy that absorbs one enemy action |

- This assignment was checked by brute force: every mark is applied by exactly two Callings and cashed in by
  exactly two others, no Calling cashes its own marks, all 15 mixed pairings have a setup-to-payoff link in at
  least one direction, and 9 of them have links in both directions.
- Mirror rule for two heroes of the same Calling: a hero may cash in a mark their *partner* applied even if it
  is one of their own Calling's marks, at half bonus. Mirrored pairs stay playable without becoming optimal.

- 12 skills per Calling; 4 equipped at a time. Unlock cadence: 3 at level 1, then one every two levels to
  level 19. At level 10 choose one of two **Paths** (four extra skills each); capstones at 20 and 30.
- Resource: **Focus**, maximum 3, +1 per round. Basic strike and Guard cost 0; skills cost 1–3. No mana bar,
  no cooldown bookkeeping.
- Speed tags on every action: **Swift / Steady / Slow**. Resolution order is Swift heroes, Swift enemies,
  Steady heroes, Steady enemies, Slow heroes, Slow enemies. A setup must be at least as fast as its payoff to
  land in the same round, which is the main ordering puzzle.

### 5.4 Combat numbers (level 1 baseline)

| Quantity | Value |
|---|---|
| Hero HP | 24–32, +3 or +4 per level |
| Basic strike | 4–6 damage |
| Skill damage | 6–10, or 4–6 plus a mark |
| Payoff bonus on a matching mark | +50% damage or an added effect; consumes the mark |
| Normal enemy HP | 12–20; packs of 2–3 |
| Enemy hit | 3–6; telegraphed heavy hit 9–12 |
| Duet pips | maximum 5; +1 when a payoff consumes the partner's mark, +1 on a full untie, +1 on an In Sync vote |
| Duet cost | 3 pips and both heroes' actions that round; about 2.5 times a skill's effect plus a unique rider |
| Guard | halves damage that round, +1 Focus |
| Winded | 0 HP; partner's Rally (Swift, 1 Focus) restores 30% HP |

- Randomness is deliberately low in combat: damage varies ±1, hits do not miss, and crits come only from
  payoffs. Swing lives in story checks, where failure is fun, rather than in fights, where it feels unfair.
- All randomness is seeded per encounter so both phones compute identical results from the same action log.

### 5.5 Checks and Crossroads

- Roll **2d6 + stat − difficulty** (difficulty 0–3). 6 or less: setback and +1 Grit. 7–9: success with a
  written cost. 10+: clean. 12+: flourish (bonus loot or lore).
- Lend a paw: three dice keep the best two, costs 1 Bond charge (3 per expedition, refilled at camp).
- Target tuning from the table in 1.6: a hero's good stat (+2) against a standard check yields 83% some form
  of success and 42% clean. A weak stat (+0) with a paw lent yields 81% and 36%. The pair is almost always
  better off talking about who attempts what.
- Each Crossroads scene has 2–4 options; at least one option is unlocked by each hero's Calling or highest
  stat so both partners regularly see a line only they could offer.
- No one-shot lockouts of main content. Optional "sealed" side checks may be attempted once per chapter.

### 5.6 Party level curve

XP to advance from level L: `25 + 10·(L−1) + 0.45·(L−1)²`, rounded. XP is shared by both heroes.

Rewards: fight 10, elite 20, scene 8, camp 5, chapter boss 60, first-time Duet 5, Together-moment bonus +25%.
Assumed casual pace: about 20 nodes a week between the two partners, roughly 300 XP a week.

| Level | XP for this level | Cumulative XP | Reached around |
|---|---|---|---|
| 2 | 25 | 25 | first sitting |
| 5 | 59 | 166 | day 4 |
| 10 | 134 | 676 | week 2–3 |
| 15 | 231 | 1,627 | week 5–6 |
| 20 | 351 | 3,132 | week 10–11 |
| 25 | 493 | 5,303 | week 17–18 |
| 30 (cap) | 658 | 8,253 | week 27–28 |

Early levels arrive every sitting, mid levels weekly, final levels about every two weeks. A couple playing
every day finishes in roughly four months; a weekend-only couple in about ten. After the cap, deep-water
expeditions grant Pair Knack re-picks and cosmetic Holt pieces instead of power.

### 5.7 Expedition map

- 3 columns by 7 rows; 10–12 nodes are actually visited. Start row has 2–3 entry choices; row 4 is always a
  camp; row 7 is the expedition's finale (elite, or the chapter boss on the fourth expedition).
- Mix per expedition: 5–6 fights, 1 elite, 2–3 scenes, 1 camp, 1 trader or cache.
- Rules: no elite in rows 1–2; never two scenes in a row on one path; every path passes the camp.
- Route choice is a two-tap vote. If only one partner has voted after 2 h, their choice stands and the other
  partner's hero "follows the trail"; the Sway token logic from Crossroads does not apply to routes.

### 5.8 Loot, crafting, the Holt, errands

- Four gear slots: **Tool, Garb, Charm, Keepsake**. Four rarities: Common, Fine, Rare, Storied.
- An item has one stat line and at most one trait. Traits are build-shaping ("your Soaked lasts a round
  longer"), never plain percentage bumps above Fine. About 60 items at launch, of which 8 are Twin pairs.
- Drops are rolled separately for each hero. Duplicates break down into materials. Gifting is one tap.
- Four materials: driftwood, sea-glass, kelp fibre, ember salt. Items upgrade +1 to +5; the +4 and +5 steps
  and all Storied recipes are two-key crafts.
- The Holt has six stations with five levels each: Workbench (upgrades), Galley (pre-expedition meal buff),
  Map Table (reveals node types further ahead), Garden (brew ingredients), Den (Echo quality: a fourth
  Standing Order at level 3), Hearth (story replays, Combo Journal, Tale So Far archive).
- Errands: one slot per hero at Holt level 1, two at level 3. Durations 2 h, 4 h and 8 h with diminishing
  yield per hour, so short check-ins are rewarded but one visit a day loses little. Nothing accumulates beyond
  the errand's own duration, which caps offline gains at 8 h per slot by construction.

### 5.9 Absence, catch-up and fairness rules

1. Any node except a Together moment can be played immediately with the partner's Echo.
2. The Echo fights at full stats using Standing Orders, can complete but not start a Duet, and can use
   Banked Assists.
3. Both heroes always receive the same XP. Loot is rolled for the absent hero too and waits in their satchel.
4. Pearls are granted only for genuinely joint acts: both partners submitting real plans in a fight, an In
   Sync vote, a two-key craft, a Duet triggered Live or in Relay.
5. Nothing decays. No streaks, no expiring rewards, no notification that names what the partner failed to do.
6. The app never shows one partner how long the other has been away. "Your turn" nudges are opt-in and
   limited to one per Together moment.

### 5.10 Platform fit and suggested module split

- Plans are private documents until both exist, then a compare-and-set write on the encounter document
  appends the round to the action log. Results are derived deterministically from seed plus log, so the
  stored data per fight is a few hundred bytes.
- Live tempo uses the Live kit (ready check, relay of locked plans); Relay uses synced documents only; Echo
  is entirely local until the result is written.
- Suggested split, each buildable in parallel on top of one kit:

| Module | Scope | Size |
|---|---|---|
| `rpg-engine` (kit) | stats, dice, seeded resolver, marks, speed order, Echo AI, XP curve, item model; pure logic with unit tests | L |
| `rpg-hero` | creation, sheet, skills, gear, Standing Orders editor | M |
| `rpg-expedition` | map generation, route votes, Steps, bottles | M |
| `rpg-battle` | the three tempos, reveal, knots, Duets | L |
| `rpg-crossroads` | scene player, checks, votes, Sway and Grit | M |
| `rpg-holt` | stations, crafting, errands | M |
| `rpg-codex` | Tale So Far, Combo Journal, bestiary | S |

- Content budget for a first release: 6 Callings × 12 skills, 12 Duet halves, about 30 enemy types, 6 bosses,
  about 60 scenes with written setback / mixed / clean outcomes, about 60 items. Chapters 1–3 hand-authored
  first; later chapters reuse the systems with new content packs.

### 5.11 Risks to watch

- Relay plans feel blind if enemy intents are unclear: show the full three-round enemy script on the plan
  screen.
- Echo too strong makes the partner unnecessary; too weak makes solo play miserable. Tune so Echo-only fights
  take about one round longer than well-coordinated ones.
- Writing mixed-result consequences for every check is the largest content cost; keep a reusable library of
  costs (lose supplies, take a mark into the next fight, a rival gets ahead, an item is scuffed).
- 36 Duets must be legible: name and preview them from their two halves rather than documenting each one.

---

## 6. Sources

Design writing and interviews
- https://www.gamedeveloper.com/game-platforms/analysis-asynchronicity-in-game-design
- https://gamedeveloper.com/design/adding-asynchronicity
- https://gamedeveloper.com/design/making-asynchronous-gameplay-work-for-more-than-two-players
- https://gamedeveloper.com/design/game-design-deep-dive-relaying-asymmetric-info-in-i-eon-altar-i-
- https://www.gamedeveloper.com/game-platforms/designers-don-t-sleep-on-marvel-snap-s-simultaneous-turns
- https://gamesbeat.com/ben-brode-bets-super-speed-will-make-marvel-snap-stand-out/
- https://developer.apple.com/news/?id=sosm2p7q
- https://www.unrealengine.com/developer-interviews/it-takes-two-lovingly-marries-story-and-gameplay-together
- https://www.theringer.com/platform/amp/2021/4/22/22396763/josef-fares-it-takes-two-interview-co-op-gaming
- https://www.avclub.com/josef-fares-it-takes-two-interview
- https://media.gdcvault.com/gdc2023/GNR/Kenny+Game+Narrative+Review_+It+Takes+Two+(Max+Kenny).pdf
- https://www.gamedeveloper.com/business/the-challenges-of-cooperative-game-design
- https://gamedeveloper.com/design/avoiding-the-quot-tagalong-trap-quot-
- https://www.gamedeveloper.com/design/designing-multiplayer-team-based-mechanics-without-adding-frustration
- https://gamedev.net/tutorials/game-design/game-design-and-theory/designing-for-multi-age-coop-play-r4101
- https://gamedeveloper.com/design/why-i-final-fantasy-iv-i-was-key-to-i-ffxii-i-s-ai-driven-gambit-system
- https://www.pcgamer.com/games/final-fantasy/turn-based-rpgs-are-officially-back-in-fashion-but-i-want-more-its-time-for-modern-developers-to-take-another-pass-at-ff12s-gambit-system
- https://gamedeveloper.com/design/flexible-time-session-design-in-afk-arena
- https://medium.com/ironsource-levelup/how-battle-legions-rested-xp-keeps-players-coming-back-1aa984b7672c
- https://ericguan.substack.com/p/idle-game-design-principles
- https://blog.clickerheroes.com/offline-progression-in-clicker-heroes/embed/
- https://www.gamedeveloper.com/design/player-controlled-progression
- https://www.gamedeveloper.com/design/defining-loot-tables-in-arpg-game-design
- https://news.blizzard.com/en-us/article/23230076/system-design-in-diablo-iv-part-ii
- https://square-enix-games.com/news/outriders-gear-loot
- https://davideaversa.it/blog/gamedesign-math-rpg-level-based-progression/
- https://gamedeveloper.com/programming/the-surprising-complications-behind-each-level-up
- https://west-games.com/exponential-xp-curve-calculator/
- https://www.goonhammer.com/turn-order-apocalypse-world-and-its-impact-on-rpgs
- https://en.wikipedia.org/wiki/Powered_by_the_Apocalypse
- https://drolleries.substack.com/p/the-gm-burden-of-adjudicating-partial

Rules references, wikis and guides (structure only)
- https://rules.dized.com/gloomhaven/rule/playing-a-round/initiative
- https://rules.dized.com/gloomhaven/rule/player-turns/leading-card
- https://steamcommunity.com/app/780290/discussions/1/3193615072213966365
- https://saschb2b.github.io/game-mechanics/games/slay-the-spire/map-and-nodes
- https://slaythespire.wiki.gg/wiki/Mechanics
- https://kosgames.com/slay-the-spire-map-generation-guide-26769/
- https://guides.gamercorner.net/ct/systems
- https://strategywiki.org/wiki/Chrono_Trigger/Gameplay
- https://seaofstars.fandom.com/wiki/Combat
- https://rpgamer.com/review/sea-of-stars-review/
- https://www.gamepressure.com/originalsinii/environmental-effects-and-combinations/zea274
- https://divinityoriginalsin2.wiki.fextralife.com/Elemental+Affinity
- https://fireemblemwiki.org/wiki/support
- https://strategywiki.org/wiki/Fire_Emblem_Awakening/Supports
- https://strategywiki.org/wiki/Final_Fantasy_XII/Gambits
- https://darkestdungeon.wiki.gg/wiki/Expedition
- https://darkestdungeon.wiki.gg/wiki/Camping_skills
- https://darkestdungeon.wiki.gg/wiki/Camp
- https://www.gamepressure.com/disco-elysium/can-skill-checks-be-repeated/zee405
- https://habitica.fandom.com/wiki/FAQ
- https://habitica.fandom.com/wiki/Death

Reviews and player sentiment
- https://www.pcgamer.com/games/rpg/i-dont-know-if-sunderfolk-can-replace-tabletop-rpgs-but-its-smartphone-controls-feel-like-a-great-alternative-if-your-dms-too-exhausted-to-run-a-campaign
- https://www.gamepressure.com/editorials/reviews/sunderfolk-review-revolutionizing-game-night/z1764
- https://gamesradar.com/RPG/sunderfolk-preview-hands-on
- https://screenrant.com/across-obelisk-game-review/
- https://www.pcgamer.com/for-the-king-review/
- https://www.gameskinny.com/wc43a/for-the-king-review-for-those-seeking-hard-life
- https://www.pcgamer.com/uk/why-i-love-failing-in-disco-elysium
- https://rpgamer.com/review/disco-elysium-review/
- https://www.pocketgamer.com/pocket-heroes/review/
- https://www.gameshub.com/news/features/how-to-play-co-op-games-with-your-partner-without-arguing-16908/
- https://www.twoaveragegamers.com/co-op-games-couples-mixed-platformer-skill/
- https://www.pcgamer.com/daily-quests-arent-fun-theyre-tedious
- https://research-portal.uu.nl/en/publications/daily-quests-or-daily-pests-the-benefits-and-pitfalls-of-engageme/
- https://www.pocketgamer.biz/burnout-is-essentially-design-failure-the-mobile-mavens-weigh-in-on-player-burnout/
- https://outof.games/news/9981-the-best-daily-quests-know-when-to-leave-you-alone/
- https://massivelyop.com/2019/10/31/massively-overthinking-the-problem-with-mmo-dailies/
- https://arxiv.org/html/2508.19230v1
