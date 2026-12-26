// Every string the kit renders. Each template declares its keys, so one test can lint the whole table.
import type { CallingId, CheckBand, MarkId, Rarity, Signal, Slot, Speed, TraitId } from '@/kits/rpg-engine';
import { fmt, type FmtOptions } from './fmt';
import type { SealWhat } from './types';

export interface Line { t: string; keys: readonly string[] }
const L = (t: string, ...keys: string[]): Line => ({ t, keys });
/** Titles ("The Unposted Letter Office") are longer than names. */
const TITLE: FmtOptions = { maxLen: 80 };

export const say = (line: Line, v: Record<string, string | number> = {}, o?: FmtOptions): string => fmt(line.t, v, o);
export const sayTitle = (line: Line, v: Record<string, string | number>): string => fmt(line.t, v, TITLE);

// ----- label tables (public) -------------------------------------------------------------------------------------------

export const MARK_INFO: Record<MarkId, { label: string; blurb: string }> = {
  soaked: { label: 'Soaked', blurb: 'Wet through and a little off balance.' },
  warmed: { label: 'Warmed', blurb: 'Toasty, relaxed, guard well down.' },
  snagged: { label: 'Snagged', blurb: 'Caught on something and going nowhere.' },
  dizzy: { label: 'Dizzy', blurb: 'Currently seeing two of everything.' },
  listening: { label: 'Listening', blurb: 'Has stopped to hear you out.' },
  lit: { label: 'Lit', blurb: 'Standing in plain lantern light.' },
};
export const SIGNAL_INFO: Record<Signal, { label: string; blurb: string }> = {
  'setting-up': { label: 'Setting up', blurb: 'I am leaving a mark for you.' },
  'cover-me': { label: 'Cover me', blurb: 'I could use a paw this round.' },
  'going-big': { label: 'Going big', blurb: 'Spending my Focus on something large.' },
  'your-call': { label: 'Your call', blurb: 'I will fit around whatever you do.' },
  untying: { label: 'Untying', blurb: 'I am on the Knots.' },
  'saving-up': { label: 'Saving up', blurb: 'Quiet round. Building Focus.' },
};
export const SIGNAL_ORDER: readonly Signal[] = ['setting-up', 'cover-me', 'going-big', 'your-call', 'untying', 'saving-up'];
export const SPEED_INFO: Record<Speed, { label: string; blurb: string; order: 1 | 2 | 3 }> = {
  swift: { label: 'Swift', blurb: 'Goes first. Set up with this.', order: 1 },
  steady: { label: 'Steady', blurb: 'Goes in the middle.', order: 2 },
  slow: { label: 'Slow', blurb: 'Goes last and lands hard. Cash in with this.', order: 3 },
};
export const BAND_ORDER: readonly CheckBand[] = ['setback', 'mixed', 'clean', 'flourish'];
export const BAND_INFO: Record<CheckBand, { label: string; line: string }> = {
  setback: { label: 'Setback', line: 'That is how the good stories start.' },
  mixed: { label: 'Mixed', line: 'It works. Mostly.' },
  clean: { label: 'Clean', line: 'Neatly done.' },
  flourish: { label: 'Flourish!', line: 'Somebody write that down.' },
};
export const CALLING_LABEL: Record<CallingId, string> = {
  breakwater: 'Breakwater', whipcord: 'Whipcord', weatherhand: 'Weatherhand', kelpwright: 'Kelpwright', lightkeeper: 'Lightkeeper', rigger: 'Rigger',
};
export const TRAIT_ORDER: readonly TraitId[] = ['brawn', 'finesse', 'wits', 'heart'];
export const TRAIT_LABEL: Record<TraitId, string> = { brawn: 'Brawn', finesse: 'Finesse', wits: 'Wits', heart: 'Heart' };
export const SLOT_LABEL: Record<Slot, string> = { tool: 'Tool', garb: 'Garb', charm: 'Charm', memento: 'Memento' };
export const RARITY_LABEL: Record<Rarity, string> = { 0: 'Common', 1: 'Fine', 2: 'Rare', 3: 'Storied' };
export const STAT_LABEL: Record<'poise' | 'power' | 'ward', string> = { poise: 'Poise', power: 'Power', ward: 'Ward' };
export const CHOICE_TAG: { onlyYou: string; partnerPicked: string; bothPicked: string; needsPaw: string; sway: string } = {
  onlyYou: 'only you', partnerPicked: 'your partner picked this', bothPicked: 'you both picked this', needsPaw: 'needs a paw', sway: 'Sway decides',
};

// ----- sentences -------------------------------------------------------------------------------------------------------

