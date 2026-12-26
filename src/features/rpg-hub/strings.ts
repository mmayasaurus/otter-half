// Every word the hub shows. Voice: seaside warmth and dry maritime paperwork; an invitation, never a debt.
// No line says when somebody was last here, or what somebody has not done (spec 2.3). strings.test.ts reads all of it.
// The one exception is TODAY_LABELS in today.ts, which has to stay free of kit imports; the same test covers it.
import { hash32 } from '@/kits/rpg-engine';
import type { NodeKind, Unlock } from '@/kits/rpg-engine';
import { fmt } from '@/kits/rpg-ui';

export const S = {
  title: 'The Gentle Latitudes',

  // ---- prologue, roster, hand-off (3.1)
  'prologue.dots': 'Card {n} of 3',
  'prologue.next': 'Next',
  'prologue.skip': 'Skip the speech',
  'roster.form': 'Form 1-A: Declaration of Intent to Hold One End. Two signatures required. One will do for now.',
  'roster.pace': 'How do you two like to play?',
  'roster.pace.help': 'You can change this whenever you like. Steps arrive 3 a morning either way.',
  'roster.sign': 'Sign the roster',
  'roster.beside': 'Sign beside {partnerHero}',
  'handoff.title': 'One end is yours',
  'handoff.partner': '{partnerHero} has tied on to one end. The other is yours.',
  'handoff.fray': 'Fray has picked up the spare end and will not be talked out of it.',
  'handoff.go': 'Make my Tender',

  'pace.daily': 'A little most days',
  'pace.weekends': 'Mostly weekends',
  'pace.toast': 'The pace is now {label}.',

  // ---- home
  'home.settings': 'Adventure settings',
  'home.both': 'You are both here.',
  'home.level': 'Level {n}',
  'home.xp': '{into} of {toNext} XP for the pair',
  'home.xp.top': 'Level 30. The sea salutes.',
  'home.xp.label': 'Shared experience',
  'home.map.open': 'Whole chart',
  'home.map.fold': 'Fold the chart',
  'home.party': 'The two ends',
  'home.tiles': 'Along the harbor',
  'hero.you': '{name}, {calling}, level {n}, you',
  'hero.other': '{name}, {calling}, level {n}',
  'fray.name': 'Fray',
  'fray.tag': 'holding the spare end',
  'fray.label': 'Fray, holding the spare end',
  'fray.sheet.title': 'About the spare end',
  'fray.sheet': "Fray holds the other end until a second Tender ties on. A Tender who joins later starts at the party's level, with nothing to make up.",

  // ---- chapter card (4.3)
  'chapter.prologue': 'Prologue · {title}',
  'chapter.nth': 'Chapter {n} · {title}',
  'chapter.tending': 'Tending · every line lit',
  'chapter.open': 'Chapter {n}, {title}. Open the trail.',
  'leg.tied': 'Tied. {region} is snug.',
  'leg.active': 'Leg {leg} of {legs} · stop {stop} of {stops}',
  'leg.ready': 'Leg {leg} of {legs} is ready when you are.',
  'leg.tie': 'The line is ready to be tied.',
  'leg.inking': 'The chart past here is still being inked.',
  'beat.done': 'done',
  'beat.now': 'now',
  'beat.ahead': 'ahead',

  // ---- the next tiny thing (4.4)
  'next.or': 'Or:',
  'caption.step': 'Uses 1 of your {n} {n|Step|Steps}',
  'caption.free': 'Free while you are both here',
  'caption.steps-resting': 'Your Steps are resting until morning. Plenty else to do.',
  'caption.pick-sealed': 'Your pick for the fork is sealed. The trail decides soon.',
  'caption.for-two-below': '{title} is saved for two. Meanwhile:',
  'caption.chart-inking': 'The next island is still being charted. Meanwhile:',
  'toast.steps': 'Your Steps are resting until morning.',
  'toast.closed': 'That door is still being painted. Try another.',
  'error.odd': 'That slipped off the hook. Give it another go.',

  // ---- for two (4.6)
  'two.half': 'Get my half ready',
  'two.knack': 'A Pair Knack to pick together',
  'two.knack.sub': 'Seal your pick whenever you like. It opens when both are in.',

  // ---- the Yarn so far (4.7)
  'recap.title': 'The Yarn so far',
  'recap.read': 'Read it all',
  'recap.close': 'Lovely',
  'recap.kitbag': 'Something new is in your Kitbag.',
  'recap.level': 'The pair of you are Level {n} now.',
  'recap.flourish': 'Best roll: a flourish on {trait}, {total} on the dice.',
  'recap.flourish.kit': 'Best roll: a flourish. Somebody wrote it down.',
  'recap.tug': 'Biggest tug: {best} in one go.',
  'recap.setback': 'Funniest setback: {line}',
  'recap.setback.kit': 'Funniest setback: a tactical retreat, conducted with great dignity.',
  'recap.fray': 'Fray, on your orders: Standing Order {rule}, {skill}. It worked. Fray is unbearable about it.',
  'recap.fray.rule': 'Fray followed your Standing Order {rule} to the letter.',
  'recap.fray.kit': 'Fray held your end throughout and has asked for a certificate.',

  // ---- tiles (3.3)
  'tile.new': 'new',
  'tile.learn': 'something to learn',

  // ---- island sheet (3.4)
  'island.far': 'Not charted yet. The line has to reach it first.',
  'island.next': 'Next along the line: {title}.',
  'island.inking': 'Charted, not yet reachable. The ink is still drying.',
  'island.tied': 'Tied.',
  'island.star': 'Your star here: {star}.',
  'island.open': 'Open the trail',
  'island.flag': 'See the flag',

  // ---- settings (3.5)
  'set.offline': 'These need a connection. Everything else is saved on this phone.',
  'set.unsigned': 'The rest opens once the roster is signed.',
  'set.pace': 'Pace',
  'set.pace.help': 'Steps arrive 3 a morning either way. On the weekend pace you can keep 21 Steps instead of 9. This is shared: it changes for both of you.',
  'set.tuning': 'Tuning',
  'set.gentler': 'Gentler untanglings',
  'set.gentler.help': 'Loose Ends go a little easier. Story and loot stay exactly the same. Either of you can ask; it is on for the pair while either ask stands.',
  'set.gentler.pair': 'On for the pair right now.',
  'set.knottier': 'Knottier untanglings',
  'set.knottier.help': 'One more Knot on the big ones and Loose Ends with more pull. Needs both of you.',
  'set.knottier.rest': 'Resting while a gentler ask stands.',
  'set.table': 'Table',
  'set.open': 'Open table',
  'set.open.help': "See each other's plans as drafts, instead of at the reveal. Needs both of you.",
  'set.kettle': 'Kettle',
  'set.kettle.help': 'How deep the Kettle may go when it asks the two of you something. It goes as deep as you are both up for, and no deeper.',
  'set.kettle.now': 'Right now the Kettle asks at: {depth}.',
  'set.together': 'Together',
  'set.dont-wait': "Don't wait for me",
  'set.dont-wait.help': 'Together moments go ahead with Fray when I am not around. Nothing is lost either way.',
  'set.notices': 'Notices',
  'set.notices.turn': 'Your half is ready',
  'set.notices.gifts': 'Gifts and Waymarks',
  'set.notices.news': 'Harbor news',
  'set.notices.help': 'Switched off, these arrive already read. The map always shows what is ready.',
  'set.reveals': 'Reveals',
  'set.versions': 'Chart {content} · Rules {engine} · Save {save}',

  // ---- ceremonies (3.6)
  'line.title': '{region} is tied.',
  'line.next': 'The line to {next} is lit.',
  'line.star': 'Your star: {star}.',
  'line.go': 'Onward',
  'level.title': 'Level {n}',
  'level.pair': 'for the pair of you',
  'level.see': 'See what is new',
  'level.close': 'Lovely',
  'joined.title': '{partnerHero} has tied on. Two ends held.',
  'joined.body': 'Level {n}, same as you. Fray hands over the spare end with great ceremony and some reluctance.',
  'joined.go': 'Welcome aboard',
  'sworn.title': 'Tender {name}, {calling}.',
  'sworn.one': 'One end held. Fray has the other.',
  'sworn.two': 'Two ends held.',
  'sworn.go': 'To the map',

  // ---- home card (4.10)
  'widget.open': 'Open the chart',
} as const;

