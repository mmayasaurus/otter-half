# The Cove — designing self-care mechanics for a couple

Research domain: The Cove (self-care companion world for two)
Angle: how self-care pet mechanics should change when the "friends list" is exactly one person you love.

Evidence labels used below:

- **[S]** = confirmed by a web search in this session (see Sources).
- **[B]** = background knowledge of the product or literature, not re-verified in this session. Treat as a lead.
- One wiki host (finch.fandom.com) could not be fetched from this session's network, so companion-app friend
  mechanics rely on search summaries plus [B].

Everything in "Ideas for Otter Half" is original design. Other products are described structurally only.

---

## 1. Inventory: what exists and how it works

### 1.1 Social layers in self-care companion apps

| Product (type) | Social mechanic, described structurally | Takeaway for a two-person Cove |
|---|---|---|
| Leading self-care pet app | Friends are added by code and appear in a shared "neighborhood" view. Friends send short pre-set positive gestures that arrive whether or not the receiver is online. Receiver controls: disable all incoming gestures, mute one sender, clear received gestures. [S] | Pre-set, asynchronous, low-effort kindness is the proven core. Receiver-side controls exist even among friends; a couple needs them too. |
| Same | Reviews mention sharing *some* goals with friends, keeping friend streaks, and gifting the paid tier. [S] Friends otherwise see little beyond the pet's appearance and growth. [S, partly B] | Sharing is selective, per goal. The default is "pet visible, life private". |
| Same | Core loop: finishing real-life goals produces energy; energy sends the pet on a daily outing that returns a small story or discovery; the pet is never harmed by neglect. [S for energy and exploring; B for the no-harm rule] | Reward loop is additive only. There is nothing to lose, which is the main reason people describe it as gentle. |
| Party-based habit RPG | Group "boss" quests: each member's *missed* daily tasks deal damage to *every* participant, including members who paused their own tasks. The wiki states the intent: your lapses now hurt friends, which should motivate you. A pause protects you only from your own misses, not from other people's. [S] | The clearest anti-pattern for a couple: one partner's bad day mechanically punishes the other. Community advice is literally "agree on expectations first" and "avoid boss quests if you don't want exposure". [S] |
| Kindness-letter game | Players write supportive letters to others. No reply threads, no counters of letters sent or received, no points; the only "thanks" is a collectible sticker. Designers deliberately removed anything that turns kindness into a score. [S] | Kindness with no metrics and an optional one-tap thank-you. Critics note the cost: no continued conversation. A couple already has chat, so this cost disappears. |
| Social flight adventure game | Social powers are unlocked step by step and require consent from both players ("dual consent"); talking needs a shared bench both sit on; friendship is deepened by gifting a consumable. [S] | Consent as a mechanic, not a settings page. Both players act for intimacy to deepen. |
| Walking / flower-planting app | Friends send one postcard per friend per day (souvenirs gathered while out); cooperative weekly challenges where friends add up toward a single target. [S] | A hard cap of one gift per day keeps gifting special and non-spammy. Additive weekly pools tolerate unequal activity. |

### 1.2 Shared pets in couples apps

| Product (type) | Mechanic, described structurally | What reviewers say |
|---|---|---|
| Daily-question couples app with a hatchling | One question per day, delivered at a couple-chosen time. A shared creature grows as both answer; growth speed and creature type depend on the couple's inputs; roughly nine days per stage for one reviewer. [S] | Loved: learning new things about a partner. Complaints: fixed delivery time that suits only one schedule, no "partner is typing" signal, ads and economy balance. [S] |
| Relationship-coaching couples app | Daily question or quiz; **your partner's answer stays hidden until you answer too.** [S] | Complaints: sync failures that make it look like the partner never answered; hard paywall after one free item per day. [S] |
| Widget-based co-parented pet app | Two people adopt one pet shown on both home screens; newer mode lets both care for it at the same time instead of taking turns. Pet has hunger, cleanliness and toilet meters. [S] | Complaints: food gated behind watching ads, **hourly "you forgot to feed your pet" notifications**, and no clean way to end co-parenting without one person losing the pet. [S] |
| Newer shared-pet couples apps (several) | A shared pet as the free hook; drawing together, quiz battles, pet-raising depth behind subscriptions. One markets a pet whose personality is shaped by both partners' choices. [S, store listings only] | Mostly marketing copy; independent reviews are thin. Pattern: the pet is a retention hook wrapped around daily prompts. |
| Mood-matching couples apps | Each partner sets a mood or wish privately; the app reveals **only if both chose the same thing**. Otherwise nobody learns the other asked. [S, store listings] | A useful privacy primitive: mutual-match reveal removes the risk of an unreturned bid. |
| Couples journal apps | Explicit per-entry control over what is shared with the partner and what stays personal. [S, store listings] | Per-entry sharing, not an account-wide switch. |