export interface SealCopy { seal: Line; empty: Line; mine: Line; theirs: Line; both: Line; noun: string }
export const SEAL_COPY: Record<SealWhat, SealCopy> = {
  plan: {
    seal: L('Seal my plan'), empty: L("Room here for {partner's} plan", 'partner'), mine: L('Sealed. You can still change it.'),
    theirs: L('{partner} has sealed a plan. Seal yours and both open.', 'partner'), both: L('Both plans'), noun: 'plan',
  },
  vote: {
    seal: L('Seal my vote'), empty: L("Room here for {partner's} vote", 'partner'), mine: L('Your vote is in the shell.'),
    theirs: L('{partner} has voted. Yours opens both.', 'partner'), both: L('Both votes'), noun: 'vote',
  },
  answer: {
    seal: L('Seal my answer'), empty: L("The kettle keeps a place for {partner's} answer", 'partner'), mine: L('Your answer is keeping warm.'),
    theirs: L('{partner} has left an answer in the kettle.', 'partner'), both: L('Both answers'), noun: 'answer',
  },
  pick: {
    seal: L('Seal my pick'), empty: L("Room here for {partner's} pick", 'partner'), mine: L('Picked and sealed.'),
    theirs: L('{partner} has picked. Yours opens both.', 'partner'), both: L('Both picks'), noun: 'pick',
  },
  ingredient: {
    seal: L('Seal my ingredient'), empty: L("The pot has room for {partner's} ingredient", 'partner'), mine: L('In the pot, lid on.'),
    theirs: L('{partner} has added something. No peeking.', 'partner'), both: L('Both ingredients'), noun: 'ingredient',
  },
};

/** TogetherCard: an invitation, never a debt. */
export const INVITES: readonly Line[] = [
  L('Better with two. The kettle is on whenever you are both here.'),
  L('This knot has two ends. One is yours.'),
  L('Saved for the pair of you. It will keep.'),
  L('Two signatures required. Form 7-C is very clear about this.'),
  L('A two-Tender job. No rush on it at all.'),
  L('Fray has put a little flag on this one.'),
  L('Some things want both of you in the room. This is one.'),
  L('It will be exactly where you left it.'),
  L('The rope is long enough for two. It was measured twice.'),
  L('Filed under Pairs. The harbor office is patient.'),
  L('One lantern is lit. There is a hook for the second.'),
  L('Good things are tied from both sides. So is this.'),
];
/** FrayBanner, second line while Fray holds and no order is quoted. */
export const FRAY_LINES: readonly Line[] = [
  L("Following {hero's} Standing Orders to the letter.", 'hero'),
  L('Fray has the other end and a very serious expression.'),
  L("{hero's} Standing Orders are in good paws. Good fibers, anyway.", 'hero'),
  L('Fray read the orders twice. Possibly upside down. It went fine.'),
  L('The other end is held. Firmly. Slightly too firmly.'),
  L("Fray salutes on {hero's} behalf.", 'hero'),
  L('Fray is standing up very straight about this.'),
  L("{hero's} end is in the care of a professional rope.", 'hero'),
];
export const REWARD_HEADINGS: readonly Line[] = [
  L('Tidy work.'), L('That is that sorted.'), L('Nicely tied.'), L('Settled, and politely too.'), L('Logged, stamped, filed.'),
  L('The sea is a little neater.'), L('Good knot. Good company.'), L('One less thing on the Slate.'), L('Dabble is already writing this up.'),
  L('Well hauled.'),
];
export const LOADING_LINES: readonly Line[] = [
  L('Coiling rope…'), L('Counting biscuits…'), L('Asking the kettle…'), L('Untangling the paperwork…'), L('Checking both ends…'), L('Waking Fray gently…'),
  L('Trimming the lantern…'), L('Unfolding the chart…'), L('Consulting a gull…'), L('Finding the other boot…'), L('Stamping Form 7-C…'),
  L('Letting the tide in…'), L('Airing the sails…'), L('Tuning the kelp-lines…'), L('Drying the logbook…'), L('Reading the small print…'),
];

export const NOTICE_COPY = {
  'needs-update': {
    title: L('Update to keep adventuring'),
    body: L('There is a newer chart of the Gentles than the one on this phone. Refresh and you are both on the same page.'), button: L('Refresh'),
  },
  'missing-chapter': {
    title: L('This island is still being charted'), body: L('The lines past here are not tied to the map on this phone.'), button: L('Back to the map'),
  },
  offline: {
    title: L('No signal out here'), body: L('This part needs both phones to shake paws with the harbor. Everything you sealed is safe.'), button: L('Try again'),
  },
  error: { title: L('A line slipped'), body: L('Nothing is lost. Give it another tug.'), button: L('Try again') },
  'no-hero': { title: L('Every line has two ends'), body: L('Make your Tender and the first one is yours.'), button: L('Make a Tender') },
} as const;

