# Adventure research — deterministic, data-driven RPG architecture on a synced document store

Domain: **The Adventure** (long-term co-op RPG for two). Angle: how to build it as a pure client module on
synced JSON documents with compare-and-set, no per-feature backend.

Provenance tags used throughout:

- **[S]** found in a web search this session (see Sources). Mostly search-result summaries, not full pages.
- **[K]** general engineering knowledge, not re-verified this session.
- **[D]** original design proposal for Otter Half.
- **[V]** verified by running code in this session (Node 22 plus an independent Python port where noted).

Reference games are named only to describe mechanics and structure. Nothing here is to be copied as text,
item lists, names or art.

---

## 0. The ten decisions that matter most

1. **One phone resolves, the other reads.** Use compare-and-set on the battle document so exactly one client
   writes each round's result. Determinism is then a *test and replay tool*, not a correctness requirement,
   which removes the "two app versions compute different results" failure class. [D]
2. **Keyed (counter-based) randomness, not a mutable RNG cursor.** Every roll is
   `hash(campaignSeed | battleId | round | actorId | purpose)`. No shared RNG state to sync, no ordering bugs. [D]
3. **Integer-only simulation.** `+ - * /` and `Math.sqrt` are exactly specified; `Math.sin`, `Math.cos`,
   `Math.pow` are implementation-dependent and differ between engines and engine versions. [S]
4. **Curves ship as tables or integer polynomials.** The long-running creature-collecting series moved from
   computing cubic XP curves to a lookup table. [S] Do the same.
5. **Divisive mitigation `K / (K + DEF)`, never subtractive.** Subtractive defense creates invulnerability
   cliffs after a few extra levels. [S]
6. **Shared party XP and shared quest state.** The loudest co-op complaint is the second player not keeping
   progress. [S] In Otter Half there is no host and no guest.
7. **Battles never wait.** Partner absent → their hero fights as an "echo" driven by standing orders they
   authored. [D]
8. **Events out, state in.** The reducer returns `{state, events[]}`; the UI animates events. Golden tests
   compare event logs and state hashes and report the first divergent step. [S][D]
9. **Content is data with stable ids, validated in CI** by shape schema plus a cross-reference pass. [S]
10. **Content packs via `import.meta.glob`** (lazy by default; `eager: true` silently ships everything). [S]

---

## 1. Inventory of findings

### 1.1 Determinism: what is and is not safe in a browser

| Topic | Finding | Tag |
|---|---|---|
| IEEE-754 basic ops | `+ - * /` and `Math.sqrt` are exactly specified and agree across engines | [S] |
| Transcendentals | `Math.sin`/`cos` diverge across engines; a physics-library issue traced a cross-engine simulation divergence to them | [S] |
| `Math.pow` | Spec says "implementation-dependent approximation". Reported cases: `Math.pow(10, 64)` not equal to `1e64` in one engine; `1.35 ** 92` and `Math.pow(1.35, 92)` differing in last digits within one engine | [S] |
| Engine math libraries | A 2020 write-up says two major engines use slightly different fdlibm ports and a third uses the platform C library; results can also change between versions of one engine | [S] (dated) |
| A realtime-multiplayer JS platform | Reported having to patch math functions to make JS deterministic | [S] |
| Lockstep in practice | A shipped mobile game team reported identical lockstep results across device generations and OS versions once float handling was disciplined | [S] |
| Simplest determinism test | Same start state + same inputs, run twice (ideally on two engines), compare | [S] |
| mulberry32 | 32-bit state, integer-only (`Math.imul`, shifts, xor), whole sequence fixed by the seed | [S] |
| sfc32 | 128-bit state in four 32-bit ints, shift constants 21/9/3, public-domain JS implementations exist | [S] |
| Int → float | Dividing a uint32 by 2^32 is exact | [K] |

Determinism checklist for the RPG engine [D][K]:

- No `Math.random`, `Date.now`, `performance.now`, `crypto` inside the engine. Time arrives as an integer argument
  (server time in ms, or better, a local-day index from the platform helper).
- No `Math.sin/cos/tan/exp/log/pow/atan2`, no `**` with non-integer results. Allowed: `+ - *`, `Math.floor`,
  `Math.trunc`, `Math.min/max`, `Math.abs`, `Math.imul`, `Math.sqrt`, bit ops.
- Every division is immediately floored: `Math.floor(a * b / c)`. Keep intermediates below 2^53
  (stats < 10^4, multipliers in percent or basis points keeps everything far below that).
- Percentages are integers: percent (`150` = x1.5) or basis points (`10000` = 100%). Never store `0.15`.
- **Rounding placement is part of the spec.** Players of a well-known monster-battling series found a
  published formula and a simulator-style rearrangement giving 52 versus 51 damage purely from where rounding
  occurs. [S] Write the order of floors in the spec and pin it with tests.
- Iteration order: never iterate a plain object whose keys may look like integers (JS orders integer-like keys
  numerically, others by insertion). Iterate arrays; sort with an explicit comparator ending in an id tie-break.
  `Array.prototype.sort` is stable since ES2019. [K]
- No `localeCompare`, `toLocaleString`, `Intl` inside the engine. Compare strings with `<`.
- No `Set`/`Map` iteration that depends on insertion order produced by network arrival order.
- State is plain JSON: no `undefined`, no `NaN`, no `-0`, no class instances. `JSON.parse(JSON.stringify(s))`
  must be a no-op.
- Engine and content versions are recorded in every battle document (see 1.3).

### 1.2 Randomness design

Findings:

- A popular deck-building roguelike uses **separate RNG streams per subsystem** (map, card rewards, shops kept
  apart from combat and event rolls), all derived from one run seed, so a seed can be replayed with different
  choices. [S]
- **Correlated streams are a known trap.** A community mod exists because the major categories were seeded
  with the same value; its fix derives a distinct seed per category. A long 2026 essay about the sequel's
  "correlated randomness" got mainstream press coverage — players notice and feel cheated. [S]
- A well-known JS board-game framework keeps the PRNG state on the server because a client holding the seed can
  predict every future roll; an open issue reports the seed and a secret deck leaking in the initial sync. [S]
  **Implication for us:** a shared seed is fine for co-op (no adversary), but must not be the source of hidden
  information in any versus mode.
- Dota-style **pseudo-random distribution**: chance on the Nth attempt since last success is `C x N`, resets on
  success, guaranteed once `N >= 1/C`. No closed form for C; solve numerically. [S]
  Constants solved by bisection in this session [V] (they match the widely published table; one blog snippet
  quoted a different value for 30% that does not match):

  | Nominal chance | 5% | 10% | 15% | 20% | 25% | 30% | 40% | 50% |
  |---|---|---|---|---|---|---|---|---|
  | C | 0.00380 | 0.01475 | 0.03222 | 0.05570 | 0.08474 | 0.11895 | 0.20155 | 0.30210 |

Proposed RNG kit [D], golden vectors [V]:

```ts
// 32-bit FNV-1a followed by the murmur3 finalizer. Integer-only.
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}
// Keyed roll: integer in [0, n). Exact in doubles for n <= 2^21.
export const rollInt = (seed: string, key: string, n: number) =>
  Math.floor(hash32(seed + '|' + key) * n / 4294967296);
```

Golden vectors (Node 22): `hash32('otter') = 100818881`;
`hash32('raft-7|battle:b1|r3|hero:a|crit') = 3589605611`;
`rollInt('raft-7', 'battle:b1|r3|hero:a|variance', 21) = 6`. 100,000 keyed rolls into 10 buckets gave
9,865–10,077 per bucket (uniform enough for a game).