### 1.3 Co-op cozy games: where sharing goes wrong

| Game situation | What happens | Lesson |
|---|---|---|
| Life-sim with one shared island per console | The first player becomes the permanent "representative"; the second player is restricted in progression and resources. Reported couple case: the representative stops having time to play, which stalls the other partner. [S] | No host. Both partners need identical permissions and nobody's absence may gate world progress. |
| Same, later expansion | Added a mode giving each player their own spaces on the shared save, praised as "thoughtful". [S] | Personal zones inside a shared world reduce friction. |
| Farming sim co-op | Money was one shared pot. Players report tension when one spends what the other earned ("passive-aggressive notes"). A later update added an *option* for separate wallets; some groups still prefer shared. [S] | Offer both models and let the couple choose. Scarce shared currency plus unilateral spending is the friction point. |
| Farming sim festivals | Some rewards must be earned per player; others count only the last contribution. [S] | Be explicit about what is per-person versus pooled; "last write wins" contributions feel bad. |

### 1.4 What relationship and health research says

| Finding | Detail | Design consequence |
|---|---|---|
| Autonomy support beats control | In couples changing health behavior, non-judgmental, empathic support that offers choices predicted better results (weight loss at 6 and 18 months in a 64-couple trial). Controlling tactics are linked to ignoring requests, hiding the behavior, and worse mood, and did not improve self-care. [S] | The partner may encourage and offer; the partner may never assign, monitor or score. |
| Encouragement slides into nagging | The "social control" literature describes well-meant reminders that become critical and argumentative over time. [S] | Rate-limit reminders and make them invitation-only (the receiver defines them). |
| Demand / withdraw | Requests for change met by withdrawal precede drops in satisfaction and show a stress-hormone cost; in health contexts spouse-demand / patient-withdraw goes with worse adherence. [S] | Never build a loop where the app helps one partner chase and shows the other as unresponsive. |
| Invisible support | Help the receiver does not register as "help" reduced distress, while clearly visible help often did not, because it signals "you can't cope" and creates a sense of debt. Caveat: people in high distress do benefit from direct, visible comfort; effects vary. [S] | Offer both: ambient, unattributed kindness for everyday days; direct comfort when the person asks for it. No ledgers of who gave what. |
| Capitalization | Enthusiastic, engaged responses to a partner's *good* news predict intimacy, satisfaction and stability, more strongly than support during bad events. Passive or flat replies do harm. [S] | Make celebrating wins the richest reaction in the Cove. A lone "like" is the passive response; prompt something specific. |
| Bids for connection | Clinic-reported lab data: couples still together after six years responded to each other's small bids far more often than couples who split (reported as 86% versus 33%); *missing* a bid is described as worse than declining it. Figures are from the institute's own materials, not independently verified here. [S] | Make bids tiny and responses one tap. Never display an unanswered bid as unanswered. |
| "We" framing | Couples who appraise a health problem as shared and talk in "we" terms show better relationship and health outcomes (review of 30 studies); the partner's we-language matters more than one's own. Not always adaptive when lopsided. [S] | Couple stats in "we" form only. No me-versus-you charts for self-care. |
| Giving helps the giver | Daily-diary work suggests providing support benefits the provider too. [S] | Gifting should feel good and cost little; do not charge progression for kindness. |
| Novelty together | Seven minutes of a novel, mildly exciting joint task raised relationship quality versus a mundane task in three lab experiments; follow-ups find *perceived* novelty matters, even for ordinary activities. [S] | Rotate fresh shared activities and destinations; frame small things as new. |
| Conjunctive tasks | When a team result depends on the weaker member, that member tries harder (meta-analytic d about 0.8), but only with a *moderately* stronger partner and in short tasks. [S] | Do not copy this into daily life goals: a permanent "weakest link" is pressure, not play. Use it at most inside short opt-in mini-games. |
| Streaks | Practitioner sources report anxiety and shame around long streaks and cite a 2023 consumer-research paper finding broken streaks depress later engagement (secondhand, not checked). Habit research cited alongside: one missed day does not undo a habit. [S, weak] | No resetting streak counters in the Cove. Cumulative totals and "days we showed up" only. |
| Monitoring between partners | Research treats partner location-sharing as ambiguous: read as intimacy by some, intrusion by others; *changing* the setting itself triggers suspicion. [S] | Avoid always-on signals that a partner would have to visibly switch off. Make privacy the default so nobody has to "turn off" anything. |