export type StringKey = keyof typeof S;

/** Titles and phrases may run longer than a name does. */
const PHRASE = 60;
export const say = (key: StringKey, v: Record<string, string | number> = {}): string => fmt(S[key], v, { maxLen: PHRASE });

// ---- prologue cards (3.1)

export const PROLOGUE = [
  'The Gentle Latitudes are a warm sea of small islands, tied to one another by living kelp-lines. Lately the lines have gone slack. The islands are sliding apart, politely, a little further each week.',
  'Where a line sags, Loose Ends turn up: small creatures made of things left undone. An Odd Sock. A Later. Nobody is in danger. Everything is slightly untidy.',
  'Tenders walk the lines and tie the loose ones again. A line has two ends, so Tenders are sworn in twos. Keeper Marigold Bilge has a roster, a pen that mostly works, and two blank spaces.',
] as const;

export const BEATS = ['Arrive', 'Settle in', 'The Turn', 'Tie up'] as const;

// ---- labels for the next tiny thing (6.2). `{title}` falls back to GENERIC when content is missing.

export const LABELS = {
  begin: ['Sign the roster'],
  'make-hero': ['Make my Tender'],
  'my-half.plan': ['Your half of the plan: {title}', 'Seal your end: {title}'],
  'my-half.vote': ['Your say at the Crossroads', 'The Crossroads wants your pick'],
  'my-half.kettle': ['The Kettle has a question for you', 'A question is keeping warm'],
  'my-half.pick': ['Your pick is wanted: {title}'],
  'together-now': ['Together now: {title}'],
  resume: ['Back to {title}', 'Pick up the line: {title}'],
  'resume.fray': ['{title}, with Fray'],
  'swear-in': ['Get sworn in properly', 'Sign Form 7-C'],
  'follow-up': ['First: {title}', 'There is more to it: {title}'],
  'tie-up': ['Tie up {region}', 'Two ends, one rope: {region}'],
  fork: ['Choose the way'],
  'next.untangle': ['Onward: an untangling', 'Onward: something needs settling'],
  'next.knotty': ['Onward: a knotty one'],
  'next.scene': ['Onward: {title}', 'Onward: a scene'],
  'next.camp': ['Onward: the Kettle stop'],
  'next.trader': ['Onward: a trader on the path'],
  'next.cache': ['Onward: a cache'],
  'next.snarl': ['Onward: {title}'],
  'next.tieup': ['Onward: the tie-up'],
  'set-out': ['Set out: {title}'],
  'set-out.again': ['Set out again: leg {leg} of {legs}'],
  tending: ['{region} has a flag up'],
  'odd-job': ['Odd Job: {title}'],
  learn: ['{hero} has something new to learn'],
  knack: ['Seal your Pair Knack pick'],
  orders: ['Write Standing Orders for Fray'],
  kitbag: ['Sort the Kitbag'],
  sheet: ['Look in on {hero}'],
} as const satisfies Record<string, readonly string[]>;
export type LabelKey = keyof typeof LABELS;