For sequential needs (shuffles, map generation) a stream generator seeded from `hash32(seed + '|' + streamName)`:
mulberry32 with seed `12345` yields `4207900869, 1317490944, 2079646450` (Node 22 and an independent Python
port agree) [V]. Use those three numbers as the unit test.

Key naming convention [D]: `"<scope>:<id>|r<round>|<actorId>|<purpose>[#<n>]"`. Purposes are an enum
(`variance`, `crit`, `status`, `target`, `loot`, `affix`…). Because each roll is addressed by name:

- adding a new roll never shifts existing rolls (content patches do not reshuffle an in-progress battle);
- evaluation order is irrelevant;
- a replay needs only `(seed, intents, versions)`.

Streams [D]: `map`, `encounter`, `loot`, `shop`, `event`, `battle`, `cosmetic`. Cosmetic rolls (particle
jitter, idle animations) must use `Math.random` or a separate stream so visuals can never perturb gameplay.

Luck smoothing [D]: prefer **shuffle bags** over PRD for a phone RPG — a 10-card bag with 2 crit cards is
integer-only, trivially serialisable (`bagIndex`, `bagSeed`), and bounded in both directions (no 0-crit and no
5-crit streaks). Use pity counters for rarity floors (see 1.8).

### 1.3 Modeling a long-lived shared save

Findings:

- Standard migration pattern: an object of migrations keyed by version number, run in sequence; a state newer
  than the client is treated as unsupported. [S]
- Chain through every intermediate version rather than jumping; one small hop per version is one thing to test. [S]
- "Frozen version files": once a schema version ships its definition is frozen; changes go in `vN+1` with a
  conversion from `vN` and a unit test. [S]
- Migrations should be pure and return a new object. [S]
- Co-op save complaints in shipped games: host-only campaign progress; guest's quests, loot or saves not
  persisting; a "shared progression" mode patched in 18 months after launch to wide relief; uneven free time
  framed as a social problem the game should give tools for. [S]

Proposed collections [D] (namespaced by module id; many small docs, per the brief):

| Collection | Doc id | Writer | Notes |
|---|---|---|---|
| `rpg-core.campaign` | `main` | either, CAS | seed, versions, chapter, region, party resources, clock |
| `rpg-core.heroes` | `<memberId>` | owner (partner may gift) | build, level-independent choices, equipment refs |
| `rpg-core.items` | `<itemUid>` | either | one doc per item instance, materialised rolls |
| `rpg-core.quests` | `<questId>` | either, merge | state machine + counters via atomic increment |
| `rpg-core.flags` | `<chapterId>` | either, merge | story flags grouped per chapter to keep docs small |
| `rpg-core.nodes` | `<regionId>` | either, CAS | map progress for one generated region |
| `rpg-battle.battles` | `<battleId>` | either, CAS | authoritative battle state + round counter |
| `rpg-battle.intents` | `<battleId>.<round>.<memberId>` | owner | one doc per partner per round, no write conflicts |
| `rpg-core.orders` | `<memberId>` | owner | standing orders used when that partner is away |
| `rpg-core.journal` | time-sortable id | either | append-only chronicle (also feeds the activity feed) |

```ts
type Versioned = { v: number };                       // per-document schema version

type Campaign = Versioned & {
  seed: string;                                        // set once at creation, never changes
  engineV: number;                                     // engine rules version that created the save
  contentV: number;                                    // highest content version this save has touched
  minClientV: number;                                  // raise when a breaking migration is written
  chapterId: string; regionId: string;
  partyXp: number;                                     // SHARED: level derives from this for both heroes
  day: number;                                         // local-day index of last daily refresh
  counters: Record<string, number>;                    // pity counters, bag indices (small, bounded)
};

type Hero = Versioned & {
  memberId: string; name: string; classId: string;
  look: HeroLook;                                      // see 1.10
  skillIds: string[];                                  // equipped loadout, max 4
  talentIds: string[];
  equip: Partial<Record<Slot, string>>;                // slot -> itemUid
  bonusStats: Partial<Record<StatId, number>>;         // permanent boosts from story choices
};

type ItemInstance = Versioned & {
  uid: string; baseId: string; ilvl: number; rarity: 0 | 1 | 2 | 3 | 4;
  affixes: { id: string; value: number }[];            // MATERIALISED rolled values
  foundBy: string; foundAt: number; giftedTo?: string; note?: string;
};
```

Rules [D]:

- **Store choices and rolled values; derive everything else.** Level = `levelFromXp(partyXp)`; stats =
  `f(class, level, equipment, talents, bonusStats)`. A balance patch then changes every hero consistently and no
  migration is needed.
- **Materialise loot rolls** (`affixes[].value`) rather than storing a seed. Regenerating from a seed couples
  old items to the generator's current code.
- **Content ids are forever.** Never rename, never reuse. Retire with `deprecated: true, replacedBy: 'id'`; a
  content test asserts every id ever shipped still resolves (keep an append-only `ids.lock.json`).
- **Lazy per-document migration on read:** `migrate(doc) = MIGRATIONS[kind].slice(doc.v).reduce((d, m) => m(d), doc)`,
  then write back with compare-and-set (if the partner migrated first, just re-read).
- **Newer-than-me guard:** if `doc.v > CODE_V` or `campaign.minClientV > CLIENT_V`, show a friendly
  "update to keep adventuring" screen and **write nothing**. This is the one hard block allowed, and it is
  rare because the PWA updates both phones from the same deploy.
- **Additive changes need no version bump:** readers default missing fields (`doc.field ?? default`).
- **Fixture tests:** keep one frozen JSON fixture per shipped version per collection; the test migrates each to
  latest and validates it against the current schema.
- **Size discipline:** battle state under ~4 KB, hero under ~1 KB, item under ~300 B. A year of play at these
  sizes is a few hundred KB.

### 1.4 Turn submission and resolution on compare-and-set

Findings:

- Classic lockstep uses commit–reveal: publish a hash of the action, reveal once all commitments are in; an
  asynchronous variant lets players advance independently until they interact. [S]
- Commit–reveal's known failure is **stalling** — a player who never reveals blocks the other. Audited on-chain
  implementations were flagged for missing reveal deadlines and missing exits. [S]
- Event-sourcing guidance from a digital board-game publisher: store ordered commands, rebuild by replay, put
  the seed in the log as an event, snapshot the previous turn if replay gets long; distinguish commands
  ("PlayCard") from events ("CardPlayed"). [S]
- A poker platform built on event sourcing found the deterministic linear model fine for turn-based play but
  sluggish when every action needed a server round trip — optimistic local application matters. [S]
- The board-game framework above models simultaneous play with "stages" mapping each player to what they may do
  now; `null` means only the current player moves. [S]