export const COPY = {
  back: L('Back'), skip: L('Skip'), next: L('Next'), you: L('you'),

  // screen and Steps
  stepsFree: L('Free while you are both here'),
  stepsFreeShort: L('Free together'),
  stepsCount: L('{n|# Step|# Steps}', 'n'),
  stepsTitle: L('Steps'),
  stepsRule: L('A Step opens the next stop on the main path.'),
  stepsEach: L('Each of you gets 3 every morning and can keep up to {cap}.', 'cap'),
  stepsShared: L('Anything you open while you are both here costs nothing.'),
  stepsSide: L('Everything off the main path is always free.'),
  stepsReady: L('You have {n|# Step|# Steps} ready.', 'n'),

  // bars, pips, Tether
  poise: L('{who} Poise {value} of {max}', 'who', 'value', 'max'), poiseBare: L('Poise {value} of {max}', 'value', 'max'),
  cover: L('cover {n}', 'n'), frazzled: L('Frazzled'),
  tangle: L('{who} Tangle {value} of {max}', 'who', 'value', 'max'), tangleBare: L('Tangle {value} of {max}', 'value', 'max'),
  settled: L('Settled'), settledOf: L('{who}, settled', 'who'),
  about: L('about {min}', 'min'), aboutRange: L('about {min} to {max}', 'min', 'max'), settlesIt: L('settles it'),
  focus: L('Focus {value} of {max}', 'value', 'max'), focusUses: L('this move uses {n}', 'n'), focusGives: L('this move gives {n}', 'n'),
  needsMore: L('needs {n} more', 'n'),
  tether: L('Tether {value} of {max}', 'value', 'max'), spliceReady: L('Splice ready'),

  // marks, signals
  markTurns: L('{n|# turn|# turns} left', 'n'),
  setByYou: L('Set by you'), setBy: L('Set by {name}', 'name'), setByPartner: L('Set by your partner'),
  setByYouLow: L('set by you'), setByLow: L('set by {name}', 'name'), setByPartnerLow: L('set by your partner'),
  canCash: L('you can cash this'), cash: L('cash'),
  markRule: L('A Tender who cashes a mark lands 50 percent harder. The best marks to cash are the ones your partner set.'),
  signalGroup: L('Signal (optional)'), signalHint: L('One hint for your partner. It shows as soon as you seal.'),
  signaled: L('{from} signaled: {label}', 'from', 'label'),

  // hero, skill, item cards
  level: L('Lv {n}', 'n'), levelLong: L('level {n}', 'n'), levelWord: L('Level {n}', 'n'), heldByFray: L('held by Fray'),
  poisePower: L('{label} {n}', 'label', 'n'),
  free: L('free'), costs: L('costs {n} Focus', 'n'), needsFocus: L('needs Focus'), sets: L('sets'), cashes: L('cashes'), cashesNow: L('cashes now'), selected: L('selected'),
  targetFoe: L('one Loose End'), targetAllFoes: L('all Loose Ends'), targetPartner: L('your partner'), targetSelf: L('yourself'), targetParty: L('both Tenders'),
  itemLevel: L('item level {n}', 'n'), twin: L('Twin'),
  thisOne: L('This one'), wearingNow: L('Wearing now'),
  deltaUp: L('+{n} {stat}', 'n', 'stat'), deltaDown: L('-{n} {stat}', 'n', 'stat'), deltaSame: L('Same {stat}', 'stat'),
  swaps: L('Swaps {worn} +{b} for {next} +{a}', 'worn', 'b', 'next', 'a'),
  gains: L('Gains: {trait}', 'trait'), givesUp: L('Gives up: {trait}', 'trait'),

  // rewards
  xpForPair: L('+{xp} XP for the pair', 'xp'), togetherBonus: L('Together +25%'), forThePair: L('For the pair'),
  nothingLoose: L('Nothing loose this time'), inKitbag: L("in {name's} Kitbag", 'name'), quietOne: L('A quiet one. The sea noticed anyway.'),
  jarResting: L('The shell jar is resting until morning. Everything else still counts.'), onward: L('Onward'),
  matCount: L('{n} x {name}', 'n', 'name'), wrapped: L('something wrapped'), bond: L('Bond +{n}', 'n'), tender: L('Tender'),
  xpToNext: L('{into} of {next} to the next level', 'into', 'next'),
  unlockSkill: L('a new skill'), unlockPath: L('a Path to choose'), unlockTrait: L('a Trait point'),
  unlockKnack: L('a Pair Knack to pick together'), unlockCapstone: L('a capstone'),

  // dice and odds
  setAside: L('set aside'), withPaw: L('with a paw'),
  rolledTwo: L('Rolled {a} and {b}.', 'a', 'b'), rolledThree: L('Rolled {a}, {b} and {c}.', 'a', 'b', 'c'),
  keptTwo: L('Kept {a} and {b}.', 'a', 'b'), plus: L('Plus {n}.', 'n'), minus: L('Minus {n}.', 'n'), total: L('Total {n}.', 'n'),
  oddsSure: L('very likely fine'), oddsLikely: L('likely fine'), oddsEven: L('could go either way'), oddsLong: L('a long shot'),

  // sealed pair
  yours: L('Yours'), theirs: L("{partner's}", 'partner'), theirsWhat: L("{partner's} {what}", 'partner', 'what'),
  byFray: L("Fray, by {hero's} Standing Orders", 'hero'), sealedBy: L('{partner} has sealed a {what}', 'partner', 'what'),
  sealedByAn: L('{partner} has sealed an {what}', 'partner', 'what'),
  tagSealed: L('sealed · closed until you are both in'), tagPrivate: L('sealed · private until you both answer'), tagOpen: L('open table'),
  sealedShort: L('sealed'), unseal: L('Unseal to change'), travels: L('Sealed on this phone. It travels when you are back in range.'),
  areOpen: L('{what} are open.', 'what'), here: L('{partner} is around', 'partner'),

  // Fray and waiting
  frayHolding: L("Fray is holding {hero's} end", 'hero'), order: L('Standing Order {n}', 'n'), byStance: L('By stance'),
  oneForTwo: L('{what} is one for two', 'what'), invitationWith: L('An invitation is with {partner}.', 'partner'),
  frayHours: L('Fray can take the other end in about {n|# hour|# hours}', 'n'), frayMinutes: L('Fray can take the other end in about {n} minutes', 'n'),
  frayAlmost: L('Fray is almost ready'), frayReady: L('Fray is ready when you are'),
  continueFray: L('Continue with Fray'), invite: L('Send an invitation'), invited: L('Invitation sent'), elsewhere: L('Something else for now'),
  meanwhile: L('Meanwhile'), formTitle: L('Official Form'),

  // settings
  quickReveals: L('Quick reveals'), quickRevealsHint: L('Open everything at once, with no animation.'),
  typewriter: L('Typewriter text'), typewriterHint: L('Scene lines arrive letter by letter. A tap shows the rest.'),
} as const;