/** What a run is called when its content is not at hand. */
export const GENERIC: Record<NodeKind, string> = {
  untangle: 'an untangling', knotty: 'a knotty one', scene: 'a scene', camp: 'the Kettle stop', trader: 'the trader',
  cache: 'the cache', snarl: 'the Snarl', tieup: 'the tie-up',
};
/** "Odd Sock and friends", for more than one foe. */
export const AND_FRIENDS = '{name} and friends';

/** The same key always gives the same variant, so a label never changes while its thing stands. */
export const pickVariant = <T,>(list: readonly T[], key: string): T => list[hash32(key) % list.length]!;

const upperFirst = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
export function labelOf(row: LabelKey, key: string, v: Record<string, string | number> = {}): string {
  return upperFirst(fmt(pickVariant<string>(LABELS[row], key), v, { maxLen: PHRASE }));
}

// ---- small sets

/** Under the recap, in Dabble's hand (6.4). */
export const ASIDES = [
  'Dabble checked the spelling of everything except the names.',
  'Events may have occurred in a slightly different order. Or sea.',
  'Recorded faithfully, from a safe distance, inside a barrel.',
  'The biscuit count is accurate. Dabble is firm on this.',
  'Dabble has underlined the good parts. All of it is underlined.',
  'Any heroics described above are, if anything, understated.',
  'The smudge is tea. The other smudge is also tea.',
  'Signed, dated, and then un-dated, because the date was in the way.',
] as const;

/** Under the party strip while Fray fills the second place (6.5). */
export const FRAY_TODAY = [
  'Fray has been practicing holding. It is going very well.',
  'The spare end is held. Firmly. Slightly too firmly.',
  'Fray has tied itself to the roster for safekeeping.',
  'Fray saluted the kettle this morning. The kettle did not respond.',
  'Fray would like it known that the spare end is in excellent condition.',
  'Fray asked for a second spare end, in case the first one gets lonely.',
] as const;

export const TILE_COPY = {
  'rpg-hero': ['My Tender', 'Skills, Standing Orders, the look'],
  'rpg-gear': ['Kitbag', 'What you found, what it does'],
  'rpg-chronicle': ['The Yarn', 'Dabble wrote it down. Mostly.'],
  'rpg-lodge': ['The Ropewalk', 'Home, with a workbench'],
  'rpg-quests': ['The Slate', 'Odd Jobs and flags up'],
  'rpg-fishing': ['Line Fishing', 'One thumb, one line'],
  'rpg-galley': ['Galley', 'Slow things and hot things'],
} as const satisfies Record<string, readonly [title: string, tagline: string]>;
export type TileId = keyof typeof TILE_COPY;

export const KETTLE_LABEL = { sparks: 'Sparks', embers: 'Embers', 'deep-coals': 'Deep Coals' } as const;

/** Merged unlock rows of the level-up card (4.9). */
export const UNLOCK_COPY: Record<Unlock['kind'], readonly [one: string, many: string]> = {
  skill: ['A new skill to learn', 'A new skill to learn × {n}'],
  path: ['A Path to choose', 'A Path to choose × {n}'],
  trait: ['+1 to a Trait', '+{n} to spread over your Traits'],
  knack: ['A Pair Knack to pick together', 'A Pair Knack to pick together × {n}'],
  capstone: ['A capstone', 'A capstone × {n}'],
};

/** Everything above in one list, for the string test. */
export const ALL_STRINGS: readonly string[] = [
  ...Object.values(S), ...PROLOGUE, ...BEATS, ...Object.values(LABELS).flat(), ...Object.values(GENERIC), AND_FRIENDS, ...ASIDES,
  ...FRAY_TODAY, ...Object.values(TILE_COPY).flat(), ...Object.values(KETTLE_LABEL), ...Object.values(UNLOCK_COPY).flat(),
];
