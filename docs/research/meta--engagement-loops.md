# Research: Healthy engagement, economy and progression design

Domain: cross-cutting systems (`meta-`) — economy, home, onboarding, notifications.
Angle: healthy engagement loops, dual-currency economy, streaks without guilt, progression pacing.

How to read this file

- **[S]** = found in this session's web searches (source in section 8). **[K]** = researcher's prior knowledge, not
  re-verified today. **[R]** = this researcher's recommendation (original design, not copied from any product).
- Direct page fetches were blocked in this session (hosts not on the network allowlist), so findings rest on
  search-result summaries. Numbers attributed to other products are indicative; verify before quoting them anywhere.
- All Otter Half names and numbers below are original proposals. Nothing here reproduces another product's text,
  catalog or art.

---

## 1. Inventory of findings

### 1.1 Companion-pet self-care loop (the leading self-care pet app)

| Mechanic | What was found | Tag |
|---|---|---|
| Core loop | User sets small wellness goals; completing each grants "energy" to the pet; reaching a daily energy threshold sends the pet on an outing; outings drive the pet's growth stages (baby to adult) and return discoveries. | S |
| Soft currency | Goals, daily quests and seasonal events grant a common currency spent on clothing, furniture and accessories. Reported sizes: about 25 per completed daily quest; a small weekly milestone of about 20 for doing a goal type on two days. | S |
| Missed days | Widely praised: the pet does not suffer, starve or die when the user skips a day. A 2026 review found no pet-death mechanic in support docs. | S |
| Streaks | A streak exists. Protection: "pause mode" freezes the whole app for a chosen number of days and preserves the streak; streak repairs are limited (wiki: only 2 in a row; a purchased repair costs about 1,000 of the common currency; third-party sites say a free repair is earned roughly every three outings). Without a repair the streak is lost for good. | S |
| Monthly event | A track listing every day of the month; fully energising the pet that day claims that day's reward (mystery chest with random clothing/furniture, about a 12% chance of currency instead). A premium second track exists. The headline collectible companion unlocks on day 20 for subscribers and day 25 for free users, i.e. roughly 83% attendance for free users. Short grace period after the event to claim earned rewards. Missed items sometimes return to shops, but this varies by event. | S |
| Social | Friends list, sending short supportive gestures (hug, high-five, kind thought) that arrive as a message plus a visit from the sender's pet; visiting friends' homes; shared goals with friends on the paid tier. Free tier limits gestures. | S |
| First-run clarity | A review said the app did not explain energy, outings, the currency or levelling; another user called the two resources confusing at first. | S |
| Monetisation friction | Upgrade prompt during onboarding; billing and crash complaints on review sites (small samples). Not relevant to us except as a reminder that upsell prompts poison a self-care tone. | S |

### 1.2 Streak systems

| Finding | Detail | Tag |
|---|---|---|
| Loss aversion is the stated engine | The largest language-learning app explicitly credits loss aversion for streak power, and pairs it with "slack": streak freezes (now up to two equipped at once), citing university research that some slack toward a goal motivates more than a rigid rule. | S |
| Shared streaks | Its friend-streak feature: up to 5 friends, a separate streak per friend, each person just does their normal daily lesson, the app offers a few chances to nudge. Company-reported: users with at least one friend streak are 22% more likely to finish their daily lesson (correlation, not an experiment). | S |
| Critique | A design study of 859 streak designs argues streaks are mostly about losing, and that the fear they rely on is not supported: missing one day has almost no effect on whether a habit sticks. | S |
| Habit science | Habit-formation research (Lally et al., 2010): automaticity took a median of about 66 days with a very wide range (18 to 254); a single missed opportunity did not materially derail formation. | K |
| Streak harm, social | Survey of 2,483 early adolescents: maintaining messaging streaks correlates (weakly) with problematic phone use, FOMO and lower self-control. Qualitative: pressure to keep a streak because breaking it signals "you don't like me any more". Another study: 35% rated streaks very important; some put streaks before sleep. | S |
| Streak harm, personal | Commentary: a broken streak is disheartening; some people abandon the underlying habit entirely once it breaks. Calls for an on/off switch for streaks; at least one habit tracker markets itself as streak-free. | S |
| Platform-level slack | A major fitness platform added the ability to pause activity streaks and set different goals per weekday (rest days) in 2024. | K |
| Why this matters for couples | In a two-person app a broken shared streak has an obvious culprit. The relationship-signalling problem observed in messaging streaks is strongest exactly here. | R |

### 1.3 Daily rewards, quests and events

| Finding | Detail | Tag |
|---|---|---|
| Dualistic experience | Peer-reviewed survey of 178 players (CHI PLAY 2022): engagement rewards (daily logins, daily quests, login streaks) are experienced as motivating by some, and as FOMO, obligation or a chore by others; skeptical players read them as dark patterns. Recommendations include treating engagement rewards as optional bonuses and designing around the potential for missing out. | S |
| Structure matters more than existence | Secondary write-up: the problem is how daily rewards are structured, i.e. how freely the player can choose when and how often to play. | S |
| Battle-pass FOMO | Time-limited tracks whose items vanish at season end push people to play to avoid loss; widely criticised as burnout fuel. | S |
| Non-expiring tracks | Several well-regarded games let old season tracks remain available forever, or fold past-season rewards back into normal play. Players cite this as respectful. | K |
| Real-time cozy routines | The best-known cozy life sim runs on the real clock: shops rotate daily, a handful of things reset once per day, a kiosk gives growing bonuses the more days you check in, seasonal events come round yearly. Guides call the daily tasks "chores" that are nevertheless pleasant because nothing bad happens if you skip. | S |
| Proposed alternatives | Carry over missed daily challenges; recurring rather than deadline-locked reward windows; self-paced progress. | S (opinion) |

### 1.4 Dark-pattern taxonomy for games (what to check every feature against)

Academic taxonomy (Zagal et al. 2013, extended later) [S]:

