# Research: the leading self-care pet app (Finch) as genre reference

Domain: The Cove — self-care companion world for two.
Angle: feature and mechanic inventory of the genre leader, recorded as **structure and mechanics only**.
Nothing here is to be copied: no names, copy, item catalogs, art, or exercise scripts. Otter Half designs its own.

## How to read this file

Confidence tags used throughout:

- **[O]** official source (help center, store listing, the developer's FAQ), read through search summaries
- **[W]** community wiki (fan-maintained; numbers drift between versions)
- **[R]** third-party review, teardown, or press
- **[M]** my own prior knowledge of the app, not re-verified in this session

Method limits: direct page fetches were blocked in this session (the help center, the developer FAQ, the fan
wiki, and two teardown sites were all outside the allowed network), so every source was read through search
result summaries, not the full pages. 24 searches were run. Numbers are "as reported", several conflict
between sources, and all should be treated as reference points for tuning our own values, not as facts to match.

---

## 1. The core loop

```
real-life action (goal / exercise / check-in)
      -> energy for the pet (small, immediate, visible)
      -> energy bar fills -> pet leaves on a timed adventure (hours)
      -> pet returns with a story + a "discovery" you respond to
      -> response nudges pet personality; adventure counts toward growth
      -> soft currency trickles in at each step -> spent on cosmetics
      -> tomorrow: new shop stock, new quests, pet has something to tell you
```

| Element | Mechanic | Tag |
|---|---|---|
| Energy source | Almost every action grants energy: completing a goal, a reflection, breathing, a soundscape, movement, a timer, a kindness prompt, a calming tool, sending encouragement to a friend | W |
| Energy per goal | A standard goal gives about 5 energy | W |
| Bad-day bonus | Logging a low mood adds a link to the calming toolkit in the day's list and raises that day's payout to about 7 per goal (the app gets *more* generous when you feel worse) | W |
| Effort scaling | Timed movement pays in proportion to duration: roughly 6 energy per minute (1 / 3 / 5 / 10 minute tiers give 6 / 18 / 30 / 60) | W |
| Threshold | Energy needed to launch an adventure rises with pet age: 15 / 20 / 25 / 30 / 35 across the five life stages | W |
| Adventure length | About 8 hours at the first stage, about 6 hours afterwards | W |
| Speed-up | Extra energy earned after launch shortens the trip: each standard goal cuts roughly 10 minutes | W |
| Return | Pet comes home with a short story and often a discovery; the player picks one of two preset replies or writes a custom one | W, R |
| One per day | An "adventure day" is the unit of progress; growth and event tracks count adventure days, not calendar days | O, W |
| No fail state | The pet never dies, sickens, or regresses. Missing days costs nothing but the open-streak counter | M, R |

Key design observation: energy is **input-agnostic**. The app does not care which self-care action you take;
everything converts to the same fuel, so there is always a cheap way to make progress (a 30-second breath
counts). Users set their own goals instead of following a program, which reviewers single out as the best decision.

## 2. Goals and habits

| Feature | Mechanic | Tag |
|---|---|---|
| Custom goals | Free-text goals with an emoji/icon; no preset curriculum | R |
| Goal ideas library | A browsable catalog of suggested goals, first category in the activities menu | W |
| Repeat rules | Repeat schedule per goal; a per-day target count (do X times today) | R |
| Reminders | Optional notification time per goal | R |
| Day sections | Goals grouped by time of day (morning / afternoon / evening / any time) | M |
| Exercises as goals | Any built-in exercise can be pinned as a recurring goal, or done on the spot | W |
| Areas of life | Goals are grouped into user-editable "self-care areas", each with suggested goals and a progress visual | O |
| Area rewards | Per area, per week: milestone payouts for the number of days with at least one goal done in that area (2 days / 4 days / 6 days pay small / medium / large), plus a three-star tier track per area | W, O |
| Themed bundles | An older system of multi-goal themed "journeys" with color-coding and tiered rewards. The developer's own FAQ says ordinary users found it hard to understand and it was de-emphasised in favour of areas | O, R |
| Focus list | A separately-located list of standing repeat goals; at least one user called it "very hidden" | R |
| Onboarding plan | Setup asks which areas you want support with and what you struggle with, then generates a starter list of small daily habits | R |

## 3. Check-ins, mood and insights

| Feature | Mechanic | Tag |
|---|---|---|
| Morning check-in | A quick mood tap when first opening the app each day; gives the first energy of the day and frames the pet "heading out" | O |
| Mood logger | 5-point style mood entry, can be logged more than once a day; low entries trigger the supportive branch described above | W |
| Evening wind-down | End-of-day gratitude or reflection moment, timed to the pet returning with its story | O |
| Tags | Journal entries carry tags; tags feed correlations | O |
| Trends | Mood trend charts plus "what lifts you / what drags you" views | O |
| Combined insights | One analytics view blending mood, journal tags, goal completion and quiz scores | O |
| Discoverability | Users report not being able to find where mood input and some trackers live | R |

## 4. Exercise catalog (categories and structure only)

The activities menu has **eight categories** [W]: goal ideas, reflections, breathing, soundscapes, movement,
timers, kindness prompts, and a calming toolkit.

| Category | Structure | Tag |
|---|---|---|
| Reflections | Guided journaling prompts, mostly short "bullet" style. Prompts sorted into about seven situational shelves: urgent support, calming, morning, night, energising, deep personal dives, big-picture life questions. A prompt can sit on several shelves | W, O |
| Breathing | Guided paced-breathing animations, organised by intent: calm down, focus, energise, sleep | O |
| Soundscapes | Ambient audio loops with a duration; listening counts as an activity | W, R |
| Movement | Short guided stretch/exercise sets with selectable length (1 / 3 / 5 / 10 minutes, counted in sets) | W |
| Timers | Focus timers for getting a task started; duration options, more for subscribers | W, R |
| Kindness prompts | Small prompts to do something kind, including variants that name a specific friend from your friend list | W |
| Quizzes | Short self-assessment questionnaires across several wellbeing topics, repeated over time so scores can be charted | O |
| Calming toolkit | Always free. Three shelves: grounding techniques (sense-counting, body scan styles), emergency breathing patterns, and venting/processing writing prompts. Surfaced automatically after a low mood log | W |
| Sleep | Wind-down breathing combined with planning tomorrow's goals | O |

Structural pattern worth noting: every exercise is **short (30 seconds to 10 minutes), single-purpose, has a
clear end, and pays energy on completion**. The same content is reachable three ways: from the menu, as a
pinned goal, and contextually (after a low mood, at night).

## 5. The pet

| Aspect | Mechanic | Tag |
|---|---|---|
| Hatching | Onboarding starts by choosing an egg, then naming the pet and setting its pronouns | R |
| Starting trait | Player picks a core personality leaning at hatch | R |
| Life stages | Five stages, baby to adult. Stage lengths reported as 7 / 15 / 20 / 25 adventure days (cumulative about 7 / 22 / 42 / 67). The developer FAQ confirms 7 for the first stage and 67 in total | O, W |
| Countdown | The pet tells you how many adventure days remain until its next stage | O |
| Gating by stage | Some features unlock with age: travel to destinations opens at the third stage (about 22 adventures) | O, W |
| Personality | A handful of trait axes (reported: curiosity, compassion, logic, tenacity, extroversion style axes). Your reply to each discovery shifts them | W, R |
| Likes and dislikes | The pet forms its own opinion of things it discovers; your reply does **not** decide whether it likes the thing, only how its traits move. So the pet has some independence | W |
| Knowledge | Discoveries accumulate in a logged collection (some flagged as special, some unlogged flavour) | W |
| Custom replies | A free-text reply is accepted but never referenced again by the pet, so presets feel more "alive" | W |
| Dialogue | The pet asks you questions, shares stories on return, and refers back to earlier discoveries (including in "dreams") | W, M |
| First area | A starter adventure region is played through before adulthood | W |
| Travel | Purchasable trips to real-world-style destinations; a trip takes hours and counts as that day's adventure; each destination has its own pool of about 20 discoveries, a few of them special | W |
| Limited locations | Some destinations are time-limited and announced as never returning | W |

Reviewer consensus on why this works: attachment. Users name, dress and "raise" something, and the
accumulated history is what they will not walk away from [R].

## 6. Customization

| Category | Mechanic | Tag |
|---|---|---|
| Outfits | Clothing by body slot; equip from a bag/inventory; saved outfit sets | O, W, R |
| Colors | Dyes sold **per body part**, at a much higher price point than clothes (a single premium part reported at about 500 currency) | W |
| Home | A house interior decorated by furniture category slots (one clone project counts about 13 slots); try-before-buy preview in your own room, with color variants | W, R |
| Saved rooms | Room presets you can favourite and swap: two for free users, unlimited for subscribers | W |
| Where the pet is | The pet is shown either at home or at its current travel location | W |
| Inventory | One bag holding clothing, furniture, colors, micropets, and a mailbox | W |

## 7. Economy

| Aspect | Mechanic | Tag |
|---|---|---|
| Currencies | One soft currency for everything, plus energy (not spendable, purely a progress fuel). No hard currency sold as a separate coin | O, W |
| Faucets | Goals, daily quests (about 25 each, three or so a day), area weekly milestones (20 / 50 / 100), area star tiers (20 / 50 / 150), event track days, adventure returns, friend invites, a small bonus for opening the shop each day | O, W, R |
| Manual claim | Quest rewards must be tapped to claim even after the action registered | W |
| Shops | Separate storefronts for outfits, furniture, colors and travel | O, W |
| Rotation | Every shop except travel shows a **daily rotating selection with rare items**; the color shop shows 12 at a time and refreshes on the pet's daily schedule | O, W |
| Paid refresh | First manual refresh of the day is free, later ones climb steeply (10, 35, 60, 85, 110, 135, 160) | W |
| Sinks | Cosmetics, dyes, trips, shop refreshes, gifts to friends (about 200 each), streak repair | O, W |
| Subscription | Core loop is free. The paid tier adds more prompts, more encouragement types, more timer and soundscape options, extra event rewards, unlimited saved rooms, extra micropet clothing | R |
| Sponsorship | Community-funded free subscriptions and a "cannot afford it" path | R |

## 8. Social

| Feature | Mechanic | Tag |
|---|---|---|
| Friending | Friend code or invite link; friendships are mutual (add and remove reflect on both sides); invite rewards | O |
| Friend space | Friends appear as pets in a shared neighbourhood view, eight per page; no hard friend cap | W |
| No chat | There is deliberately **no messaging**; safety reviewers praise this | R |
| Encouragement | Tap a friend's pet to visit it at home, then pick from a menu of preset sentiments (hug, cheer, calm, and similar). Incoming ones show as a heart on the sender and in a summary inbox | W |
| Friendship level | Sending encouragement raises a per-friend friendship level | W |
| Quest tie-in | Daily quests sometimes ask you to send encouragement, and sending it pays energy | W, R |
| Gifting | Send a clothing or furniture item to a friend for a flat currency fee; one gift per friend per day on the free tier; cannot gift colors; cannot gift something the friend already owns | O, W |
| Gift requests | A wishlist-style request mechanic exists | W |
| Accountability | Share a specific goal's progress with chosen friends; a friend can also be invited to partner on a goal. The follower can unfollow or mute | O, W |
| Privacy boundary | Friends see pets and shared goals only; journals and moods stay private | M, R |
| Prompts with friends | Reflection and kindness prompts that insert a friend's name; an "answer together" question feature is listed on the wiki | W |

## 9. Events, seasons, streaks

| Feature | Mechanic | Tag |
|---|---|---|
| Monthly event | A themed limited-time event each month with a banner in the quests tab | O |
| Progress unit | One step on the reward track per day you energise the pet. The track counts **days you took part**, not dates, so joining late or skipping days does not skip rewards in sequence | O |
| Rewards | Themed clothing and furniture along the track, with an exclusive micropet near the end (reported at about 25 active days in the month) | O, W |
| Catch-up | Past event collectibles can later come out of random eggs; there is a help article on claiming past event rewards | O, W |
| Opt-out | Events can be switched off in settings | O |
| Streak | Counts days the app was **opened**, not goals done; checking in is enough | O |
| Repair | A missed day can be repaired with currency, or with a free repair token earned every 3 adventures (bank holds at most 2) | O |
| Pause mode | A settings switch that freezes the streak for planned time away | O |
| Daily quests | A small set that changes every day | O |

## 10. Micropets and collectibles

| Aspect | Mechanic | Tag |
|---|---|---|
| What | Tiny companion creatures that follow the main pet; collectible, with their own small clothing line | W, R |
| Lab | An egg is **attached to one of your goals**; completing that goal 7 times hatches it. A daily goal therefore hatches one a week | O, W |
| Commitment | Only one goal can be linked; switching the linked goal resets progress to zero | W |
| Randomness | The hatch is random and duplicates are possible | W |
| Egg supply | A new egg can be picked up right after a hatch, or is offered periodically | W |
| Growth toggle | Micropets grow up, with a per-pet setting to keep them as babies forever | W |
| Other sources | Event tracks, hatched-egg rewards, friend referrals | O, W |

## 11. Widgets and notifications

| Feature | Mechanic | Tag |
|---|---|---|
| Home-screen widget | Shows what the pet is doing right now without opening the app | O |
| Widgets as retention | A games-industry teardown treats the widgets as the app's main retention surface | R |
| Goal reminders | Per-goal notification times | R |
| Pet-voiced pushes | Notifications written as the pet wanting to tell you something; at least one reviewer reported guilt from these after lapsing | R |
| Volume | "Too many notifications" is one of the three most-cited complaint themes in one review roundup | R |

## 12. Onboarding

- Very long: independent captures count 34 to 46 steps [R].
- Order, roughly: pick an egg, name the pet, set pronouns, choose a personality leaning, answer questions about
  which areas you want support with and where you procrastinate, receive a generated starter plan, welcome gift,
  then a subscription offer with free trial [R].
- Criticism: early questions give little feedback about what they change; core concepts (energy, adventures,
  the currency, levelling) are not explained; the paywall arrives before the user has felt the loop [R].

---

## What people love

- **The pet itself.** Emotional attachment to a named, dressed, slowly growing creature is the top driver of
  loyalty and the reason long-term users stay.
- **Gentleness.** No punishment, no dying pet, low-mood days get extra kindness and extra reward.
- **Tiny wins count.** Any action, however small, moves the bar. Praised by people with low energy, ADHD,
  depression or chronic illness as the first habit app that did not make them feel worse.
- **Own goals, not a program.**
- **Something to come back to.** The return-from-adventure story and the daily-new shop give a reason to open
  the app twice a day (morning send-off, evening return).
- **Safe social.** Preset encouragement with no chat means no pressure and no moderation worries.
- **Whimsy and craft.** Tone, art and the pet's voice.
- **Accountability without judgment.** Therapists report recommending it to clients.

## What people complain about

- **Paywall and pricing.** The most common complaint: price, trial-to-charge confusion, upsell pop-ups.
  (Irrelevant to us, but the lesson is how much resentment "nice things locked away" creates.)
- **Unclear systems.** Energy, adventures, currency and growth are not explained; the developer itself retired a
  goal-bundle system because people did not understand it; useful features are buried.
- **Too long an onboarding** before any payoff.
- **Notification volume and guilt.** Pet-voiced "come back" pushes land as guilt for lapsed users.
- **Shopping pressure.** Reviewers note the app leans heavily on dressing and furnishing.
- **Energy mechanic friction.** Cited as a top-three complaint theme: the link between effort and the bar feels
  arbitrary to some, and a full bar early in the day leaves later goals feeling unrewarded.
- **Random duplicates** from eggs; **manual claim taps** for rewards already earned.
- **Limited-time items** that never return create fear of missing out.
- **Bugs, lag, and lost data.** Losing a long-raised pet is the one unforgivable failure.
- **Thin two-person story.** Social features are one-to-many and shallow; nothing is built for a pair.
  A search for couples using it together surfaced nothing.

## Lessons for the Cove (design implications)

1. Keep fuel input-agnostic and generous; make the effort-to-fuel rule visible on every button.
2. Count progress in **days taken part**, never calendar days.
3. Two daily beats (send-off and return) are the retention engine; the return must always carry something new.
4. Give the companion opinions of its own. Independence is what makes it feel alive.
5. Explain the loop in under a minute by playing it once, not by describing it.
6. Sync and backup are a feature: never lose an otter.
7. Auto-grant rewards; no claim chores.
8. Nothing leaves forever; everything missed can be earned later.

---

## Ideas for Otter Half

All original, all two-player, all within the brief (Shells, Pearls, Bond, no shaming, async-first).

1. **Paws-linked expeditions.** Each partner's self-care fills their own otter's warmth meter. When both are
   full on the same local day, the otters set out *together* on a joint drift and the trip returns a Pearl and
   a two-otter story. If only one is full, that otter goes on a shorter solo paddle and brings back a keepsake
   addressed to the partner's otter. Nobody waits; together is simply better.

2. **Sealed double replies.** A returning expedition poses one small "what do you make of this?" question.
   Each partner answers in a private document; answers unseal when both are in (or after 24 hours with the
   absent partner's otter answering in character). Each reply shifts that partner's otter traits; matching and
   contrasting replies are both celebrated with different little scenes.

3. **Otters with their own taste.** Each otter rolls hidden likes and dislikes from a seeded table. Partners
   discover the *other* partner's otter's tastes through expeditions and can use them to pick gifts, so there is
   a light guessing game about each other's companion.

4. **Kelp anchor instead of a streak.** Show a cumulative "tides together" count that only ever grows. Missed
   days do nothing. Either partner can drop a "low tide" flag for rest, illness or travel that tells the other
   only that the otter is resting, with no reason required and no stat anywhere that compares the two partners.

5. **Kinder on hard days.** A low mood check-in privately raises that partner's Shell rate for the day, pins
   the calm kit to the top, and offers one optional tap: "let my partner know I could use a soft day". The
   partner sees a floating lantern, never the mood value. Mood data is a private document by default.

6. **Breathe as two.** A calm exercise in the Live kit: two rings, one per partner, and the goal is to drift
   into the same rhythm; haptics pulse when in phase. Async mode: record a 60-second breathing trace that the
   partner can follow later, with the recorder's otter demonstrating.

7. **Tide-pool eggs with two parents.** An egg is tethered to one goal from *each* partner. It hatches when the
   combined completions reach a target, with a minimum share from each so neither can carry it alone. Duplicates
   are impossible: the pool hatches the next undiscovered critter, and later repeats become color variants.

8. **Care requests and paw squeezes.** A partner can pin a small "would love it if you…" wish to the other's day
   (drink water, text your sister). It is an invitation, not a task: it expires silently, and completing it sends
   an automatic thank-you animation. Preset one-tap encouragements (paw squeeze, shell toss, back-float) cost
   nothing, are uncapped, and are distinct from chat.

9. **Two nooks and a commons.** The Cove has a private nook per otter and a shared commons. Nooks are
   decorated by their owner; the commons accepts items from either partner, and placing a piece there while
   the partner is away leaves a "look what I did" marker. Saved layouts swap with one tap. Surprise make-over:
   spend Shells to secretly redecorate the partner's nook for a day.

10. **Same market, shared wishlist.** A small daily stall seeded by the date so both phones see identical stock,
    with one free reshuffle each. Hearting an item puts it on a wishlist the partner can see and buy as a gift.
    A separate Pearl shelf sells only two-otter items (matching scarves, a double hammock, a tandem float).
    Nothing is ever retired; old stock cycles back.

11. **Three small ripples a day.** Daily quests come in a set of three: one for me, one for you, one for us.
    The "us" ripple is always completable asynchronously (both answer today's question, both check in, send and
    return a squeeze). Rewards land automatically. Weekly "areas" milestones use the 2 / 4 / 6 active-day shape,
    counted per partner, with a Pearl when both reach the same tier.

12. **Care areas with an "Us" shelf.** User-editable areas of life, each drawn as a patch of kelp forest that
    thickens with activity. A built-in shared area holds couple goals where either or both can tick, with three
    completion modes per goal: either of us, each of us, or together at once.

13. **Seasons that wait for you.** A monthly themed track advanced by couple-days taken part: one step if either
    partner was active, a bonus half-step if both were. The track never expires; finishing it late is fine and
    last season's keepsake critter joins the tide pool afterwards.

14. **Letters from the other otter.** Instead of a surveillance feed, each morning one partner's otter "writes"
    a short templated note about something nice that happened in the Cove (an item placed, an expedition
    returned, a critter hatched). It reports world events only, never goals missed or moods logged.

15. **Growing up side by side.** Otters age on expedition-days, independently, so a busy partner's otter is
    simply younger, never "behind". Cove expansions unlock on the *sum* of both otters' expedition-days, and a
    life-stage change triggers a small ceremony the other partner is invited to (a private note revealed then).

16. **Duo personality.** Each otter has four or five trait sliders moved by replies. The pair of profiles maps
    to a rotating "duo title" and unlocks duo idle animations in the Cove (the planner and the dreamer, two
    chaos gremlins), giving couples something to laugh about and screenshot.

17. **The peek screen.** A PWA has no home-screen widget, so the app's first paint is a full-bleed "what the
    otters are doing right now" scene with one-thumb quick actions (check in, tick a goal, squeeze). It works
    from the offline cache, and the app icon badge carries the "your otter is back" signal.

18. **One-minute first run.** Onboarding is: name your otter, pick one tiny thing to do right now, do it, watch
    the otter paddle off. Everything else (areas, reminders, traits) is introduced by the otters over the first
    week. The second partner joins straight into a living Cove and gets a welcome gift left by the first.

19. **Expedition journal as a shared scrapbook.** Every returned expedition, sealed reply pair and hatch is
    filed into a two-author scrapbook, so months of small moments become a browsable history of the couple.

20. **Gratitude raft-up.** The evening wind-down asks each partner one gratitude line, private by default with a
    per-entry "share with partner" toggle. If both wind down on the same night the otters fall asleep holding
    paws (a Pearl moment); if only one does, that otter wraps in kelp and sleeps contentedly.

---

## Sources

Official (read through search summaries; direct fetch was blocked):

- https://help.finchcare.com/hc/en-us/categories/37934152903309-Finch-Features
- https://help.finchcare.com/hc/en-us/articles/42149821015693-New-User-Guide
- https://help.finchcare.com/hc/en-us/articles/37780316582413-Adding-Friends
- https://help.finchcare.com/hc/en-us/articles/37780438941965-Seasonal-Event-Overview
- https://help.finchcare.com/hc/en-us/articles/38508917050893-Understanding-the-Seasonal-Event-Calendar
- https://help.finchcare.com/hc/en-us/articles/37780736136205-Understanding-Streaks
- https://help.finchcare.com/hc/en-us/articles/37935977276813-Shops-in-Finch-Outfits-Travel-and-More
- https://help.finchcare.com/hc/en-us/articles/37780000231309-Exploring-the-Finch-Home-Page
- https://help.finchcare.com/hc/en-us/articles/37943131828749-Daily-Quests
- https://help.finchcare.com/hc/en-us/articles/37780731973133-Self-Care-Areas
- https://help.finchcare.com/hc/en-us/articles/37780505907469-Using-the-Micropet-Lab
- https://help.finchcare.com/hc/en-us/articles/37780412676493-Gifting-Items
- https://help.finchcare.com/hc/en-us/articles/37943772406413-Accountability-Buddies
- https://help.finchcare.com/hc/en-us/articles/39758423780621-The-Finch-Widget
- https://help.finchcare.com/hc/en-us/articles/37935669335309-Our-Approach-to-Self-Care
- https://befinch.notion.site/Finch-FAQ-474652d0123d4883ac7a0cd6c8f5aa70
- https://befinch.notion.site/Self-Care-Areas-FAQ-1a4578a0b48e80bfbd85e85a6008180f
- https://finchcare.com/about-finch
- https://apps.apple.com/us/app/finch-self-care-pet/id1528595748
- https://play.google.com/store/apps/details?id=com.finch.finch&hl=en_US
- https://www.threads.com/@finchcare/post/C85axTEv9n9

Community wiki:

- https://finch.fandom.com/wiki/Energy
- https://finch.fandom.com/wiki/Stages_of_Growth
- https://finch.fandom.com/wiki/Adventuring
- https://finch.fandom.com/wiki/Activities
- https://finch.fandom.com/wiki/Mood_logger
- https://finch.fandom.com/wiki/First_Aid
- https://finch.fandom.com/wiki/Reflections
- https://finch.fandom.com/wiki/Movements
- https://finch.fandom.com/wiki/Act_of_Kindness
- https://finch.fandom.com/wiki/Quests
- https://finch.fandom.com/wiki/Self-care_Areas
- https://finch.fandom.com/wiki/Micropets
- https://finch.fandom.com/wiki/Tree_Towns
- https://finch.fandom.com/wiki/Good_Vibes
- https://finch.fandom.com/wiki/Gifts
- https://finch.fandom.com/wiki/Gift_Request
- https://finch.fandom.com/wiki/Answer_with_friends
- https://finch.fandom.com/wiki/Birbhouse
- https://finch.fandom.com/wiki/The_Color_Studio
- https://finch.fandom.com/wiki/Locations
- https://finch.fandom.com/wiki/Unlogged_discoveries
- https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/Finch

Reviews, teardowns, press:

- https://www.engadget.com/apps/this-self-care-virtual-pet-is-helping-me-get-my-act-together-160027169.html
- https://androidauthority.com/finch-habit-tracker-app-hands-on-3537434
- https://www.bustle.com/wellness/finch-app-review-features-price
- https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html
- https://yourstory.com/2022/06/app-review-self-care-pet-finch-gamifies-mental-wellbeing/amp
- https://www.internetmatters.org/advice/apps-and-platforms/wellbeing/finch/
- https://www.deconstructoroffun.com/blog/x0hd2ssr80y5n7gv0w967pg7hwd7tl
- https://appbot.co/blog/finch-app-reviews-emotional-attachment-user-retention-product-loyalty/
- https://www.trustpilot.com/review/finchcare.com
- https://makeheadway.com/blog/finch-app-review/
- https://unstar.app/blog/day-one-journey-reflectly-stoic-finch-journaling-apps-ranked-2026
- https://screensdesign.com/articles/finch-app-onboarding-design/
- https://ixd.prattsi.org/2026/02/design-critique-finch-self-care-pet-ios-app/
- https://lazyweb.com/flow/finch/onboarding
- https://gallery.reteno.com/flows/app-screens-finch
- https://www.techharry.com/2026/11/finch-self-care-pet-review.html
- https://pandahelp.vip/finch-self-care-pet/more-finch-app-info-and-strategies-for-users/
- https://dishabhatia.substack.com/p/the-self-care-bird-app-finch
- https://cehhs.utk.edu/ero/managing-self-care-through-the-finch-app/
- https://www.metafilter.com/207203/Habit-forming-for-good-with-Finch
- https://github.com/Bamcrab/code-finch (an unofficial personal recreation; used only as a cross-check on growth numbers and slot counts)