Proposed protocol [D] — the platform already supports private-until-revealed documents, so hashing is
unnecessary, and in co-op hiding intents is undesirable (seeing your partner's plan is the fun):

```
battle doc: { v, engineV, contentV, round, phase: 'plan' | 'done', state, lastEvents, resolvedBy, mode }

1. PLAN     Each partner writes rpg-battle.intents/<battle>.<round>.<me>   (own doc → never conflicts)
            Intent docs are visible to the partner immediately (co-op), editable until locked.
2. LOCK     A partner sets intent.locked = true.
3. RESOLVE  Any client that observes "all required intents locked" computes
              next = resolveRound(battle.state, intents, content, seedFor(battle, round))
            and writes the battle doc with compare-and-set on its revision:
              { round: round + 1, state: next.state, lastEvents: next.events, resolvedBy: me }
            CAS loser discards its result and renders the winner's. Both would have computed the same thing;
            in dev builds compare hashes and log a determinism warning on mismatch.
4. PLAY     Both phones animate lastEvents (the absent phone does so whenever it next opens the battle).
```

Properties: idempotent, no host, no clock dependence, survives one phone being offline (the online phone
resolves), and a mismatched app version cannot fork the save because only one result is ever stored.

Avoiding async tedium [D] — a round per partner round-trip would make a 6-round fight take days:

- **Volleys:** each submission queues up to 3 actions with simple conditions; one exchange resolves 3 rounds.
- **Short encounters:** tune standard fights to 3–5 rounds, bosses to 3–4 volleys.
- **Echo mode (never blocked):** `mode: 'duo' | 'echo'`. In echo mode the absent partner's hero is driven by
  their `rpg-core.orders` document, evaluated deterministically inside the reducer. The active partner plays
  whole encounters alone at full pace; rewards go to shared party XP.
- **No reveal deadline needed** because nothing is hidden; a waiting partner can always "continue with echo"
  for the current round (writes an intent on the echo's behalf, flagged `byEcho: true`).
- **Realtime garnish:** when both are online use the ephemeral channel for target-hover previews and a
  "ready" pulse; nothing on that channel affects state.

Standing orders (a small priority list, first matching rule wins) [D]:

```ts
type Order = { when: Cond; use: string /* skillId */; target: TargetRule };
type Cond =
  | { k: 'always' } | { k: 'allyHpBelow'; pct: number } | { k: 'selfHpBelow'; pct: number }
  | { k: 'enemyHasTag'; tag: string } | { k: 'enemyCountAtLeast'; n: number }
  | { k: 'resourceAtLeast'; n: number } | { k: 'partnerUsedTag'; tag: string };
type TargetRule = 'lowestHpEnemy' | 'highestThreatEnemy' | 'lowestHpAlly' | 'self' | 'partner' | 'sameAsPartner';
```

### 1.5 Pure-reducer battle engine

Reference mechanics observed:

- **Conditional turn order** (a classic console RPG): each unit has a counter that falls with agility; after
  acting, the counter resets to base times the action's "rank", so heavy actions delay the next turn; haste and
  slow shift position; the upcoming order is shown on screen *including how the action being considered would
  change it*. Formulas are community reverse-engineered. [S]
- **Banked boost points and shield break** (a modern retro-styled RPG): gain one point per turn, bank up to
  five, spend up to three at once; enemies have a shield counter reduced by hitting weaknesses. A mainstream
  review found the break payoff fleeting and breaking tough enemies a chore. [S]
- **Task-driven party bosses** (a habit-tracking RPG): completed real-life tasks damage a shared boss; damage is
  applied at each member's daily rollover. [S]

Engine shape [D]:

```ts
type BattleState = {
  round: number;
  units: Unit[];                       // array, stable order; heroes first
  timeline: { uid: string; delay: number }[];
  bond: number;                        // shared duo meter 0..100
  flags: string[];
  outcome?: 'win' | 'lose' | 'flee';
};
type Unit = {
  uid: string; side: 'hero' | 'foe'; defId: string; level: number;
  hp: number; maxHp: number; guard: number;         // guard = break gauge
  res: number;                                      // class resource (0..5 banked)
  stats: { atk: number; def: number; mag: number; wil: number; spd: number };
  statuses: { id: string; turns: number; stacks: number; src: string }[];
  cooldowns: Record<string, number>;
};
type Intent = { uid: string; skillId: string; targets: string[]; boost: 0 | 1 | 2 | 3; byEcho?: boolean };

type BattleEvent =
  | { t: 'act'; uid: string; skillId: string }
  | { t: 'dmg'; src: string; dst: string; amount: number; crit: boolean; elem: string; overkill: number }
  | { t: 'heal'; src: string; dst: string; amount: number }
  | { t: 'status'; dst: string; id: string; op: 'add' | 'tick' | 'expire' | 'resist' }
  | { t: 'break'; dst: string } | { t: 'ko'; uid: string } | { t: 'revive'; uid: string }
  | { t: 'duo'; a: string; b: string; comboId: string }
  | { t: 'say'; uid: string; lineId: string }
  | { t: 'end'; outcome: 'win' | 'lose' | 'flee' };

function resolveRound(s: BattleState, intents: Intent[], content: ContentIndex, seed: string):
  { state: BattleState; events: BattleEvent[] };
```

Rules of the reducer [D]:

- Pure, total, never throws on any validated intent; an invalid intent degrades to "guard" plus a dev warning.
- Never mutates its input (use structured cloning at the top, then mutate the local copy freely for speed).
- Emits events in exact presentation order; the UI is a dumb event player. Skipping animations is free.
- All content lookups go through `ContentIndex`; the engine imports no content files (testable with fixtures).
- Turn order [D]: actor = smallest `delay`, ties by higher `spd`, then by `uid` string order.
  After acting: `delay += Math.floor(1000 * skill.rank / (50 + spd))` with `rank` in {50 quick, 100 normal, 150 heavy}.
  Display the next 6 slots and preview the reordering for the skill under the player's thumb.
- Skill effects are a **small data DSL**, not code:

```ts
type Effect =
  | { op: 'damage'; power: number; stat: 'atk' | 'mag'; elem: Elem; hits?: number }
  | { op: 'heal'; power: number; stat: 'mag' | 'wil' }
  | { op: 'status'; id: string; chance: number /* percent */; turns: number }
  | { op: 'cleanse'; tag: string } | { op: 'guardBreak'; amount: number }
  | { op: 'shield'; power: number } | { op: 'delay'; amount: number }
  | { op: 'res'; amount: number } | { op: 'bond'; amount: number }
  | { op: 'if'; cond: Cond; then: Effect[]; else?: Effect[] };
```

Testing the engine (see 1.12 for sources) [D]:

1. **Golden replays:** `fixtures/battles/*.json` = `{ seed, start, intentsPerRound, expectedEvents, expectedHash }`.
   Hash the state after each round; on failure report the first divergent round and event index.
2. **Seed tiers:** 1 seed in the pre-commit smoke test, 50 in the unit run, 1,000 in the nightly/CI balance run.
3. **Invariants after every round** (run inside property tests with random legal intents):
   `0 <= hp <= maxHp`; no NaN, no non-integers anywhere; status turns > 0; timeline contains exactly the living
   units; KO'd units never act; total XP awarded equals the encounter definition; `JSON` round-trip is identity;
   battles terminate within N rounds (enrage or fatigue guarantees it).
4. **Vacuous-pass guard:** each golden fixture asserts that the behaviour it exists for actually occurred
   (for example "at least one `break` event").
5. **Twin-run test:** run every fixture twice in one process and once with the unit array constructed in a
   different order of creation, to catch hidden order dependence.
6. **Monte-Carlo balance gate:** for each encounter, 500 seeded battles with a baseline policy at recommended
   level; assert win rate and median round count sit in the encounter's declared band.

### 1.6 Balancing formulas and level curves

Findings:

- Two families: **subtractive** (`atk - def`) and **divisive** (`atk * k / def` or `raw * K / (K + def)`).
  Subtractive suits tiny, slow-growing numbers and produces cliffs: below a threshold the target is nearly
  invulnerable, above it defense barely matters, and a few extra levels can make the player untouchable. [S]
- Percent-reduction armor has accelerating returns (98% → 99% doubles effective HP); `K / (K + def)` gives
  linear effective-HP returns. [S]
- If attack and defense grow proportionally, damage stays flat while HP grows, so fights lengthen with level —
  usually wanted, but it must be chosen deliberately. [S]
- Resistances stack multiplicatively: two 30% resists give 51%, not 60%. [S]
- The damage formula constrains the stat curves, not the other way round. [S]
- Cubic XP curve family: simplest member is `n^3` (1,000,000 at level 100), siblings reach 800k–1.25M at 100;
  later games use a lookup table. [S]

Proposed integer formula set [D] — every number below was computed in this session [V]:

```
raw      = floor(skill.power * attacker[stat] / 100)            // power 100 = basic strike
mitig    = floor(raw * 100 / (100 + defender.def))              // K = 100
varied   = floor(mitig * (90 + rollInt(seed, key+'|variance', 21)) / 100)   // 90..110 %
crit     = isCrit ? floor(varied * 150 / 100) : varied
elem     = floor(crit * elemPct / 100)                          // 150 weak, 100 neutral, 67 resist
final    = max(1, floor(elem * product(statusPct) / 100^n))     // apply each status multiplier with its own floor
```

Stat curves (class modifiers apply as percent on top):

```
maxHp(L) = 60 + 14 L        atk(L) = 10 + 3 L        def(L) = 8 + 2 L
xpToNext(L)   = 60 + 30 L + 10 L^2          // integer polynomial; cumulative is cubic
encounterXp(L) = 20 + 12 L                  // standard encounter at enemy level L, awarded to the PARTY
foeHp(L)   = floor(3.5 * heroBasicDamage(L))            // one hero needs 3.5 basic hits; a duo ~2 rounds
foeAtk(L)  = 8 + 3 L
```

| Level | XP to next | Cumulative XP | Encounter XP | Encounters to level | Hero HP | ATK | DEF | Basic dmg | Foe HP | Foe hit | Hits to KO hero |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 100 | 0 | 32 | 3.1 | 74 | 13 | 10 | 11 | 38 | 10 | 7.4 |
| 3 | 240 | 260 | 56 | 4.3 | 102 | 19 | 14 | 16 | 56 | 14 | 7.3 |
| 5 | 460 | 840 | 80 | 5.8 | 130 | 25 | 18 | 21 | 73 | 19 | 6.8 |
| 10 | 1,360 | 4,740 | 140 | 9.7 | 200 | 40 | 28 | 31 | 108 | 29 | 6.9 |
| 15 | 2,760 | 14,140 | 200 | 13.8 | 270 | 55 | 38 | 39 | 136 | 38 | 7.1 |
| 20 | 4,660 | 31,540 | 260 | 17.9 | 340 | 70 | 48 | 47 | 164 | 45 | 7.6 |
| 25 | 7,060 | 59,440 | 320 | 22.1 | 410 | 85 | 58 | 53 | 185 | 52 | 7.9 |
| 30 | 9,960 | 100,340 | 380 | 26.2 | 480 | 100 | 68 | 59 | 206 | 58 | 8.3 |

- Level 1 → 30 takes about **403 standard encounters**. At roughly 3 encounters a day that is about 4.5 months,
  which fits "a persistent campaign over months". Quests and bosses paying 3–10x encounter XP shorten it; tune
  with the multiplier, not the curve.
- "Hits to KO hero" staying near 7–8 across all levels is the design check: the curve neither trivialises nor
  spikes. Put that assertion in a unit test.
- Enemy archetype budgets as multipliers on the baseline row: bruiser HP x1.6 / dmg x0.8; glass HP x0.6 /
  dmg x1.4; elite HP x2.5 / dmg x1.2; boss HP x8 / dmg x1.3 with scripted phases at 66% and 33%.
- Under-level catch-up: XP x(100 + 15 * levelsBelowEnemy)% capped at 200%. Over-level: -10% per level, floor 25%.
- Anti-grind without punishment: after the daily "fresh" encounters, further encounters give full loot odds but
  50% XP. No energy gates, no lockouts.
- Out-of-level-band safety: because mitigation is divisive, a hero 5 levels under still deals about 80% of
  expected damage — recoverable, never a wall.

### 1.7 Content schemas

Dialogue findings: one narrative scripting language compiles to a documented low-level JSON runtime format with
diverts and variable pointers as special objects; another writes plain-text nodes holding lines and options and
expects **the game to supply variable storage**; community JSON graph formats use start node, variables block,
nodes with speaker / line id / choices carrying conditions and state changes. [S] For our size a hand-rolled
graph is smaller than either runtime and keeps flags in the synced flag documents.

```ts
type Id = string;                                   // kebab-case, unique per kind, never reused

type SkillDef = {
  id: Id; name: string; desc: string; icon: Id;
  classId?: Id; unlockLevel: number;
  cost: number; cooldown: number; rank: 50 | 100 | 150;
  target: 'foe' | 'allFoes' | 'ally' | 'allAllies' | 'self' | 'partner';
  tags: string[];                                   // e.g. 'wet', 'spark', 'mark' — drive duo combos
  effects: Effect[];
  boost?: { perPoint: Effect[] };                   // extra effects per banked point spent
};

type StatusDef = {
  id: Id; name: string; desc: string; kind: 'buff' | 'debuff'; maxStacks: number; tags: string[];
  mods?: Partial<Record<'atk' | 'def' | 'mag' | 'wil' | 'spd' | 'dmgDealt' | 'dmgTaken', number>>; // percent
  onTurnStart?: Effect[]; onTurnEnd?: Effect[]; onHit?: Effect[]; onExpire?: Effect[];
};

type DuoComboDef = {                                // fires when partner tags line up within one round
  id: Id; name: string; needs: [string, string];    // tag applied by A, tag used by B (either order)
  effects: Effect[]; bond: number; lineIds: Id[];
};

type ItemBaseDef = {
  id: Id; name: string; slot: Slot; minIlvl: number; weight: number;
  base: Partial<Record<StatId, number>>; art: ArtLayerRef[]; classIds?: Id[];
};
type AffixDef = {
  id: Id; kind: 'prefix' | 'suffix'; nameFragment: string; minIlvl: number; weight: number;
  stat: StatId; min: number; max: number; perIlvl: number;        // value = roll(min..max) + floor(ilvl*perIlvl/100)
  slots?: Slot[]; group: string;                                  // one affix per group per item
};

type EnemyDef = {
  id: Id; name: string; archetype: 'basic' | 'bruiser' | 'glass' | 'elite' | 'boss';
  hpPct: number; atkPct: number; defPct: number; spdPct: number;   // multipliers on the level baseline
  weak: Elem[]; resist: Elem[]; guard: number;
  ai: Order[];                                                     // SAME rule format as standing orders
  phases?: { belowHpPct: number; ai: Order[]; sayLineId?: Id }[];
  lootTableId: Id; art: Id;
};

type EncounterDef = {
  id: Id; level: number; waves: { foes: Id[] }[]; biome: Id;
  band: { winPct: [number, number]; rounds: [number, number] };    // asserted by the Monte-Carlo gate
};

type LootTableDef = { id: Id; rolls: number; entries: { weight: number; drop: Drop }[] };
type Drop = { k: 'nothing' } | { k: 'item'; baseTag: string } | { k: 'shells'; min: number; max: number }
          | { k: 'material'; id: Id; min: number; max: number } | { k: 'table'; id: Id };

type QuestDef = {
  id: Id; chapterId: Id; title: string; giver?: Id; requires: FlagCond[];
  steps: {
    id: Id; text: string;
    goal: { k: 'defeat'; enemyTag: string; n: number } | { k: 'reach'; nodeTag: string }
        | { k: 'talk'; dialogueId: Id } | { k: 'collect'; materialId: Id; n: number }
        | { k: 'both'; action: string }                           // each partner must do it once
        | { k: 'realLife'; promptId: Id };                        // optional, never required to progress
    onDone?: StoryOp[];
  }[];
  rewards: { xp: number; shells?: number; pearls?: number; itemBaseTag?: string; flag?: string };
};

type DialogueDef = {
  id: Id; start: Id;
  nodes: Record<Id, {
    who: Id; text: string; next?: Id; ops?: StoryOp[];
    choices?: { text: string; to: Id; if?: FlagCond[]; ops?: StoryOp[];
                who?: 'either' | 'a' | 'b' | 'both' }[];           // 'both' = each partner answers
  }>;
};
type FlagCond = { flag: string; op: 'set' | 'unset' | 'gte' | 'lt'; n?: number };
type StoryOp  = { k: 'flag'; flag: string; n?: number } | { k: 'give'; baseId: Id }
              | { k: 'quest'; id: Id; to: 'start' | 'advance' } | { k: 'bond'; n: number };
```

Design note [D]: enemy AI and partner standing orders share one rule format and one evaluator. That halves the
code, makes enemy behaviour legible to players ("this foe heals when below 40%"), and means the echo partner is
tested by the same suite as the enemies.

### 1.8 Loot generation

Findings (action-RPG lineage, from community wikis and a design article): [S]

- Five decisions in order: does anything drop → rarity/quality → base type → which affixes → numeric values.
- Base item is chosen first, quality second, affixes last.
- **Item level and affix level are separate**; affix level (derived from item level and base quality level)
  gates which affixes may roll. Level requirement is a third, separate value.
- Each affix has its own weighted frequency. One remaster guide: "magic" tier gets 1–2 affixes (50% suffix only,
  25% prefix only, 25% both); "rare" tier 3–6.
- Uniques carry an explicit rarity weight (two rings with weights 15 and 1 are 15:1).
- A newer sequel moved to fixed affix counts per rarity tier.
- Community complaint thread: "find-more-loot" stats make play less fun because they compete with fun stats.

Proposed generator [D]:

```
ilvl      = encounter.level + bonus(elite +1, boss +2)
rarity    = weighted pick over [common 60, fine 28, rare 10, epic 2] (basis: per 100)
            with pity: campaign.counters.sinceRare++ ; force rare at 12, epic at 60; reset on hit
base      = weighted pick among bases where slot allowed and minIlvl <= ilvl,
            weight halved for bases more than 8 ilvl below (keeps drops current)
affixes   = count by rarity [0, 1, 2, 3]; weighted pick without replacement, one per `group`, minIlvl <= ilvl
value     = min + rollInt(key, max - min + 1) + floor(ilvl * perIlvl / 100)
```

Weighted pick is integer-only: `r = rollInt(seed, key, totalWeight)`, walk the array in definition order
subtracting weights. Key every roll: `loot:<battleId>|slot<n>|rarity`, `…|base`, `…|affix#<i>`, `…|value#<i>`.

Two-player rules [D]: every drop event rolls **one item per hero**, class-appropriate ("smart loot"), so nobody
competes; items are giftable with a note; no "find-more-loot" stat at all.

### 1.9 Procedural generation of maps

Findings:

- The deck-building roguelike's map generation uses its own RNG stream; a fan reimplementation places points
  with Poisson-disk sampling. The search did not surface an authoritative description of the original
  algorithm. [S] The widely described community model is a lanes-by-floors grid with several upward paths that
  may merge but not cross, followed by constrained node-type assignment. [K, unverified this session]
- Tile dungeons: BSP (recursive split into rectangles → rooms joined by corridors, the "classic" look),
  drunkard's walk (random-walk tunnelling → caves mixing open and closed space), cellular automata (fast,
  organic caverns), tunnelling. [S]
- An analysis of that roguelike asked whether an unwinnable seed can exist and found extreme ones — generated
  content needs validity constraints, not just randomness. [S]

Proposed region generator [D] — a node graph suits a portrait phone and a turn-based game far better than a
tile map:

```
grid: 4 lanes x 9 rows (portrait, scroll upward). Row 0 = camp, row 8 = boss.
1. Draw P = 4 paths from row 0 to row 7: at each row move lane by -1 / 0 / +1 (keyed roll),
   rejecting a move that would cross an existing edge between the same two rows.
2. Union the paths → nodes and edges. All row-7 nodes connect to the boss.
3. Assign types by weighted pick with constraints:
     fight 45, event 20, rest 10, cache 10, elite 10, shop 5
     - row 1 is always fight; row 4 always has a cache; row 6 always has a rest
     - no elite before row 3; no two rests or two shops consecutive on a path
     - siblings from one parent get different types when possible
4. Validate (retry with attempt counter in the key, max 20, then fall back to a hand-made layout):
     every node reachable from camp and reaching the boss; 12 <= nodeCount <= 22;
     at least one path with a rest before the boss; at least one path with no elite.
5. Two-player layer: tag 2–3 "fork" rows where partners may split (each takes one branch solo and both
   branches' rewards merge), and 1–2 "together" nodes that need both heroes present (duo, or echo at reduced
   Pearl reward).
```

Store only `{ regionId, genV, seedKey }` plus per-node progress; regenerate the layout on load. Because layout
depends on generator code, pin `genV` in the node document and keep old generator versions callable (or
materialise the ~20 nodes — about 1 KB — which is simpler and is the recommendation for v1).

### 1.10 Layered character art generated in code

Findings:

- The large open pixel-character generator began by drawing layers in list order, which broke; a later revision
  gives **each item its own z-position in a JSON definition**, and lets **one item own several layers** (capes,
  some hairstyles, some bodies need a behind-body and an in-front layer). Hats and weapons clip unless hats get
  a back layer and a front layer with the weapon between; splitting weapons into front and back layers removes
  the need for cut-outs. [S]
- A popular avatar library is fully **seed-deterministic** (same seed and options → same SVG), exposes its style
  definition and options as JSON, returns the resolved options alongside the SVG, and randomises element ids to
  avoid collisions — which makes otherwise identical output differ. [S]

Proposed hero art kit [D]:

```ts
type HeroLook = { body: Id; fur: Id; face: Id; ears?: Id; palette: { main: string; accent: string; trim: string } };
type ArtLayerRef = { layer: LayerSlot; shape: Id; tint?: 'main' | 'accent' | 'trim' | 'metal' | 'none' };
```

| z | Layer slot | Notes |
|---|---|---|
| 10 | `cape-back` | owned by back-slot items |
| 20 | `weapon-back` | off-hand, staffs held behind |
| 30 | `tail` | |
| 40 | `body` | base shape from `HeroLook` |
| 50 | `outfit` | chest armour |
| 60 | `arm-back` | |
| 70 | `head` | |
| 80 | `face` | expression swaps here (idle, hit, cheer, KO) |
| 90 | `hat-back` | brim behind head |
| 100 | `hair-ears` | |
| 110 | `hat-front` | |
| 120 | `arm-front` | |
| 130 | `weapon-front` | anchored to the hand anchor of the current pose |
| 140 | `fx` | status auras, level-up sparkle |

- One 64x64 viewBox; every shape is a path string in a shared `shapes` map so repeated parts cost bytes once.
- Recolour with CSS custom properties (`fill: var(--main)`): palettes cost zero extra art.
- Poses are a table of anchor points and limb rotations `{ hand: [x, y, rot], head: [x, y] }`; equipment paths
  are authored relative to their anchor, so every weapon works in every pose.
- Gradient/clip ids must be unique per rendered instance (React `useId`) or two heroes on one screen clash.
- A battle shows at most ~8 units; inline SVG is fine. For lists of many portraits, rasterise once to a canvas
  and cache the bitmap keyed by `hash32(JSON.stringify(look) + equipIds)`.
- Pixel alternative: a 16x16 sprite is a 256-character palette-index string (about 100 B gzipped); render with
  `ctx.fillRect` to an offscreen canvas at integer scale and `image-rendering: pixelated`. Good for items and
  enemies; overlays work by drawing layers in z order onto the same canvas.
- Procedural enemies: body shape x eye set x marking x palette from keyed rolls gives hundreds of variants from
  ~30 parts; elites get an added `fx` layer and a size bump.

### 1.11 Bundle size and lazy content packs

Findings (Vite): [S]

- `import.meta.glob('./content/*.json')` compiles to a map of functions each wrapping a dynamic `import()`;
  the bundler emits one chunk per file. Lazy is the default.
- `{ eager: true }` works identically in dev and silently bundles everything in production — only inspection
  of `dist` reveals it.
- A plain static JSON import lands in the importing chunk (the entry chunk if imported there).
- A file imported by two routes is hoisted into a shared chunk loaded by both.
- Fully dynamic `import()` with an arbitrary template string may not be analysable; the glob form is the
  supported route.

Proposed layout [D]:

```
src/kits/rpg-engine/          engine, formulas, RNG, schemas (types only), validators — no content
src/kits/rpg-content/
  manifest.ts                 tiny, eager: ids → pack, chapter list, content version, pack hashes
  core/                       classes, base skills, statuses, item bases, affixes (loaded on entering Adventure)
  packs/ch01.ts … ch08.ts     enemies, encounters, quests, dialogue, region rules per chapter (lazy)
src/kits/rpg-art/             shapes + palettes (lazy; split hero parts from enemy parts)
```

```ts
const packs = import.meta.glob('./packs/*.ts');                       // lazy
export const loadPack = (id: string) => packs[`./packs/${id}.ts`]().then(m => (m as any).default as Pack);
```

Budgets and tactics [D][K]:

- Targets (gzipped): engine ≤ 25 KB, core content ≤ 40 KB, each chapter pack ≤ 40 KB, art kit ≤ 60 KB.
- Text dominates. A chapter with ~6,000 words of dialogue is roughly 12–15 KB gzipped — affordable; keep ids
  short and avoid repeating boilerplate fields (defaults filled at load by `normalise(pack)`).
- Validation schemas are **dev/test-only**. Do not import the schema library into runtime packs; export plain
  TypeScript types for the app and run validators in tests. This keeps the validator out of the bundle.
- Preload the next chapter's pack when the current chapter passes 80%, and after loading a pack ask the service
  worker to cache it so solo play works offline.
- Add a CI check that fails if any chunk exceeds its budget and if `dist` contains fewer pack chunks than
  `packs/` has files (catches an accidental eager import).
- Large inline data parses faster as `JSON.parse('…')` than as an object literal in most engines [K]; only
  worth it above ~100 KB of data.

### 1.12 Testing and validating content

Findings:

- A simulation testing framework records per-frame inputs plus a state hash per frame, replays, compares the
  final hash and **reports the first divergent frame**; it defines seed tiers from one seed (pre-commit) to
  1,000 (full run) and an invariant checker (overflow, NaN/infinite values). [S]
- A simulation library's testing guide recommends property tests for conservation ("nothing is lost") and
  capacity ("nothing exceeds its maximum"), and warns that replay tests can **pass vacuously** if the fixture
  never exercises the behaviour. [S]
- A developer using property-based tests on a game simulation reports they caught real rule errors. [S]
- Game-data tools validate **references and format** and fail CI on errors; a content-graph checker flags missing
  ids, duplicate ids, and references to ids absent from the target collection. [S]
- A TypeScript schema library validates shape and yields typed results but not cross-file references; those need
  a custom refinement or a post-parse pass. [S]

Content test checklist [D] (one `content.test.ts` that loads every pack eagerly — tests may be eager):

| Check | Rule |
|---|---|
| Shape | every definition parses against its schema; no unknown keys |
| Ids | kebab-case, unique per kind across all packs, present in `ids.lock.json`; no id removed from the lock |
| References | every `skillId`, `statusId`, `lootTableId`, `enemyId`, `dialogueId`, `questId`, art `shape` id resolves |
| Loot | weights > 0; table references acyclic; every table can produce something for both classes |
| Skills | cost and cooldown within bounds; every class has a zero-cost action; every skill is learnable or used by a foe |
| Statuses | every status applied somewhere; `maxStacks >= 1`; percent mods within [-90, +300] |
| Dialogue | start exists; all nodes reachable; every node ends, continues, or offers a choice; no choice set where every option can be gated off simultaneously |
| Quests | step goals reference existing tags; requirement graph acyclic; every chapter's main quest completable from an empty flag set (graph search) |
| Flags | every flag read is written somewhere, and the reverse |
| Encounters | band declared; foes' levels within 2 of the encounter level; Monte-Carlo gate passes |
| Text | name ≤ 22 chars, button ≤ 18, dialogue line ≤ 220 (fits a 360 px bubble); no trademarked names (deny-list) |
| Tone | no gendered partner terms, no assumptions listed in the brief's inclusivity law (deny-list plus review) |
| Art | every equippable has layers; every layer shape exists; z slots valid |
| Region rules | 1,000 seeds per region generate valid maps with zero fallbacks |

### 1.13 Away time and expeditions

Findings: idle-game practice is to compute what would have happened on return; closed-form approximation is
cheap, stepping the real simulation means suppressing UI events and handling achievements firing mid
catch-up; players report broken-looking results after very long absences; some games cap offline gains to
nudge active play, at least one prominent clicker has no cap. [S]

Proposal [D]: no ticking simulation at all. Timed things store `{ startedAt, durationMs, seedKey }` using
server time; on open, anything finished resolves with one keyed roll per reward. Resolution is CAS on the
expedition document so the first phone to open it claims the result for both.

---

## 2. What people love

- **Progress that belongs to both players.** A late patch adding fully shared co-op progression to an action
  RPG was greeted as the feature that should have shipped at launch. [S]
- **One party, two voices.** A much-praised co-op RPG lets the two players disagree inside dialogue and resolve
  it in-game; reviewers single out making choices together and watching each other's personality show. [S]
- **Combos across players.** Elemental set-up / pay-off between partners is the most cited tactical joy. [S]
- **Asymmetric roles** (one melee, one caster; enemies only one role can hurt) that force talking to each other. [S]
- **Forgiveness:** instant partner revive after failure, drop-in / drop-out. [S]
- **Loot as a shared decision**, not a race. [S]
- **A visible turn order that previews the consequence of the action under your thumb.** [S]
- **Banking a resource for a big turn** — simple rule, large expressive range. [S]
- **Seeded determinism players can trust and replay**; whole communities form around seed analysis. [S]
- **Real-life effort turning into shared boss damage.** [S]
- **Being able to see enemy rules** — legible AI reads as fair. [D inference]

## 3. What people complain about

- **Host-only or host-biased progression:** guest loses quests, loot or saves; second player has no
  progression; co-op partner must replay the story. Repeated across many titles. [S]
- **Partners with different free time drifting out of sync**, with no tools to negotiate pace. [S]
- **Being punished for a partner's lapse:** in the habit RPG, one member's missed daily tasks damage everyone,
  including members who are resting, at unpredictable times, and the offender takes damage twice. Communities
  advise avoiding boss quests entirely. [S] This is exactly the guilt dynamic the brief forbids.
- **Break/stagger systems that feel like chores** on tough enemies with a fleeting payoff. [S]
- **Randomness that feels rigged:** correlated streams, streaky crits. [S]
- **Defense cliffs:** grinding a few levels makes the player invincible, or an enemy unhittable. [S]
- **Offline catch-up that produces nonsense** after long absences. [S]
- **Stalling in simultaneous-turn games** when the other side never commits or reveals. [S]
- **"Find more loot" stats** crowding out fun stats. [S]
- **Latency on every action** in strictly server-ordered turn games. [S]

---

## 4. Ideas for Otter Half (original, two-player)

1. **Echo partner with authored standing orders.** Each partner writes 4–6 "if … then …" rules for their hero.
   When they are away their hero still fights as an echo using those rules, and the battle log quotes the rule
   that fired ("Your rule 'heal Mo under 40%' saved the day"). Editing your orders is itself a little gift.
2. **Volley turns.** Queue three actions per submission; one async exchange resolves three rounds, and a
   normal fight is one or two exchanges. Both phones replay the same event log as a 20-second "episode".
3. **Tide Combos (tag set-up / pay-off).** Skills apply tags; when a partner's skill consumes the other's tag
   within the same round a named duo move fires, fills the shared Bond meter and is recorded in a combo
   codex. The codex shows undiscovered silhouettes to hunt for together.
4. **Shared boost pool, "pass the current".** Banked points live in one pool both heroes draw from. Passing is
   a visible, tappable act — a tiny in-battle gesture of trust.
5. **One party level, two builds.** XP is a single shared number; level derives from it for both heroes. There
   is never a gap to catch up on; individuality comes from class, talents and gear.
6. **Fork and reunite maps.** Regions contain marked forks where each partner takes a branch solo; both
   branches' loot and story snippets merge at the reunion node, where each reads the other's "postcard" from
   their branch (an auto-written summary from the event log plus one line the partner typed).
7. **Two-voice dialogue.** Story choices are marked either / A / B / both. For "both" choices each partner
   answers privately (private documents); the scene continues with a reaction written for the *combination*,
   including affectionate "you disagreed" branches. No answer is ever wrong.
8. **Paired loot with gifting.** Every drop rolls one item per hero. Any item can be wrapped with a note and
   gifted; gifted gear shows a small ribbon forever and gains a minor "cherished" bonus while both equip
   something the other gave.
9. **Kindness-powered boss, never punishment.** Real-life activity from the rest of the app (goals done,
   rituals, daily questions answered) charges a shared "tailwind" that *adds* opening damage to the weekly
   boss. Doing nothing subtracts nothing and the boss never attacks because someone was busy.
10. **Campfire recap.** On opening Adventure after your partner played, a 10–15 second replay of their
    highlights (biggest hit, closest call, funniest line) generated from stored events — being apart still
    feels like playing together.
11. **Seed souvenirs.** A finished region can be kept as a keepsake card (seed, route taken, date, a
    partner-written caption) in Memories, and replayed later as a time-attack "remember when" run.
12. **Legible foes.** Enemy behaviour uses the same rule cards as standing orders, and scouting reveals them one
    card at a time. The couple plans around visible rules rather than hidden numbers.
13. **Bond gear set bonuses across two heroes.** Sets are split: one hero wears the lantern, the other the
    hook. The bonus is active only while both halves are equipped, encouraging trading and co-planning.
14. **Trust fall: private plans.** An optional battle modifier where intents are hidden until both lock
    (private documents), with bonus Pearls for accidental combos. Offered only as a playful opt-in, never the
    default.
15. **Shuffle-bag luck shared by the couple.** Crits come from a visible 10-card bag shared by both heroes; you
    can see how many lucky cards remain and decide together who should take the next swing.
16. **Camp between nodes.** Rest nodes are tiny conversation prompts as well as heals: each hero asks the
    other one light question drawn from a pool; answering (in real life or typed) grants the well-rested buff.
    Skippable with no penalty.
17. **Chronicle that writes itself.** The append-only journal turns events into a storybook of the campaign with
    both heroes' names, exportable as a keepsake at chapter end.
18. **Difficulty by consent.** Either partner can propose "gentler" or "spicier" encounter tuning; it applies
    only when both agree, and gentler never reduces story or loot — only bragging-rights badges differ.

---

## 5. Suggested module split (for the planner)

| Module | Size | Contents | Pure units to test |
|---|---|---|---|
| `rpg-engine` (kit) | L | RNG, formulas, reducer, rule evaluator, loot and map generators, migrations, types | all of it |
| `rpg-content` (kit) | L–XL, split by pack | core defs + chapter packs + manifest + validators (test-only) | content suite, Monte-Carlo gate |
| `rpg-art` (kit) | M–L | layer compositor, shapes, palettes, poses, enemy part generator | z-order, id uniqueness |
| `rpg-hub` | M | campaign home, chronicle, recap, party sheet | — |
| `rpg-hero` | M | hero creation, loadout, talents, standing-orders editor | orders validation |
| `rpg-map` | M | region map, node screens (rest, cache, shop, event) | node state transitions |
| `rpg-battle` | L | battle screen, intent planning, event player, CAS resolve loop | resolve loop with fake store |
| `rpg-story` | M | dialogue player, two-voice choices, quest log | dialogue runner |
| `rpg-gear` | M | inventory, compare, gifting, crafting | — |

Risks: (1) reducer scope creep — freeze the Effect DSL early; (2) content volume — the builder must write
packs, so keep schemas terse; (3) determinism regressions — the twin-run and golden tests must be in the
default test command from day one; (4) CAS loops — always re-read and re-derive after a failed CAS, never retry
the stale write.

---

## 6. Caveats on this research

- Most [S] items come from search-result summaries rather than full page reads; forum and wiki claims are
  practitioner opinion or community reverse-engineering, not official documentation.
- The boardgame-framework leak issue's fix status was not checked.
- The roguelike's exact map algorithm, fast-check specifics, and the `JSON.parse` performance claim were not
  verified this session.
- No runtime code was written into the project; the snippets above were executed only in a scratch Node process.
- The proposed numbers are a starting point computed from the formulas, not playtested.

---

## 7. Sources

Determinism and RNG
- https://emanueleferonato.com/?p=15615
- https://gist.github.com/justmoon/89b4945b80e1caaa79fbc1500dea63e8
- https://warman.pages.dev/blog/determinism-in-a-lockstep-simulation
- https://www.gamedeveloper.com/programming/osmos-updates-and-floating-point-determinism
- https://developers.rune.ai/blog/making-js-deterministic-for-fun-and-glory/
- https://dev.to/shaisrc/deterministic-physics-in-ts-why-i-wrote-a-fixed-point-engine-4b0l
- https://codeberg.org/perplexdotgg/bounce/issues/8
- https://macwright.com/2020/02/14/math-keeps-changing
- https://bugzilla.mozilla.org/show_bug.cgi?id=1775254
- https://www.freecodecamp.org/news/i-found-a-bug-in-v8s-exponentiation-operator-dcddfa5b8482/
- https://esdiscuss.org/topic/es6-accuracy-of-special-functions
- https://github.com/nferris165/RngFix
- https://tck.mn/blog/correlated-randomness-sts2/
- https://www.gamesradar.com/games/roguelike/slay-the-spire-2-lies-about-its-rng-rabid-fan-declares-in-6-600-word-essay-i-think-it-would-be-pretty-bad-for-the-game/
- https://oohbleh.github.io/losing-seed
- https://github.com/yurkth/stsmapgen
- https://liquipedia.net/dota2/Random_Number_Generation
- https://diplograph.net/notes/games/randomness/dota-2-prd
- https://gist.github.com/ManuelBlanc/b2fa83a8b6c99ed2fa973d52dd026be5
- https://teamsmurf.com/pseudo-random-distribution-dota-2/

Turn protocols, event logs, frameworks
- https://en.wikipedia.org/wiki/Lockstep_protocol
- https://codehawks.cyfrin.io/c/2025-04-rock-paper-scissors/s/344
- https://arxiv.org/abs/2005.04883
- https://ssdoc.asmodee.net/best-practices.html
- https://pycoders.com/link/5545/web
- https://github.com/boardgameio/boardgame.io/blob/main/docs/documentation/random.md
- https://github.com/boardgameio/boardgame.io/blob/main/docs/documentation/secret-state.md
- https://github.com/boardgameio/boardgame.io/blob/main/docs/documentation/stages.md
- https://github.com/boardgameio/boardgame.io/issues/1345

Save versioning
- https://github.com/rt2zz/redux-persist/blob/HEAD/docs/migrations.md
- https://gist.github.com/lafiosca/a992fa57dc2bb871108fbfc1ef1ad93e
- https://decnet-games.github.io/SaveSystemPro-Doc/docs/features/version-migration.html
- https://docs.rs/cuqueclicker/1.2.1/cuqueclicker_lib/save/
- https://laruss.github.io/react-text-game/migrations
- https://redux-remember.js.org/usage/migrations/

Battle systems and formulas
- https://grayfox96.github.io/FFX-Info/game-mechanics/ctb
- https://giantbomb.com/wiki/Concepts/Conditional_Turn_Based_Battle
- https://www.nintendolife.com/guides/octopath-traveler-beginners-faq-best-characters-breaks-and-boosts-and-path-actions-explained
- https://techradar.com/reviews/octopath-traveller-2-review-less-than-the-sum-of-its-parts
- https://rpgmaker.net/forums/topics/21673
- https://rpgmaker.net/forums/topics/19829
- https://toolhub-c14.pages.dev/articles/rpg-damage-formulas/
- https://jmargaris.substack.com/p/you-smack-the-rat-for-damage
- https://gamedeveloper.com/design/number-punchers-how-i-final-fantasy-i-and-i-dragon-quest-i-handle-combat-math
- https://bulbapedia.bulbagarden.net/wiki/Experience
- https://bulbapedia.bulbagarden.net/wiki/Damage
- https://www.smogon.com/dp/articles/damage_formula
- https://pokemondb.net/pokebase/326552/why-do-my-damage-calculations-differ-from-those-bulbapedia

Loot and procedural generation
- https://www.gamedeveloper.com/design/defining-loot-tables-in-arpg-game-design
- https://wiki.projectdiablo2.com/wiki/Item_Affixes
- https://diablo2.diablowiki.net/V1.09_Item_Generation
- https://maxroll.gg/d2/items/base-items
- https://www.icy-veins.com/d4/gear-systems-and-itemization-overview
- https://us.forums.blizzard.com/en/d2r/t/mf-makes-game-less-fun-remove-it-from-items/71520
- https://github.com/AtTheMatinee/dungeon-generation/blob/master/README.md
- https://github.com/vanreusVU/Procedural-Map-Generation
- https://pure.tudelft.nl/ws/files/45041707/chapter03.Online.pdf
- https://habr.com/en/articles/354826

Dialogue and content tooling
- https://github.com/inkle/ink/blob/b1d54e7444713a84770c2df1dbc6fdc83706d7aa/Documentation/ink_JSON_runtime_format.md
- https://docs.yarnspinner.dev/2.3/getting-started/writing-in-yarn/lines-nodes-and-options
- https://wiki.gdevelop.io/gdevelop5/all-features/dialogue-tree/
- https://gamedevware.github.io/charon/advanced/validation.html
- https://pypi.org/project/godot-content-graph-doctor/0.1.1/
- https://unpkg.com/zod@4.6.7/README.md

Testing
- https://docs.rs/jugar-probar/1.0.4/src/jugar_probar/simulation.rs.html
- https://docs.rs/jugar-web/0.1.3/jugar_web/simulation
- https://andymai.github.io/elevator-core/testing.html
- https://www.offerzen.com/blog/ensuring-that-my-super-fast-simulation-was-simulating-the-right-thing-property-based-testing

Character art
- https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator
- https://lpc.opengameart.org/node/86658
- https://github.com/Orval1/Universal-LPC-Spritesheet-Character-Generator
- https://www.dicebear.com/how-to-use/js-library/index.md
- https://www.dicebear.com/llms.txt

Bundling
- https://vitejs.dev/guide/features
- https://www.qwik.dev/docs/cookbook/glob-import/
- https://github.com/vitejs/vite/issues/14102
- https://inertiajs.com/docs/v2/advanced/code-splitting

Co-op sentiment, habit RPG, idle catch-up
- https://www.gamesradar.com/games/action-rpg/it-took-18-months-and-over-50-updates-but-lords-of-the-fallen-finally-added-the-one-feature-i-wanted-from-this-soulslike-rpg-at-launch-full-shared-progression-co-op
- https://steamcommunity.com/app/1501750/discussions/0/599652573256888887
- https://www.nme.com/news/redfall-will-only-track-campaign-progress-for-co-op-sessions-host-3249082
- https://butwhytho.net/2023/12/avatar-frontiers-of-pandora-co-op-review
- https://co-optimus.com/review/1127/page/2/realms-of-ancient-war-co-op-review.html
- https://steamcommunity.com/app/1230530/discussions/0/6363075944119256933
- https://forum.norestforthewicked.com/t/co-op-suggestion-provide-tools-to-support-player-negotiation-rather-than-fixed-solutions/20665
- https://www.redbull.com/au-en/best-co-op-games-for-couples
- https://gamegeeker.com/editors-picks/co-op-rpg-for-couples?market=US
- https://www.thegamer.com/best-turn-based-coop-rpg-games/
- https://habitica.fandom.com/wiki/Death
- https://habitica.fandom.com/wiki/FAQ
- https://habitica.fandom.com/wiki/The_Keep:United_Knights_of_Habitica
- https://blog.clickerheroes.com/?p=1902
- https://gamedeveloper.com/design/the-math-of-idle-games-part-i
- https://itch.io/post/14654594