| Category | Patterns | Otter Half risk |
|---|---|---|
| Temporal | Grinding; playing by appointment (come back at a set time or lose out); countdown timers; daily rewards that reset | Expeditions, seasonal tracks, daily question |
| Monetary | Pay to skip, artificial scarcity, premium currency obfuscation | None (no monetisation) but artificial scarcity can still appear in Pearl pricing |
| Social | Social obligation, exploiting relationships to drive play, pressure to recruit or compete | Very high: the entire app is a relationship |
| Psychological | Loss aversion, variable-ratio rewards, invested-value traps, guilt-tripping copy (confirmshaming), badge-count inflation | Streaks, mystery chests, notifications |

Cautionary example for couples [S]: in a popular habit RPG, a member's missed daily tasks deal damage to the
**whole party** during boss quests; the "rest" setting pauses your own damage but you still take damage from
party-mates. Reviews say watching health drop is "more stressful than motivating" and advise agreeing expectations
with whoever shares the consequences. This is the exact shape we must never build: one partner's bad day harming
the other partner's progress.

### 1.5 Economy design

| Principle | Detail | Tag |
|---|---|---|
| Four parts | Currencies, faucets (sources), sinks (drains), converters. Model as a bathtub: inflation when faucets outrun sinks. | S |
| Sink lag | Every update tends to add a faucet (daily reward, event reward, comeback reward) while sinks do not grow at the same pace. | S |
| Dual currency roles | Soft currency for routine spending; hard/rare currency kept scarce so it can create meaningful choices. Flooding the rare currency removes scarcity. | S |
| Exchange rate | The soft-to-hard conversion rate is the riskiest lever; a wrong rate lets one currency cannibalise the other. | S |
| Caps | Daily/weekly caps typically sit on a middle or rare tier; loose caps make it indistinguishable from the soft currency. Diminishing returns and scaling costs are the standard negative-feedback tools. | S |
| Level curves | Start from desired time-per-level and expected XP per day, derive the curve, then tune with real data. Polynomial (base x level^2) is the safe default; exponential needs a ceiling. Pace is really set by number of rewarded activities, so tune reward counts before reshaping the curve. | S |
| Achievements | Prefer "measurement" achievements (informational feedback) over pure completion; overused rewards reduce intrinsic motivation; hidden achievements sparingly, for surprise or spoilers only; avoid grinds far beyond normal play (5,000 when normal play needs 500); a platform guideline suggests 40+ achievements spread over the product's life; incremental progress should be visible. | S |
| Motivation theory | Self-determination theory: autonomy, competence, relatedness. Points/levels help when perceived as informational, hurt when perceived as controlling. Meta-analysis of 35 education interventions: small positive effect, gains in perceived autonomy and relatedness, little change in intrinsic motivation. | S |

### 1.6 Couples-app onboarding and pairing