---

## 2. What people love

- **Nothing bad happens to the pet.** The gentleness of an additive-only loop is the most repeated praise for self-care
  companions. [S, B]
- **Tiny, pre-written kindness that arrives asynchronously.** No need to compose anything, no need for the other
  person to be online. [S]
- **Doing it "for" the creature.** Users report getting excited to complete tasks to watch the pet grow. [S]
- **A daily shared prompt that teaches you something new about your partner.** The most-praised couples-app loop. [S]
- **Hidden-until-both-answer reveals.** They make answers honest and create a small moment of anticipation. [S]
- **Simultaneous care of one pet** instead of strict turn-taking. [S]
- **Own space inside a shared world.** [S]
- **A place with no points for being nice.** [S]

## 3. What people complain about

- **Being punished for someone else's off day** (shared damage), and being unable to opt out of it. [S]
- **Hungry-pet nagging**: hourly reminders, meters that drain, care gated behind ads or payment. [S]
- **One-sided locks**: content stuck until the partner acts; sync bugs that look like a partner ignoring you. [S]
- **Fixed schedules** that fit one partner's day. [S]
- **A "host" partner** whose inactivity stalls the other; second-class permissions. [S]
- **A shared wallet spent unilaterally.** [S]
- **No clean exit or pause** from a co-owned pet. [S]
- **Optimization creep**: a reviewer felt they were "feeding the app" rather than caring for themselves. [S]
- **Streak dread** and feeling watched by a counter. [S, weak]
- **Paywalls on the couple features** (not relevant to us, but it shows which features are valued: drawing
  together, pet depth, quiz battles). [S]

---

## 4. Design principles for a two-person Cove

1. **My self-care is mine.** Goals, check-ins and journals are private by default. Sharing is a deliberate act per
   item, with a remembered default per category. A partner can never create, edit, assign or tick the other's goals.
2. **Show presents, never gaps.** No surface may reveal what a partner did *not* do: no "0 of 5 today", no
   "last active", no unanswered badges, no half-empty bars in a partner's color.
3. **Additive, not conjunctive.** Shared progress is a sum of whatever either partner adds. "Both of us" is a bonus
   layer on top, never a gate, and its window is wide.
4. **Equal units.** Contribution counts "showed up" moments, each partner sizing their own goals. A one-minute
   stretch and a 10 km run are the same drop in the pool.
5. **We-stats only.** Anything aggregate about self-care is shown for the couple as a whole. Individual history is
   visible only to its owner.
6. **Celebrate loudly, comfort on request.** Wins get the richest reactions. For hard moments the sharer states
   what they want (listen, cheer, distract, space) and the partner's options follow that.
7. **Nudges are invited.** A partner can send only reminders the receiver wrote or approved, with a daily cap and a
   no-questions "not today" switch.
8. **Kindness has no ledger.** No counts of gifts sent or received, no read receipts on care gestures, no "your
   turn to be nice". Thanks is optional and one tap.
9. **Time is forgiving.** No resetting streaks. Rest is a first-class state. Returning after a break shows what the
   Cove saved for you, not what you missed.
10. **No host, personal corners.** Identical permissions for both. Shared space has per-partner nooks plus commons;
    nothing a partner placed can be destroyed, only moved or stored, with undo.
11. **Absent partner, full game.** Every loop completes solo. The away partner's otter stays present and content;
    the active partner's surplus turns into gifts for the other, not a lead over them.
