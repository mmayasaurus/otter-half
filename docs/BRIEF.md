# Otter Half — Product & Platform Brief

This brief is binding for everyone researching, designing, or building any part of the app.
Exact code-level APIs live in `docs/PLATFORM.md` (written separately); this file is the *what* and *why*.

## 1. What we are building

A private, installable phone web app (PWA) for **exactly two people — a couple**. Working title: **Otter Half**
(sea otters hold hands while they sleep so they don't drift apart).

Four pillars:

1. **The Cove** — a self-care companion world for two. Each partner has their own otter. The otters share a home.
   Real-life self-care (goals, check-ins, reflections, calm exercises) and everything else you do in the app
   feeds the otters' energy, growth, and their shared world.
2. **Together** — everyday couple life: messaging, shared lists, calendar and countdowns, daily questions,
   love notes, memories, date ideas, decisions, and small rituals of connection.
3. **Play** — a large arcade of original games for two: word games, puzzle and arcade games, tabletop classics,
   party and conversation games.
4. **Adventure** — one deep, long-term co-op RPG: each partner creates a hero and they play a persistent
   campaign together over months.

Who it is for: two adults in a relationship, on their phones, sometimes in the same room and sometimes apart,
very often **asynchronous** (one plays now, the other tonight).

Design laws:

- **Built for two.** Every feature has a real two-player model: co-op, versus, async turns, or shared state.
- **Never blocked by an absent partner.** Each feature stays enjoyable when the partner is offline or busy
  (solo modes, AI stand-ins, async turns, things to prepare for later).
- **Warm, playful, cozy, a little witty.** Never guilt-trippy, never clinical, no streak-shaming, no nagging,
  no surveillance of one partner by the other.
- **Inclusive.** Gender-neutral copy; no assumptions about orientation, marriage, kids, religion, drinking,
  income, living together, or ability.
- **PG-13 by default.** Any spicier content tier exists only as an opt-in that *both* partners switch on.
- **Private.** No ads, no monetization, no email accounts, no social network. A couple's space is theirs alone.
- **Not medical.** Self-care content is supportive and evidence-informed, never diagnostic or therapeutic advice.

## 2. Originality rules (hard requirements)

- Study existing apps and games for **mechanics, feature categories, UX patterns, and what users love or hate.**
  Then design **original** features: our own names, art, copy, content, levels, item catalogs, and visual identity.
- Never reproduce another product's name, characters, artwork, music, text, item lists, level designs, or
  distinctive look. Nothing here is a "clone" of anything.
- Traditional public-domain games (chess, checkers, reversi, mancala, classic card and dice games …) are fine
  under generic names. Avoid trademarked names: say "Four in a Row", "Sea Battle", "Yacht dice", "Crazy Eights".
- Research notes describe structure ("energy earned from completing goals powers timed expeditions that return
  story snippets and collectibles"), not proprietary text or catalogs.
- Every piece of shipped content — questions, prompts, trivia, stories, item names, level layouts — is freshly written.

## 3. World and vocabulary (shared by all features)

- The couple's private space is **the Raft**. It has exactly two members ("partners").
- Each partner has **their own otter**: their avatar and companion everywhere in the app (home, chat, games).
- The otters' shared home is **the Cove**.
- Currencies: **Shells** (common; either partner earns them from goals, games, and rituals) and **Pearls**
  (rare; earned only by doing things *together* — both partners completing something the same day, co-op wins,
  shared milestones). The couple as a whole has a **Bond level** (shared XP).
- Every feature lightly feeds this loop through platform services: small Shell rewards at natural milestones,
  notable moments posted to the shared activity feed. Never invent a separate currency.

## 4. Platform (what features can rely on)

Stack: React 19 + TypeScript + Vite + Tailwind CSS v4 single-page PWA hosted on Netlify. Backend: one Cloudflare
Worker with a D1 (SQLite) database and one Durable Object per Raft for realtime WebSockets.

**There is no per-feature backend code.** Features are pure client modules built on the platform SDK:

- **Synced documents.** Collections of small JSON documents shared by both partners, live-updating on both
  phones, with optimistic local writes and an offline cache. Operations: set, merge (patch), atomic numeric
  increment, delete, and **compare-and-set** (write only if the document revision is unchanged) for turn-based
  moves. A document can be **private to its author** (hidden from the partner until revealed) — for secret
  words, hidden hands, surprise notes, private journals.
- **Realtime channels.** Low-latency ephemeral messages between the two phones while both are online (cursors,
  live game inputs, typing indicators), plus **presence** (is my partner online, and where in the app).
- **Server time, time-sortable ids, image blobs** (photos compressed on the phone, at most about 1.5 MB each).
- **Identity.** Exactly two members, each with id, display name, color, and otter appearance.
- **Platform services.** Rewards (Shells / Pearls / Bond XP with daily caps), notifications and an inbox
  ("your turn", nudges; web push later), the shared activity feed, per-feature stats and head-to-head records,
  streak and local-day helpers, deep links to any screen.
- **Core kits.**
  - UI kit: the design system's components.
  - Match kit: turn-based game framework — create a match, alternate turns with compare-and-set, "your turn"
    notifications, rematch, resign, history, and a lobby screen.
  - Live kit: realtime sessions — ready check, synced countdown, host-authoritative state relay.
  - Game kit: canvas game loop, touch input, seeded random numbers, synthesized sound effects, haptics, particles.
- **Domain kits.** A domain may define shared kits its features depend on (otter art kit, playing-card kit,
  board kit, word kit with dictionary, RPG engine …).

Hard technical constraints:

- **No runtime AI, no third-party APIs, no external assets or CDNs.** All art is SVG / CSS / canvas drawn in code
  (or emoji), all sound is synthesized with WebAudio, all content ships as bundled data files.
- **Module boundary.** Each feature is one self-contained module in `src/features/<module-id>/` (its own screens,
  logic, content, tests), lazy-loaded at route `/f/<module-id>`. A module imports only from the platform
  (`@/core/*`) and the kits it declares. Kits live in `src/kits/<module-id>/`.
- **Module ids** are kebab-case and start with the domain prefix: `pet-`, `us-`, `word-`, `arcade-`, `table-`,
  `party-`, `rpg-`, `meta-`.
- **Data naming.** Collections are namespaced by module id, for example `us-lists.items`. Model lists as many
  small documents, not one big array, so both partners can edit at once without overwriting each other.
- **Phone first.** Portrait, 360–430 px wide, touch only, thumb-reachable controls, safe-area aware, 60 fps on
  mid-range phones, usable offline for solo parts. Data stays small: thousands of small documents, not megabytes.

## 5. Spec template

Each module spec lives at `docs/specs/<domain>/<module-id>.md` with these sections:

1. **Summary and fantasy** — 2–4 sentences; why it is fun or meaningful for two.
2. **Modes and two-player model** — co-op / versus / async turns / realtime; exactly what happens when the
   partner is away.
3. **Screens and flows** — each screen: purpose, key elements, interactions, empty / loading / error states.
   (For a kit: the public API instead — exported types, functions, components with props, usage examples.)
4. **Rules and mechanics** — complete and precise, so a developer implements without guessing: edge cases,
   scoring, tie-breaks, win conditions, timers, numbers.
5. **Data model** — collections and document shapes (TypeScript-style), which documents are private, which
   writes use compare-and-set, which messages are ephemeral channel traffic.
6. **Content needed** — word lists, question banks, levels, item catalogs: structure, quantity, tone, and
   5–10 original examples (the builder writes the full set).
7. **Rewards, notifications, activity-feed moments, stats tracked.**
8. **Juice and delight** — animation, sound, haptics, otter cameos.
9. **Accessibility and settings.**
10. **Acceptance checklist** — 10–20 verifiable bullets, including a two-phone scenario.
11. **Build notes** — size, suggested file breakdown, pure-logic units that need unit tests, risks, and a clear
    "v1" versus "later" split.

## 6. Sizing

S ≈ 300–600 lines of code · M ≈ 600–1500 · L ≈ 1500–3000 · XL ≈ 3000+.
Anything XL must be split into a kit plus several features so different engineers can build in parallel
without touching each other's files.