| Finding | Detail | Tag |
|---|---|---|
| Pairing pattern | Standard: invite link plus a 6-character code unique to the first partner, surfaced right after name/photo or after the first onboarding question. Second partner enters it on their own device. | S |
| Code handling | One app uses one-use codes; if expired, simply generate another. Another offers link or 6-digit code entered on the home screen. | S |
| Role confusion | A health app with a partner mode has a help article for people who created the wrong account type and therefore cannot enter a partner code. | S |
| The empty-chair problem | Reviews: "partner still doesn't use the app" after six weeks. A vendor comparison notes that when one partner ignores the invite, the core loop stalls quickly. One community app surprised couples by requiring three connections on the free tier. | S |
| Sync trust | Category-wide complaint: a partner's answer never appearing, one phone updating and the other not. | S |
| What works | Daily question with reveal-on-answer (you only see your partner's answer after giving yours); short explanation of why the question matters; prompts spill into real conversations; low time cost. One purchase covering both partners. | S |
| Catch-up friction | When partners answer on different days it is hard to find what you missed; users ask for a home-screen to-do list. Also: disparity in how thoroughly each partner answers. | S |
| Evidence on dose | An independent university evaluation of a couples app found sustained daily use, not total time spent, was linked to relationship quality. | S |
| Shared pet for two | A co-raised virtual pet app is marketed to couples and long-distance pairs; top complaints are aggressive monetisation and a "your pet is starving" notification paired with a disabled feed button. | S |

### 1.7 Notifications

| Finding | Detail | Tag |
|---|---|---|
| Opt-in rates | iOS initial opt-in roughly 41 to 51% across benchmarks; Android was 81 to 85% when on-by-default, falling to about 67% after the OS started requiring a prompt. | S |
| Engagement | Direct open rates are low single digits (about 3 to 4%) and falling year on year. | S |
| Frequency | "There is no best cadence, only a cap that protects the channel." Start conservative. A vendor claim (unverified): 6 to 10 pushes a week leads to about 30% of users dropping off. Android users tend to opt out after a single unwanted notification. | S |
| Permission timing | Ask after a key action, behind a soft pre-permission explainer in the app's own voice. | S |
| Quiet hours | Compute in the user's own timezone; per-user send time beats one global hour. | S |
| iOS web push | Works only for a web app added to the Home Screen (iOS 16.4+); the permission request must come from a direct tap; no automatic install banner exists on iOS, so install must be coached; other iOS browsers cannot subscribe. Detect install state with the standalone display-mode media query. | S |
| Guilt copy | The "your pet is starving" pattern above is the canonical guilt notification. | S |

---

## 2. What people love

- A companion that is **never harmed by absence**. Skip a day and nothing suffers.
- **Tiny goals count.** Credit for drinking water or getting out of bed; rewards feel like kindness, not grading.
- **Daily ritual with a reveal**: answer first, then see your partner's answer. Low effort, high anticipation, and it
  starts real conversations away from the phone.
- **Short sustained use** over long sessions; the evidence favours a few minutes daily.
- **Slack built in**: freezes, pause mode, rest days. People praise products that forgive.
- **Seeing a friend's or partner's character visit** with a kind gesture; warmth delivered by a character lands
  better than a system toast.
- **Real-time cozy routine**: a few once-a-day things, rotating shop stock, seasonal change, no fail state.
- **Dress-up and decorating** as the main sink: self-expression is the reward.
- **Content that stays available** (non-expiring tracks, returning seasonal items).
- **One home-screen place that says what is waiting for me.**

## 3. What people complain about

- **Streak loss**: demotivating, sometimes ends the habit entirely; limited or purchasable repairs feel like a toll.
- **Obligation**: daily quests as chores, login calendars, tracks demanding 80%+ attendance for the headline reward.
- **FOMO**: items gone forever after a season.
- **Shared punishment**: a teammate's missed tasks hurting you.
- **Guilt notifications**: starving/sad pet, "you're about to lose", too many pushes; one unwanted push is enough for
  many to switch them all off.
- **Unexplained economy** on day one: too many meters and currencies with no explanation.
- **Empty chair**: partner never joins or drifts away and the whole app stalls.
- **Unequal effort becoming visible**: one partner answering thoughtfully, the other in three words; one keeping the
  streak, the other breaking it.
- **Sync distrust**: "did my answer send?".
- **Role/account confusion** during pairing; codes that expire silently.
- **Upsells and paywalls** inside a self-care or relationship context (not applicable to us, but the lesson is to keep
  every prompt in the app free of pressure).
- **Hard to catch up** on what the partner did on a different day.

---

## 4. Design principles for Otter Half [R]

1. **Absence is neutral.** Nothing decays, wilts, starves, expires or resets. Otters nap, they never sulk.
2. **"We" never has a culprit.** No screen, feed item, notification or stat names which partner missed something.
3. **Solo counts, together glows.** A solo day earns about half of a together day. Pearls are the only thing that
   needs both, and nothing functional costs Pearls.
4. **Stopping cues.** The daily loop has an explicit end ("all tucked in"). After it, play stays fun but rewards stop.
5. **Never gate usefulness.** Chat, lists, calendar, every game: available from day one. Only decor, story and
   cosmetics are paced.
6. **Rewards inform, they don't control.** Small, predictable, attached to natural milestones. No reward for mere
   app-opening, no escalating login ladder.
7. **Everything comes back.** Seasonal content returns yearly and old season paths stay walkable.
8. **Attention is the couple's, not ours.** Human messages are delivered; system messages are budgeted and bundled.
9. **Explain the economy in one breath**: "Shells are from anything either of you does. Pearls are from things you
   both do. Bond grows from all of it."
10. **Couple-set intensity.** Each partner picks Light / Regular / Lots; it scales suggested goals and notification
    budget, never rewards.

---

## 5. Recommended numbers [R]

All values are starting points for a central `rewards` config; features should request reward *keys*, never amounts.

### 5.1 Shells (common, per-partner wallet)

Recommendation: each partner has their own Shell wallet (autonomy, and gifting means something). Pearls and Bond are
shared by the Raft.

| Faucet (per partner, per local day) | Shells | Daily limit |
|---|---|---|
| Check-in (morning or evening mood/reflection) | 10 | 2 per day (20) |
| Self-care goal completed | 5 | first 8 goals (40) |
| Otter fully energised (daily energy target met) | 15 | 1 |
| Daily question answered | 10 | 1 |
| Game finished (any result) | 5 | games bucket: 40 per day |
| Game won, co-op cleared, or personal best | +5 | inside the games bucket |
| Together-tool use (list item done, event added, note sent, memory saved) | 2 | utility bucket: 10 per day |
| Adventure (RPG) scene completed | 10 | 2 per day (20) |
| **Repeatable ceiling** | | **150 per partner per day** |

- Typical engaged day: 60 to 90 Shells each. Light day: 20 to 40.
- Uncapped "milestone" Shells (one-off): achievements 25 / 50 / 100 by tier, Bond level-up 50 each, collection set
  complete 60, first time trying any feature 20, weekly Tide Goal tiers 40 / 60 / 100 each.
- Losing a versus game always pays the finish reward. Never pay more for beating your partner than for finishing
  (the +5 win bonus is deliberately tiny).
- Utility actions are capped very low on purpose: paying people to tick grocery items invites spam and turns chores
  into a slot machine.
- Starter grant: 150 Shells each at creation, plus 5 shared Pearls on pairing.

90-day income estimate per couple: about 70 x 2 x 90 = 12,600 repeatable plus about 3,000 milestone = roughly
15,000 to 16,000 Shells.

### 5.2 Pearls (rare, shared purse, together-only)

| Faucet (per Raft) | Pearls | Limit |
|---|---|---|
| Both-in day (each partner did at least one meaningful thing that local day) | 1 | 1 per day |
| Daily question answered by both | 1 | 1 per day |
| Game completed together (co-op clear, or a versus/async match both finished) | 1 | 2 per day |
| Hand-hold ritual (section 7, idea 1) | 1 | 1 per day |
| **Repeatable ceiling** | | **4 per day** |
| Weekly Tide Goal: tier 1 / 2 / 3 | 2 / +2 / +3 | weekly |
| Bond level-up | 5 | per level |
| Couple milestones (10, 25, 50, 100, 200, 365 Together Days; anniversaries; Raft day each month) | 3 to 15 | one-off |

- Typical: 1 to 3 per day, 10 to 18 per week including the weekly goal. About 250 in the first 90 days.
- **No conversion** in either direction between Shells and Pearls. This is what keeps "Pearls mean we did it
  together" true, and it removes the exchange-rate risk entirely.
- Pearls never buy power, convenience, streak protection or anything functional. Only shared-world things.

### 5.3 Prices and sinks

| Sink | Currency | Price band |
|---|---|---|
| Small decor, snacks, stickers, chat reactions packs | Shells | 30 to 80 |
| Otter clothing and accessories | Shells | 100 to 250 |
| Furniture | Shells | 200 to 600 |
| Room themes, wallpapers, game-table skins, card backs | Shells | 800 to 1,500 |
| Wrapped gift for partner (item price + wrapping) | Shells | +10 |
| Lantern Fund (infinite sink, section 7 idea 14) | Shells | 500 per lantern |
| Matching pair items (two-otter sets), couple emotes | Pearls | 5 to 15 |
| Cove features (hammock, tide pool, swing for two) | Pearls | 25 to 40 |
| Cove landmarks (new area, lighthouse) | Pearls | 60 to 100 |

- Pacing check: a furniture piece every day or two, a room theme every week or two, a Pearl feature every two to
  three weeks, a landmark every six to eight weeks.
- Launch catalog should total at least 45,000 Shells and 600 Pearls of goods (about 3x the 90-day income) so nobody
  "finishes the shop" in the first season. Shop shows 8 rotating daily picks plus the full browsable catalog (rotation
  for freshness, never for scarcity: everything is always buyable from the catalog).
- No random-box purchases. Free mystery finds from expeditions are fine; anything bought is shown before buying.
  Duplicates from finds convert to Shells at 50% of item value, and sets use duplicate protection.
- Add at least one new sink for every new faucet in future updates (sink lag is the classic failure).
- Refund window: 10-minute undo on any purchase.

### 5.4 Bond XP and level curve (shared couple level)

| Bond XP source | XP | Limit |
|---|---|---|
| Each partner's check-in | 10 | 1 each per day |
| Each goal completed | 3 | first 8 per partner |
| Both-in day | 20 | 1 per day |
| Daily question, each answer / both answered bonus | 5 / +10 | daily |
| Game finished together | 10 | 4 per day |
| Game finished solo | 4 | 3 per partner per day |
| Love note, memory, or date logged | 5 | 2 per day |
| Adventure scene | 10 | 3 per day |
| Weekly Tide Goal tiers | 30 / 30 / 40 | weekly |
| **Repeatable ceiling** | | **200 per Raft per day** |

Solo-only day: about 40 to 60 XP. Typical together day: about 100. One-off onboarding bonuses total about 300 XP.

Formula: **XP needed to go from level n to n+1 = 50 + 25n + n^2**.

| Level | Cumulative XP | XP for next level | Day reached, light (45/day) | typical (100/day) | heavy (180/day) |
|---|---|---|---|---|---|
| 2 | 76 | 104 | 0 | 0 | 0 |
| 3 | 180 | 134 | 0 | 0 | 0 |
| 5 | 480 | 200 | 4 | 2 | 1 |
| 7 | 916 | 274 | 14 | 6 | 3 |
| 10 | 1,860 | 400 | 35 | 16 | 9 |
| 12 | 2,706 | 494 | 53 | 24 | 13 |
| 15 | 4,340 | 650 | 90 | 40 | 22 |
| 18 | 6,460 | 824 | 137 | 62 | 34 |
| 20 | 8,170 | 950 | 175 | 79 | 44 |
| 25 | 13,600 | 1,300 | 296 | 133 | 74 |
| 30 | 20,880 | 1,700 | 457 | 206 | 114 |
| 40 | 41,990 | 2,650 | 926 | 417 | 232 |
| 50 | 73,500 | 3,800 | 1,627 | 732 | 407 |

(Day columns assume the 300 XP of onboarding bonuses arrive in the first days.)

- Levels 2 to 4 arrive in the first session or two after pairing; a typical couple hits 5 in the first week, 10 in
  about two weeks, 20 near day 80, 30 around seven months, 50 at about two years.
- Bond never decreases. No level cap is needed; after 50 the same formula continues and each level is a keepsake
  (a line in the logbook plus 5 Pearls), not an unlock.
- Every level-up: 5 Pearls, 50 Shells each, one feed moment, one new catalog shelf or cosmetic.
- Do not show per-partner XP contribution anywhere.

### 5.5 Unlock pacing, first 90 days

Rule: **utilities and games are never locked.** Pacing applies to spotlighting (first week) and to content.
Every content unlock uses "level OR day, whichever comes first" so light couples are not starved
(day threshold = about 1.5x the typical-couple day).

| When (level or day) | What opens | Kind |
|---|---|---|
| Day 0 | Otter creator, Cove main room, chat, daily question, lists, starter arcade shelf, goals, first expedition | core |
| Day 0, on pairing | Hand-hold ritual, first Pearl, welcome basket | ritual |
| Days 1 to 7 | One "moving-in crate" per day spotlighting a feature (section 6.3); any crate can be opened early | spotlight |
| L3 / day 2 | Shell shop (first shelf), otter wardrobe | sink |
| L5 / day 7 | Pearl shop, Weekly Tide Goal, dock area of the Cove | sink + weekly loop |
| L7 / day 10 | Expedition region 2, collection journal (first two sets) | content |
| L9 / day 18 | First season path selectable; furniture shelf 2 | seasonal loop |
| L10 / day 24 | Cove area 3 (tide garden); achievements book revealed (already silently tracking) | content |
| L12 / day 36 | Tiny companion critter 1; matching-pair outfits | collectible |
| L14 / day 50 | Expedition region 3; game-table skins | content |
| L16 / day 65 | Cove area 4 (lookout); otter growth stage 2 cosmetics | content |
| L18 / day 80 | Lantern Fund map; companion critter 2 | long-term sink |
| L20 / day 90 | Lighthouse landmark available; "First Season Together" recap keepsake | milestone |

Cadence target: something new every 3 to 5 days in month one, every 7 to 10 days in months two and three, never
more than 10 days without a beat (unlock, season step, or couple milestone) through day 90. After day 90 the
calendar (section 6.5) carries the rhythm.

### 5.6 Together rhythm instead of a breakable streak

Three numbers, in this order of prominence:

1. **Together Days** — lifetime count of both-in days. Only ever goes up. This is the headline number.
2. **Tide Chart** — the last 7 days as seven shells: both-in (pearl-lit), one-in (half-lit), neither (plain sand).
   A rolling window, so there is nothing to "break".
3. **Current run** — consecutive both-in days, shown small, with heavy protection:
   - **Kelp anchors**: up to 2 banked; auto-applied on a missed day with no prompt and no purchase; one regenerates
     after every 5 both-in days. New Rafts start with 2.
   - **Gone ashore** (away mode): either partner, one tap, no reason asked, up to 14 days, renewable. Freezes the run
     and pauses all system notifications for the Raft's shared loops.
   - **Rest days**: each partner may mark up to 2 weekdays as standing rest days; those days never count against the
     run.
   - **When a run ends**: no loss screen. Copy pattern: "A run of 23 — saved in the logbook." The run **resumes where
     it left off** if the couple does any one thing together within 7 days ("pick the rope back up"). After 7 days it
     starts fresh, and the old run is kept as a named keepsake.
   - Entire current-run display can be switched off per Raft; Together Days and Tide Chart remain.

Rules: a partner's day is their own local date with a 04:00 rollover (late nights count for the day they feel like).
A both-in day for date D needs an action stamped D from each partner, each in their own timezone (works for
long-distance couples). Qualifying actions are deliberately easy: check-in, one goal, one turn, one answer, one note.
Run-length rewards stop at 7 (a small weekly keepsake); nothing is ever granted for run lengths beyond a week, so long
runs carry no escalating stakes. Milestones are attached to Together Days instead.

Personal goal streaks: visible only to their owner by default; same anchors and rest-day rules; the partner sees
celebrations only if the owner shares them.

### 5.7 Notification budget

| Class | Examples | Delivery | Budget |
|---|---|---|---|
| A. From your partner, on purpose | Chat message, love note, a "wave" | Immediate; honours personal quiet hours unless sender marks urgent and receiver allows it | Unlimited for chat; waves 2 per day per sender |
| B. Your turn | Async game moves, question waiting, RPG scene ready | Bundled: at most 1 push per 3 hours, collapsing into "3 things waiting on the raft" | Max 3 per day |
| C. From the app | Daily "bottle" digest, expedition returned, weekly recap, season beat | One daily digest at a user-chosen time (default 18:30 local); weekly recap replaces that day's digest | Max 1 per day, 5 per week |
| D. Never sent | Sad/hungry/lonely otter, "about to lose your run", "your partner is waiting on you", partner's inactivity, anything about the other partner's private goals | — | 0 |

- Defaults: quiet hours 21:30 to 08:00 local; class C off until the user picks a time in onboarding; class B on.
- Total system pushes (B + C) hard-capped at 4 per day per person.
- Back-off: three class C pushes in a row not opened means halve the frequency; seven days without opening means
  one warm "the cove is here whenever you like" message, then silence until the user returns. No escalation.
- Permission: ask only from a tap, after the first moment that makes the value obvious (pairing complete, or first
  time a turn passes to the partner). Show a one-screen explainer first with the exact budget above.
- iOS: push requires the app on the Home Screen, so install coaching is part of onboarding step 2. The in-app inbox
  and home "Waiting for you" tray are the baseline and must be complete without push.
- Per-partner controls: each class toggle, digest time, quiet hours, "quiet tide" (mute everything for 1 / 4 / 24
  hours; partner sees at most "napping" if the user allows it).
- App icon badge: count only class A and B items, never promotional or shop items.
- Copy rule: describe what is there, never what is missing. "Your turn in Word Dive" yes; "Sam is waiting" no.

### 5.8 Achievements and collections

- Launch with 60 to 80 achievements in three tiers (25 / 50 / 100 Shells; gold tier also 2 Pearls if it required both
  partners). At most 10% hidden, used for surprise only.
- About 70% are Raft achievements ("we"); 30% personal. Versus achievements are symmetric (earned by playing N
  matches, by each partner winning at least once), never "beat your partner 50 times".
- Thresholds stay within about 2x normal play for the timeframe. No achievement requires more than 7 consecutive
  days; long-horizon ones count cumulative days or actions.
- Progress bars always visible; nothing is missable; nothing is time-limited.
- Collections: sets of 6 to 8 expedition finds; duplicate protection until a set completes; set reward = one decor
  piece + 60 Shells each. Target one set completed every 10 to 14 days for a typical couple.

---

## 6. Loops, onboarding and calendar [R]

### 6.1 Daily loop (2 to 6 minutes each, fully asynchronous)

1. Open: your otter greets you; partner's otter shows what they *chose to share* since you last looked.
2. "Waiting for you" tray: turns, unrevealed answers, notes. One list, most recent first.
3. Check-in (15 seconds) and one to three goals.
4. Daily question: answer, then reveal when both have answered (yesterday's stays answerable for 7 days).
5. Take turns, or a quick solo arcade run.
6. Send the otter out on an expedition with today's energy (returns later with a find and a postcard line).
7. **All tucked in**: when the daily set is done or the cap is reached, the otters float holding paws. Clear end state.

### 6.2 Weekly loop

- **Weekly Tide Goal**: pooled target with three tiers, e.g. 8 / 14 / 20 "together points" (both-in day = 2, solo
  day = 1 per partner, co-op game = 1). Tier 1 is reachable by one active partner alone in a week. Unfinished weeks
  simply end; nothing carries a penalty.
- **Tide recap** on the couple's chosen day: three cards (a moment, a number, a suggestion for the week). Ends with
  one tap to save a keepsake.
- **Featured for the week**: one game and one ritual highlighted; bonus is +5 Shells per play, trivial by design.

### 6.3 Onboarding for two

Partner A (target under 90 seconds to the invite):

1. Name, colour, otter look (three taps, editable later).
2. Name the Raft. On iOS, a single illustrated step to add to the Home Screen (skippable).
3. Invite: share link (deep link carrying a one-time token) plus a 6-character fallback code using an unambiguous
   alphabet (no 0/O, 1/I/L). Valid 7 days, regenerate any time, old code dies on regenerate. The Raft locks at two.
4. **No roles.** Both partners are identical members; there is no "main" account.
5. While waiting, the app is fully usable solo ("solo float"), and A is invited to pack a **welcome basket**:
   pre-answer the first question, write a note, choose one small gift. Home shows a calm "invite sent" chip, not a
   blocking screen, with "send again" and "show code".

Partner B (target under 60 seconds to the first shared moment):

1. Opens link, sees A's otter waving and the Raft name. Name, colour, otter look.
2. Opens the welcome basket. Answers the first question to reveal A's answer.
3. Hand-hold ritual: first Pearl. If A is offline, B leaves their paw print and A completes it later.
4. A gets one notification: "B is aboard." A sees a one-time **"is this your person?"** confirm; declining removes
   the member and voids the token (protection against a mis-sent link).

Afterwards:

- Day 2 or 3: prompt each partner to save their **Raft key** (recovery phrase or QR) since there are no email
  accounts; without it a lost phone means a lost seat.
- If B has not joined after 3 days: one gentle in-app suggestion to resend; nothing further. Solo float never
  degrades, and everything A earns converts normally when B arrives.
- If a partner goes quiet for weeks: the active partner's experience keeps working via solo modes and AI stand-ins;
  no feature announces the absence.

### 6.4 First day and first week

| Day | Spotlight crate | Shared beat | Target state |
|---|---|---|---|
| 0 | Otters, Cove, first goal | Basket, first question reveal, hand-hold | Bond 2 to 3; at most three new concepts shown |
| 1 | Daily question rhythm; decorate with the starter Shells | First furniture placed by each | Each has bought one thing |
| 2 | A quick async game; notification explainer | First "your turn" round trip | Push choice made |
| 3 | Lists and a countdown ("what are you looking forward to?") | One shared list, one countdown | First utility habit |
| 4 | Expeditions and the collection journal | First postcard | Bond 4 to 5 |
| 5 | Adventure teaser: make your heroes | Heroes created | RPG seeded |
| 6 | Memories: first photo | One memory saved | — |
| 7 | Pearl shop, Weekly Tide Goal, first recap | Spend first Pearls together | Bond 5; about 12 to 15 Pearls earned |

Crates are suggestions: any crate can be opened early, and "open everything" exists for people who hate drip-feeds.
Opening a crate on the same day as your partner adds +1 Pearl (once per crate).

### 6.5 Seasonal calendar

- **Four nature seasons**, hemisphere-aware (ask once), each with a 28-step **season path**. Steps: both-in day = 2,
  solo day = 1 per partner (max 3 per day). The path's headline item sits at step 24, i.e. about 12 together days
  or 3 a week. **Paths never expire**: when a season ends, its path moves to the "old paths" shelf and can be walked
  any time; one path is active at a time.
- **Raft day** every month (the pairing date): auto-generated mini celebration, +3 Pearls, a question about the
  month, a keepsake card.
- **Your days**: the couple's own dates (anniversary, birthdays, first date, any custom day). Up to 6. Each gets a
  small Cove decoration and a prompt the week before, visible only to the partner who should prepare.
- **Small tides**: 6 to 8 light weekend themes a year (first snow, meteor night, harvest moon, tide-pool week) with
  one free decor item each. All return yearly; all items join the regular catalog 30 days later.
- No religious or national holidays by default. Optional holiday packs are opt-in by *both* partners.
- No countdown timers on anything. Dates are shown as dates.

---

## 7. Ideas for Otter Half (original, two-player)

1. **Hand-hold ritual.** Once a day each partner presses and holds a paw pad for two seconds. Async: your print glows
   in the Cove until your partner adds theirs. If both press within the same minute, the otters spin. 1 Pearl when
   both prints are in. The app's signature 5-second together moment.
2. **Tide Chart instead of a streak.** Seven shells for the last seven days plus lifetime Together Days. Nothing can
   break; the chart just reflects the week. Current-run display is secondary and optional (section 5.6).
3. **Kelp anchors and Gone ashore.** Automatic grace days and a one-tap away mode usable by either partner without
   explanation. The away otter is drawn with a tiny suitcase; the other can still play everything.
4. **Lantern for you.** Once a week each partner can "keep the lantern lit": doing one extra small thing makes today
   count as a both-in day for the run and season path. The other partner later finds a warm note, not a debt. Turns
   a missed day into an act of care. (No Pearl for that day: Pearls stay strictly two-sided.)
5. **Welcome basket.** The invite-gap activity: A prepares answers, a note and a gift so B's first minute is full
   of A. Reusable later as "care basket" before a trip or hard week.
6. **Moving-in crates.** First-week feature spotlights as boxes to unpack in the Cove; either can open any; same-day
   opening earns a Pearl. Replaces forced tutorials and level-gating.
7. **Share a snack.** Once a day you can pass some of your surplus otter energy to your partner's otter so it can
   still go exploring on their rough day. Reveals nothing about their goals; they just find a snack and a doodle.
8. **Expedition for two.** Either otter can set out alone (never blocked), but if the second otter joins before the
   first returns, they come back together with a bonus postcard and a two-otter photo for the memory wall.
9. **Left shell, right shell.** Collection sets where each partner's expeditions find different halves. Trade through
   a little tide-pool exchange in the Cove. After 7 days any missing half becomes buyable with Shells so a quiet
   partner never blocks a set.
10. **Wishlist and wrapped gifts.** Each partner pins up to 5 catalog items. The other can buy one with their own
    Shells; it arrives wrapped on the doorstep with a note. A Shell sink that is also an affection mechanic.
11. **Dream board for Pearls.** Both pin big Cove upgrades they fancy. If both pin the same one it shows "agreed"
    and costs 10% fewer Pearls. Either partner can buy from the shared purse; purchases have a 10-minute undo and a
    feed moment. An optional "ask first above 40 Pearls" switch (default off) auto-approves after 24 hours.
12. **Evergreen season paths.** 28-step themed paths that never expire, one active at a time, progress shared by the
    Raft. Headline reward at about 12 together days.
13. **All tucked in.** A visible end to the daily loop: otters float asleep holding paws, the home screen dims a
    little, and reward chips read "resting until morning". A deliberate stopping cue.
14. **Lantern Fund.** An endless, optional Shell sink: every 500 Shells lights one lantern along a long coastline
    map (100 lanterns, then a second coast). Each lantern can carry a one-line dedication from whoever lit it.
15. **The daily bottle.** All app-originated news arrives as one bottle at the time you chose, with a three-line
    summary. Partner messages are separate. One budget, one place, one time.
16. **Quiet tide.** A private mute (1 / 4 / 24 hours). Optionally shows your otter napping to your partner; never
    tells them you muted, never reports when you were last online.
17. **While you were ashore.** After any absence: three cards (best moment, something waiting, something new), the
    same small welcome-back gift regardless of how long it was, and no backlog counts.
18. **Mirror achievements.** Achievements in two halves that need the partners in complementary roles (one hides,
    one finds; one writes, one replies), with the gold tier earned by swapping roles.
19. **Raft day.** A monthly mini-anniversary built from the couple's own month: Together Days, most-played game, a
    favourite answered question, and one fresh question. Saved as a keepsake card.
20. **Your pace.** Each partner picks Light / Regular / Lots. It scales suggested goal count, the Tide Goal share
    asked of them, and notification budget. Rewards are identical at every setting, and the setting is not shown to
    the partner unless shared.
21. **Tide Goal with a solo floor.** Weekly pooled goal whose first tier one partner can reach alone; the pooled
    total is shown, the split is not.
22. **No-fault copy pass.** A shared copy rule enforced in the UI kit: system strings may say "we", "the raft",
    "today", never "{partner} hasn't". Lint for partner-name interpolation in any string tagged as a nudge.
23. **Sync reassurance.** Every shared write shows a tiny paw-stamp state (sent, on the raft, seen by partner's
    device) to kill "did it send?" anxiety without read receipts on content: it confirms delivery to the device, not
    that the person read it.
24. **Raft key day.** Day-3 mini ritual where each partner saves their recovery key and receives a matching pair of
    keychain charms for their otters, making a dull safety step feel like a gift.

---

## 8. Anti-patterns checklist (reject in review)

| Do not build | Instead |
|---|---|
| Hungry, sad, sick, lonely or dying otters; decay of any kind | Otters nap; world waits |
| Streak-loss screens, "about to lose" warnings, purchasable or scarce repairs | Tide Chart, automatic anchors, resume within 7 days |
| Naming the partner who missed, per-partner contribution bars, comparison of self-care stats | Pooled totals; private personal stats |
| One partner's inactivity reducing the other's rewards or progress | Solo always pays; together adds |
| Read receipts on content, last-seen, location, activity logs of the partner | Device-delivery stamp only; partner shares what they choose |
| Escalating login ladders that reset on a miss; rewards for merely opening the app | Rewards on meaningful actions; flat daily values |
| Expiring currency, expiring season rewards, countdown timers on shop items | Evergreen paths, dated calendar, permanent catalog |
| Headline rewards needing more than about 50% daily attendance | About 3 days a week reaches every headline reward |
| Daily quests that dictate what to play ("win 3 of X") | Any qualifying action counts; "pick any" |
| Paid random boxes, near-miss animations | See-before-buy; free finds with duplicate protection |
| Energy systems that stop someone playing a game | Energy only fuels expeditions; games are unlimited |
| Guilt or scarcity copy, confirmshaming on decline buttons | Neutral "Not now" everywhere |
| Inflated red badges, promotional pushes, re-engagement escalation | Budgeted classes, back-off, silence after one message |
| Grinds far beyond normal play; achievements for beating your partner repeatedly | Thresholds within 2x normal play; symmetric versus goals |
| Infinite feeds | Finite daily set and a visible end state |
| Blocking screens while waiting for the partner | Solo float and things to prepare |
| Three resources explained at once on first launch | One sentence; reveal Pearls at pairing, Bond at first level-up |

---

## 9. Notes for platform and spec authors [R]

- Reward grants should be idempotent on a key of `(memberId or raftId, rewardKey, localDay, sourceId)` so offline
  replays and double taps cannot double-pay. Caps are enforced in the rewards service, not in features.
- Local day = member's timezone with 04:00 rollover, derived from server time plus stored offset. This is a private
  two-person app: do not spend effort on anti-cheat beyond server time.
- Both-in detection is one small document per Raft per date with a flag per member, written with atomic merge.
- Keep every number in this file in one config module so tuning needs no feature changes.
- Instrument (locally, privately) three health signals for tuning: share of days ending "all tucked in", share of
  both-in days, and count of days either partner hit the Shell cap. If more than about 10% of days hit the cap, raise
  it or shrink faucets; the cap should be a backstop, not a daily experience.
- Open decisions to confirm with the platform owner: per-partner Shell wallets versus one shared purse (this file
  recommends per-partner); whether the current-run display ships in v1 or only Together Days plus Tide Chart
  (recommend the latter for v1, it is smaller and safer).

---

## 10. Sources

Self-care pet app
- https://finch.fandom.com/wiki/Streaks
- https://finch.fandom.com/wiki/Quests
- https://finch.fandom.com/wiki/Seasonal_Events
- https://help.finchcare.com/hc/en-us/articles/37780438941965-Seasonal-Event-Overview
- https://help.finchcare.com/hc/en-us/articles/37780369483533-Sending-Good-Vibes
- https://www.engadget.com/apps/this-self-care-virtual-pet-is-helping-me-get-my-act-together-160027169.html
- https://yourstory.com/2022/06/app-review-self-care-pet-finch-gamifies-mental-wellbeing
- https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html
- https://makeheadway.com/blog/finch-app-review/
- https://habitkit.app/help/guides/habitkit-vs-finch
- https://www.routinery.app/blog/finch-autistic-adults-alternatives
- https://speaktohalo.com/blog/finch-app-review
- https://www.trustpilot.com/review/finchcare.com

Streaks
- https://blog.duolingo.com/how-duolingo-streak-builds-habit
- https://blog.duolingo.com/product-lessons-friend-streak/
- https://blog.duolingo.com/friend-streak/
- https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs
- https://smashingmagazine.com/2026/02/designing-streak-system-ux-psychology/
- https://uxmag.com/articles/the-psychology-of-hot-streak-game-design
- https://doaj.org/article/7e7e45c958c74b29ba203607b6f4a840
- https://mjsm.journals.ekb.eg/article_422365.html
- https://www.huffpost.com/entry/how-grown-ups-can-help-girls-stressed-out-by-snapstreaks_b_5910a343e4b046ea176aedb3
- https://www.tapsmart.com/features/better-streaks-apps/
- https://www.macsparky.com/blog/2023/03/__trashed-15/

Engagement rewards, dark patterns, motivation
- https://research-portal.uu.nl/ws/files/140472596/3549489.pdf (Frommel and Mandryk, "Daily Quests or Daily Pests?", CHI PLAY 2022; doi 10.1145/3549489)
- https://deceptive.design/articles/daily-quests-or-daily-pests-the-benefits-and-pitfalls-of-engagement-rewards-in-games
- https://arxiv.org/abs/2412.05039
- https://ieee-security.org/TC/SPW2024/ConPro/papers/sameen-conpro24.pdf
- https://deceptive.design/articles/designing-for-monetization-a-taxonomy-of-dark-patterns-in-top-grossing-gaas-video-games
- https://en.wikipedia.org/wiki/Battle_pass
- https://www.noobfeed.com/articles/daily-rewards-turn-gaming-into-obligation
- https://www.pcgamer.com/daily-quests-arent-fun-theyre-tedious
- https://glassmanlab.seas.harvard.edu/annotated_works/mekler17.pdf
- https://link.springer.com/article/10.1007/s11423-023-10337-7
- https://habitica.fandom.com/wiki/FAQ
- https://habitica.fandom.com/wiki/Death
- https://www.whistleout.com/CellPhones/Apps/habitica-app-review
- https://macaron.im/playbook/reviews/habitica-review

Economy, levels, achievements
- https://unity.com/resources/game-economy-design-guide
- https://unity.com/how-to/building-game-economy-guide-part-2
- https://www.gamedeveloper.com/business/types-of-game-currencies-in-mobile-free-to-play
- https://medium.com/1kxnetwork/sinks-faucets-lessons-on-designing-effective-virtual-game-economies-c8daf6b88d05
- https://www.gamedeveloper.com/design/quantitative-design---how-to-define-xp-thresholds-
- https://davideaversa.it/blog/gamedesign-math-rpg-level-based-progression/
- https://medium.com/@ipooprainbows/graphs-for-player-progression-part-ii-3807b25beee5
- https://www.gamedeveloper.com/design/the-cake-is-not-a-lie-how-to-design-effective-achievements
- https://developer.android.com/games/pgs/achievements
- https://yukaichou.com/?p=39349

Cozy real-time routines
- https://www.nintendolife.com/guides/animal-crossing-new-horizons-daily-tasks-10-reasons-to-check-in-on-your-island-every-day
- https://www.imore.com/animal-crossing-new-horizons-nook-miles-guide
- https://www.thegamer.com/animal-crossing-new-horizons-daily-tasks/

Couples apps and pairing
- https://support.paired.com/en/articles/164636-how-do-i-pair-with-my-partner
- https://www.cupla.app/help/en/articles/15051407-how-do-i-sync-with-my-partner
- https://sashasaw.github.io/Fondr/support.html
- https://help.flo.health/hc/en-us/articles/51631808991764-I-created-an-account-as-the-main-user-How-can-we-switch-accounts
- https://www.womanandhome.com/us/health-wellbeing/paired-app-review/
- https://www.thequalityedit.com/articles/paired-app-review
- https://www.open.ac.uk/research-projects/enduring-love/sites/www.open.ac.uk.research-projects.enduring-love/files/files/Paired%20Evaluation%20Report.pdf
- https://apps.apple.com/us/app/coral-couples-relationship/id1448861466?see-all=reviews
- https://www.olively.app/learn/relationship-app-when-partner-wont-use-it
- https://pookie-app.com/blog/couples-app-one-subscription-for-both/
- https://apps.apple.com/us/app/id6462927800
- https://justuseapp.com/en/app/6462927800/pengu-virtual-pets/reviews

Notifications and web push
- https://www.braze.com/resources/articles/push-notification-best-practices
- https://customer.io/learn/mobile-marketing/push-notification-psychology
- https://userpilot.com/blog/push-notification-best-practices/
- https://www.pushwoosh.com/blog/increase-push-notifications-opt-in
- https://batch.com/blog/case-studies/benchmark-notifications-push-crm-mobile
- https://onesignal.com/blog/increase-opt-in-rates-for-push-notifications/
- https://www.mobiloud.com/blog/push-notification-statistics
- https://www.businessofapps.com/marketplace/push-notifications/research/push-notifications-statistics/
- https://webkit.org/?p=13878 (Web Push for Web Apps on iOS and iPadOS)
- https://pushpad.xyz/blog/ios-special-requirements-for-web-push-notifications
- https://documentation.onesignal.com/docs/web-push-for-ios
- https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide

Not re-verified today (prior knowledge, tagged [K] above): Lally et al. 2010 habit-formation study; the fitness
platform's pause/rest-day feature; non-expiring season tracks in several games.