12. **The otter never suffers.** No hunger, sickness, sadness or leaving. Otters react only upward.
13. **A small notification budget.** Partner-originated moments are bundled; the system never pings one partner
    about the other's inactivity. Quiet hours per person.
14. **Fresh things to do together.** Rotate destinations, rituals and small co-op activities so the pair keeps
    meeting novelty.
15. **Leaving something on is safer than turning something off.** Privacy-protective defaults, so no one has to
    make a visible, suspicious-looking change to get privacy.

Anti-patterns to ban outright: shared damage or decay; leaderboards between partners on self-care; "your partner
hasn't checked in" notices; mood or journal auto-sharing; auto-posting self-care completions to the activity feed
without opt-in; expiring co-op timers that need both; purchasable or grindable "apology" items; any location data.

### Asymmetric activity: patterns that keep it pleasant

| Problem | Pattern |
|---|---|
| One partner earns far more | Daily caps (platform has them); surplus is channelled into gifting and shared builds; contribution split hidden. |
| Active partner waits on the other | Nothing waits. Co-op content departs on the first partner's action; the second can join late or be carried. |
| Away partner returns to "debt" | Return screen shows only what was kept or left for them, capped at five items, no day count. |
| Together-bonus feels unreachable | Wide windows (a week, not a day), halves that never expire, and a one-tap "minimum presence" that counts. |
| Away partner feels watched | Their otter shows a neutral cozy state; nothing reports absence length; return is silent unless they wave. |
| Active partner feels lonely | Their partner's otter still reacts with pre-recorded warmth (notes, voice-free "ghost breath", tend-able otter). |
| Different capacity (illness, shift work, low season) | "Low tide" rest state rescales shared targets to one person and keeps the togetherness currency reachable. |

---

## 5. Ideas for Otter Half (original mechanics)

Each idea lists the two-player model and what happens when the partner is away. Names are working titles.

### A. Rituals

1. **Paw Hold (night ritual).** Each partner taps "drifting off" whenever their own evening ends. Once both have
   done it since the last morning, the otters float holding paws on both phones and one Pearl drops. If only one
   has, their otter wraps in kelp and sleeps happily; the animation simply completes whenever the other arrives.
   No "waited for you" copy, no time shown. *Away:* solo wrap-in-kelp scene plus Shells.
2. **Float-by (20-second morning check).** Pick today's weather icon and one intention icon from a small set. Your
   partner's choice appears beside yours if and when they do theirs. Matching icons trigger a synchronized otter
   spin and a bonus. *Away:* yours stands alone as a private plan for the day.
3. **Raft Check (weekly, async, about five minutes).** Three private prompts: one appreciation for your partner,
   one thing you are proud of, one small wish for next week. Sealed until both finish; **after 72 hours an
   unanswered check converts to a letter the partner can open any time**, so nothing stays locked. *Away:* you
   still get your own reflection and Shells.
4. **Thank-you pebbles.** Drop a pebble with one line about something your partner did in real life. Pebbles stack
   into a cairn in the Cove that either partner can tap to reread. No per-person counts; the cairn just grows.
   *Away:* pebbles wait in the cairn.
5. **Breathe Together, live and ghost.** Live: both phones show two floating otters with a shared pacer and synced
   haptics. Ghost: one partner records only the *timing* of a minute of breathing (taps in and out); the other
   can later breathe along with that rhythm. *Away:* the ghost version is the whole point.
6. **Paw-to-paw squeeze.** Hold a thumb on the screen for a few seconds. If both are present, ripples meet in the
   middle. If not, it is stored as a haptic pattern the partner feels on next open. Capped at three stored.

### B. Shared goals without scorekeeping

7. **The Tide Pool (weekly additive goal).** Every self-care action by either partner adds one drop, capped at
   three drops per partner per day. Tiers at roughly 10, 25 and 45 drops unlock visitors and decor. Shown as one
   water level; the color split is hidden unless both switch on "show our colors". A quarter of the level carries
   into next week, so there is no failure state. *Away:* tiers are scaled so one person can reach the first two.