/** Phrases of orderText: `{cond}: {use}{target}.` */
export const ORDER_COPY = {
  always: L('Always'), selfPoiseBelow: L('When my Poise is under {n}%', 'n'), partnerPoiseBelow: L("When my partner's Poise is under {n}%", 'n'),
  partnerFrazzled: L('When my partner is Frazzled'), foeHasMark: L('When a Loose End is {label}', 'label'),
  foeCountAtLeast: L('When {n} or more Loose Ends are about', 'n'), focusAtLeast: L('When I have {n} Focus', 'n'),
  tetherAtLeast: L('When the Tether is at {n}', 'n'), knotsShowing: L('When Knots are showing'), partnerSignal: L('When my partner signals {label}', 'label'),
  basic: L('basic move'), guard: L('Guard'), rally: L('Rally'),
  'auto:cash': L('cash a mark'), 'auto:setup': L('leave a mark'), 'auto:protect': L('protect'), 'auto:untie': L('untie a Knot'), 'auto:big': L('the biggest move'),
  mostTangled: L(' on the most tangled'), leastTangled: L(' on the least tangled'), threatening: L(' on whoever is winding up'),
  markedForMe: L(' on one I can cash'), partner: L(' on my partner'), sameAsPartner: L(" on my partner's pick"), mostFocus: L(' on whoever has the most Focus'),
} as const;

/** Everything above as [template, keys], for the lint test. */
export function allLines(): Line[] {
  const labels = [MARK_INFO, SIGNAL_INFO, SPEED_INFO].flatMap((t) => Object.values(t).flatMap((x) => [x.label, x.blurb]));
  const plain = [
    ...labels, ...Object.values(BAND_INFO).flatMap((x) => [x.label, x.line]),
    ...[CALLING_LABEL, TRAIT_LABEL, SLOT_LABEL, RARITY_LABEL, STAT_LABEL, CHOICE_TAG].flatMap((t) => Object.values(t)),
  ];
  const seals = Object.values(SEAL_COPY).flatMap(({ noun, ...lines }) => [...Object.values(lines), L(noun)]);
  const notices = Object.values(NOTICE_COPY).flatMap((n) => [n.title, n.body, n.button]);
  return [
    ...plain.map((t) => L(t)), ...seals, ...INVITES, ...FRAY_LINES, ...REWARD_HEADINGS, ...LOADING_LINES, ...notices,
    ...Object.values(COPY), ...Object.values(ORDER_COPY),
  ];
}
