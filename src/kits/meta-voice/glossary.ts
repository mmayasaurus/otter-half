// The words of the Raft (spec 6.1), one row per term. Casing of the `strict` rows is checked by lintShape.
import type { GlossaryEntry, TermId } from './types';

type Row = [id: TermId, term: string, plain: string, owner: string, strict: boolean, meaning: string];

const ROWS: readonly Row[] = [
  ['raft', 'the Raft', 'your shared space', 'meta-onboarding', true, 'The couple\'s private space. "On the Raft", never "in".'],
  ['partner', 'partner', 'partner', 'meta-voice', false, 'One of the two members. Prefer the display name. "Your person" in pairing copy only.'],
  ['otter', 'otter', 'otter', 'pet-otter-kit', false, 'Each partner\'s own avatar and companion: "your otter", "Sam\'s otter". Never "pet".'],
  ['cove', 'the Cove', "the otters' home", 'pet-cove', true, "The otters' shared home."],
  ['shells', 'Shells', 'common currency', 'meta-economy', true, 'Always capitalised, always this word. "Shells" is never used for anything else: the marks on the Tide Chart are "days".'],
  ['pearls', 'Pearls', 'together currency', 'meta-economy', true, 'Belong to the Raft. Only ever from things both partners did.'],
  ['bond', 'Bond', 'shared level', 'meta-economy', true, 'The Raft\'s level: "Bond level 7". Never "XP" in copy.'],
  ['float', 'the Float', 'home', 'meta-home', true, 'The home screen.'],
  ['compass', 'the Compass', 'all features', 'meta-hub', true, 'The hub.'],
  ['wake', 'the Wake', 'activity feed', 'meta-notify', true, 'The shared feed of moments.'],
  ['bottlePost', 'Bottle Post', 'inbox', 'meta-notify', true, 'The inbox.'],
  ['bottle', 'a bottle', 'a piece of news', 'meta-notify', false, 'One inbox item: "A bottle washed up."'],
  ['dailyBottle', 'the daily bottle', 'daily summary', 'meta-notify', false, 'The one bundled digest.'],
  ['waiting', 'Waiting for you', 'things to open', 'meta-notify', false, 'The tray of things that need a tap. Things wait; people never do.'],
  ['togetherDays', 'Together Days', 'days you both showed up', 'meta-rhythm', true, 'A lifetime count. Never "streak", never "in a row".'],
  ['tideChart', 'Tide Chart', 'your last 7 days', 'meta-rhythm', true, 'Seven marks for seven days.'],
  ['pawHold', 'Paw Hold', 'daily hello', 'meta-rhythm', true, 'The two-second daily ritual. In the Wake: "We held paws."'],
  ['tideGoal', 'Tide Goal', 'weekly goal', 'meta-rhythm', true, 'The pooled weekly goal. The total is shown, never the split.'],
  ['ashore', 'ashore', 'away', 'meta-rhythm', true, 'Away mode: "Sam is ashore." No reason, no duration.'],
  ['quietTide', 'quiet tide', 'mute', 'meta-notify', true, 'A private mute for 1, 4 or 24 hours.'],
  ['tuckedIn', 'all tucked in', 'done for today', 'meta-rhythm', false, "The end of a member's day."],
  ['tideCode', 'tide code', 'invite code', 'meta-onboarding', true, 'The six-character pairing code, shown as 3 + 3.'],
  ['boardingPass', 'boarding pass', 'one-time entry code', 'meta-settings', true, 'Issued by the partner to get back in.'],
  ['raftKey', 'Raft key', 'recovery phrase', 'meta-settings', false, "A member's private recovery phrase."],
  ['crates', 'moving-in crates', 'first-week tour', 'meta-onboarding', false, 'The seven first-week spotlights.'],
  ['basket', 'welcome basket', 'things left for arrival', 'meta-onboarding', true, 'What one partner prepares before the other joins.'],
  ['locker', 'the Locker', 'settings', 'meta-settings', true, 'Settings.'],
  ['logbook', 'the Logbook', 'achievements and keepsakes', 'meta-keepsakes', true, 'Keystones, collections, keepsakes.'],
  ['keystones', 'Keystones', 'achievements', 'meta-keepsakes', true, 'Never "achievements", "badges" or "trophies" in copy.'],
  ['almanac', 'the Almanac', 'calendar of seasons', 'meta-seasons', true, 'Seasons, paths and special days.'],
  ['smallTides', 'small tides', 'weekend themes', 'meta-seasons', false, 'Light themes that return every year.'],
  ['raftDay', 'Raft Day', 'monthly anniversary', 'meta-seasons', true, 'The monthly mini-anniversary of pairing.'],
  ['tideReport', 'Tide Report', 'weekly recap', 'meta-recap', true, 'Three warm cards a week.'],
  ['lanternCoast', 'Lantern Coast', 'a place to spend Shells', 'meta-economy', true, 'The endless place to spend Shells.'],
  ['chirp', 'chirp', 'quick hello', 'meta-home', false, 'A quick touch: "Sam sent a chirp."'],
  ['coo', 'coo', 'quick hello', 'meta-home', false, 'A quick touch, the soft one.'],
  ['chuckle', 'chuckle', 'quick hello', 'meta-home', false, 'A quick touch, the amused one.'],
  ['whistle', 'whistle', 'quick hello', 'meta-home', false, 'A quick touch, the admiring one.'],
  ['atSea', 'at sea', 'offline', 'meta-voice', false, 'This phone has no signal.'],
  ['resting', 'resting until morning', 'daily rewards paused', 'meta-economy', false, 'A daily ceiling was reached. Everything still works.'],
];

export const GLOSSARY: readonly GlossaryEntry[] = Object.freeze(
  ROWS.map(([id, term, plain, owner, strict, meaning]) => Object.freeze({ id, term, plain, meaning, owner, strict })),
);

/** The exact form of every term: `TERM.wake` is "the Wake". */
export const TERM: Readonly<Record<TermId, string>> = Object.freeze(
  Object.fromEntries(GLOSSARY.map((entry) => [entry.id, entry.term])) as Record<TermId, string>,
);