8. **Pearl halves.** Completing your daily anchor (any one self-care action) sets half a pearl on the raft. Your
   partner's anchor, today or any later day, completes it into a Pearl. Only **one** waiting half is ever displayed
   (extras quietly become Shells), so the raft never shows a pile of "evidence". A same-day match adds sparkle
   and a little Bond XP. *Away:* your half waits with no expiry.
9. **Four goal kinds.** *Mine* (private). *Mine with a flag* (partner sees only that something was completed, or
   the title if I allow). *Ours, in parallel* (same theme, each sets their own size). *Ours, side by side* (done
   physically together; either marks it, the other confirms with a tap or it self-confirms after 24 hours). A
   partner can send a goal *suggestion*, which arrives as an invitation and lapses silently if ignored.
10. **Tiny versions count.** Every goal carries an optional "tiny" variant defined by its owner. Completing the tiny
    one feeds shared pools exactly the same. Removes the capacity gap from co-op math.
11. **Low Tide (rest state).** Either partner can switch it on without giving a reason. Their goals freeze, their
    otter naps under a blanket, shared targets rescale to one person, and a single daily tap ("squeeze") counts as
    their half for Pearls. The partner sees "resting" only if the rester allows it; otherwise the otter just looks
    cozy. No end date required.
12. **Season of the Cove (four-week arc).** Tide Pool drops also build one seasonal structure. The season closes
    with a keepsake page of "we" numbers only (calm minutes, pebbles, voyages) and one sentence each partner adds.
    It is saved to memories, never framed as a report.

### C. Co-op expeditions

13. **Satchel voyages.** Otters leave on a 4 to 12 hour trip powered by energy from goals. The trip departs as soon
    as one partner launches; each partner may pack one item, which steers the story branch. A partner who packs
    nothing is shown riding along asleep in the boat and still receives the souvenir. The return brings a short
    story with one blank each partner fills, plus a collectible. Regions rotate to keep things novel.
14. **Relay voyages.** A multi-leg journey where either partner may paddle any leg. After paddling a leg, the game
    *offers* "leave the next one for your partner" for a bonus; choosing to keep going is always allowed. Waiting
    is the active partner's free choice, never a lock.
15. **Tend their otter.** While a partner is away, you may do one small kindness per day for their otter (brush,
    tuck in, leave a snack, plant a flower). They return to a short "kept for you" reel of at most five items.
16. **Try my favorite.** Share one of your own practices (a calm exercise, a tiny goal) as an invitation. If the
    partner tries it within a week, both get a matching souvenir. It is an offer of something you love, not a task.

### D. Care packages and an encouragement economy

17. **Care parcels.** Bundle up to three things: a note, a Cove item bought with your own Shells, a real-life favor
    coupon you write, a pointer to an exercise you liked. Deliver now, at a chosen time, or as a **rainy-day
    parcel** that opens itself when the receiver next logs a hard check-in. The trigger is evaluated on the
    receiver's side and the sender is not told when or whether it fired, unless the receiver sends thanks.
18. **Open-when letters.** Sealed notes with a label chosen by the writer (for a sleepless night, for a proud day,
    for a day apart). Stored in a kelp-tied box; the receiver opens them at their own discretion; no receipt.
19. **Comfort jar.** Each partner pre-writes short kind lines for the other. The receiver draws one when *they*
    choose "I could use a kind word". This is deliberately invisible support: the writer is not notified.
20. **Finish-line notes.** Attach a short cheer to a goal your partner has chosen to show you. It appears at the
    moment they complete it, not before, so it is celebration rather than a reminder. Three slots at a time.
21. **Wish shelf.** Each partner pins up to three Cove items they would love. The other can secretly buy one (kept
    private until delivery). Converts the busier partner's extra Shells into delight instead of a wealth gap.
22. **Daily find.** One free gift per day: pick something your otter found on the tide line and send it. One per
    day, no stockpiling, no counters, no "unopened" state visible to the sender.
23. **Pebble of peace.** A light repair gesture after friction: an otter offering a smooth stone, with an optional
    line. The receiver can accept (otters sit together) or tap "need a little longer", which is a warm, neutral
    reply and never reads as rejection.

### E. Check-in reactions with consent and privacy

24. **Sharing dial per check-in.** Three levels chosen at save time and changeable later: *Just me* / *Weather
    only* (the partner sees a sky icon over my otter, nothing else) / *Full note*. Withdrawn items vanish from the
    partner's view without a trace.
25. **"What I'd like" tag.** A shared check-in carries one request: just listen, cheer me on, distract me, some
    space, a hug later, help with one thing. The partner's reaction tray is built from that tag, so "space" offers
    only a quiet gesture and "cheer" offers confetti and prompts.
26. **Tell-me-more reactions.** For shared wins the tray offers specific follow-ups ("what was the hardest bit?",
    "how shall we mark it?") alongside otter celebrations. Reacting earns no currency, so cheering stays sincere.
27. **Nudge menu.** Each partner writes up to five reminders they would welcome ("ask me if I've eaten around
    two"). The other can send only those, once each per day. "Menu closed today" is a one-tap, no-reason switch.
28. **Private dip.** While someone is journaling or doing a calm exercise, presence shows only "in the Cove", never
    the screen. This is the default, not a mode to enable.
29. **Mutual-match wishes.** Each partner can privately tick small wishes for today (a walk, a quiet evening, a
    long hug). Only wishes both ticked are revealed. An unticked wish is never exposed.

### F. Jointly decorated space

30. **Nooks and commons.** Each partner has a nook only they arrange; the commons belongs to both. In the commons
    anything can be moved but nothing deleted (it goes to a shared chest); moves carry a 24-hour undo. An optional
    "surprise makeover" permission lets a partner restyle your nook as a gift, with one-tap revert.
31. **Cove jar.** A voluntary shared pot for big builds (a dock, a lantern tree). One progress bar; contributor
    split is never shown. Personal Shell purses stay personal.
32. **Pearl spending mode, chosen by the couple.** *Open* (either spends; purchases are refundable for 24 hours)
    or *Ask first* (one proposes, the other confirms; Shell-only alternatives always exist so nobody is blocked).
33. **Co-made objects.** Some decor needs one piece from each partner (two halves of a hammock, two lantern
    colors). A partner's piece can come from their stored inventory at any time, so the active partner can finish
    the object using a piece the other contributed weeks ago.
34. **Welcome-back current.** After three or more days away: no loss of anything, one screen showing "the Cove kept
    your spot", the single easiest action available, and no notification to the partner unless you choose to wave.

### Tensions with the brief worth resolving in specs

- **Pearls "both partners the same day".** A strict same-day rule is a conjunctive mechanic and will make the
  more active partner wait on the other. Suggest defining "together" as a completed pair of halves with no expiry
  (idea 8) and keeping "same day" as a small sparkle bonus.
- **Presence "where in the app".** For Cove screens this should collapse to "in the Cove" (idea 28).
- **Activity feed.** Self-care completions should enter the shared feed only when the item's sharing level allows.
- **Streak helpers.** For this domain use cumulative "days we showed up" rather than a counter that resets.
- **Sealed content.** Rainy-day parcels and open-when letters need a "sealed but deliverable" document state; a
  UI-level seal on a shared document is enough (it is a courtesy lock, not a security boundary).

---

## 6. Sources

Companion and couples apps

- https://apps.apple.com/app/id1528595748 (self-care pet app listing and reviews)
- https://finch.fandom.com/wiki/Tree_Towns (friend neighborhood mechanics; seen via search summary only, host not reachable from this session)
- https://scienceinsights.org/what-is-the-finch-app-and-how-does-it-work/
- https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html
- https://www.bustle.com/wellness/finch-app-review-features-price
- https://yourstory.com/2022/06/app-review-self-care-pet-finch-gamifies-mental-wellbeing/amp
- https://www.mozillafoundation.org/en/privacynotincluded/finch-self-care-pet/
- https://apps.apple.com/us/app/id1469506430 (daily-question app with hatchling)
- https://apps.apple.com/app/id1469609343 and https://www.paired.com/articles/use-this-app-5-minutes-a-day-for-better-communication-with-your-partner
- https://apps.apple.com/us/app/widgetable-lock-screen-widget/id1641107226 and https://justuseapp.com/en/app/1641107226/widgetable-beste-paare/reviews
- https://apps.apple.com/gb/app/pengu-raise-virtual-pets/id6462927800
- https://apps.apple.com/app/id6756569878 (shared-pet couples app, subscription-gated features)
- https://apps.apple.com/us/app/id6463766369 , https://apps.apple.com/app/id6744419061 , https://apps.apple.com/app/id6743407792 (mood sharing, mutual-match reveal, per-entry sharing)

Games

- https://habitica.fandom.com/wiki/Obstacles and https://habitica.fandom.com/wiki/FAQ (shared damage rules)
- https://macaron.im/playbook/reviews/habitica-review
- https://www.engadget.com/2020-03-28-kind-words-social-network-nice.html
- https://kotaku.com/kind-words-a-game-about-sending-nice-letters-to-strang-1840537946
- https://inverse.com/gaming/kind-words-2-ziba-scott-interview
- https://www.pcgamer.com/games/mmo/nobody-is-born-toxic-says-journeys-creative-director-while-preparing-to-launch-the-kindest-mmo-on-pc
- https://developer.apple.com/news/?id=zm47it7t
- https://www.pikminwiki.com/Friend and https://pikminwiki.com/Postcard
- https://kotaku.com/it-sucks-being-player-2-in-animal-crossing-1842477024
- https://wccftech.com/animal-crossing-new-horizons-accounts-resident-representative/
- https://www.gamesradar.com/uk/animal-crossing-new-horizons-happy-home-paradise-has-a-thoughtful-feature-for-shared-islands/
- https://forums.stardewvalley.net/threads/money-sharing-issue.47518
- https://www.destructoid.com/stardew-valleys-four-corners-map-will-be-ideal-for-multiplayer/

Research

- https://pmc.ncbi.nlm.nih.gov/articles/PMC3594506 and https://pmc.ncbi.nlm.nih.gov/articles/PMC5033701 (autonomy support, spouse influence on health behavior)
- https://pmc.ncbi.nlm.nih.gov/articles/PMC4764637 and https://pmc.ncbi.nlm.nih.gov/articles/PMC6957719 (daily support versus control; provider benefits)
- https://socialinteractionlab.psych.umn.edu/sites/socialinteractionlab.psych.umn.edu/files/2022-08/Huelsnitz%20et%20al%20%28PSPR%2C%202022%29.pdf (dyadic health influence model)
- https://www.wikipedia.org/wiki/Invisible_support and https://hcp.hms.harvard.edu/publication/invisible-support-and-adjustment-stress
- https://labs.psych.ucsb.edu/gable/shelly/sites/labs.psych.ucsb.edu.gable.shelly/files/pubs/maisel_gable_2009.pdf
- https://www.sas.rochester.edu/psy/people/faculty/reis_harry/assets/pdf/GableReisImpettAsher_2004.pdf and https://www.sas.rochester.edu/psy/people/faculty/reis_harry/assets/pdf/GableReis_2010.pdf (capitalization)
- https://www.gottman.com/blog/turn-toward-instead-of-away/ and https://www.cnbc.com/amp/2022/11/11/the-no-relationship-hack-according-to-psychologists-who-have-been-married-for-35-years.html (bids; institute-reported figures)
- https://pmc.ncbi.nlm.nih.gov/articles/PMC6414458 and https://pmc.ncbi.nlm.nih.gov/articles/PMC4017621 (communal coping, we-talk)
- https://pmc.ncbi.nlm.nih.gov/articles/PMC10626985 and https://pmc.ncbi.nlm.nih.gov/articles/PMC9931638 (demand / withdraw)
- https://pubmed.ncbi.nlm.nih.gov/10707334/ and https://bps.org.uk/research-digest/try-something-new-together-research-shows-engaging-self-expanding-activities (novel shared activities)
- https://pmc.ncbi.nlm.nih.gov/articles/PMC3440153 and https://pubmed.ncbi.nlm.nih.gov/22920808/ (partnered exercise, conjunctive tasks)
- https://www.frontiersin.org/journals/human-dynamics/articles/10.3389/fhumd.2025.1553619/full and https://cise.ufl.edu/~k.childs/Find_Me.pdf (partner monitoring and location sharing)
- https://yukaichou.com/gamification-analysis/streak-design-gamification-motivation-burnout/ and https://networkcultures.org/blog/2026/01/19/baby-please-dont-break-the-streak/ (streak criticism; practitioner and essay sources)
