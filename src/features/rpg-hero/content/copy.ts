import type { StandingOrders } from '@/kits/rpg-engine';
import { fmt } from '@/kits/rpg-ui';

/** Every template of this module, with the keys it may use, so that one test can lint the whole table. */
export interface Line { t: string; keys: readonly string[] }
const L = (t: string, ...keys: string[]): Line => ({ t, keys });

/** Fill a line. Titles such as Splice names are longer than Tender names, hence the wider limit. */
export const say = (line: Line, v: Record<string, string | number> = {}): string => fmt(line.t, v, { maxLen: 40 });

type Stance = StandingOrders['stance'];

// ----- Standing Orders -------------------------------------------------------------------------------------------------

export const STANCE_NAME: Readonly<Record<Stance, Line>> = { bold: L('Bold'), steady: L('Steady'), careful: L('Careful') };
export const STANCE_BLURB: Readonly<Record<Stance, Line>> = {
  bold: L('Spends Focus as it arrives. Apologizes afterwards.'),
  steady: L('Sets up, cashes in, keeps an eye on you.'),
  careful: L('Poise first. The knots can wait a round.'),
};
/** One friendly sentence per code of the engine's `validateOrders`. */
export const ORDER_PROBLEM: Readonly<Record<string, Line>> = {
  'bad-stance': L('Fray does not know that way of standing. Pick one of the three.'),
  'too-many-rules': L('That is one order more than the list has room for.'),
  'bad-number': L('That number is off the end of the ruler. Pick one from the list.'),
  'unknown-mark': L('Nobody has seen that mark yet. Pick one of the six.'),
  'unknown-signal': L('Fray cannot read that signal. Pick one of the six.'),
  'unknown-condition': L('Fray is not sure when that is. Pick a When from the list.'),
  'after-always': L('The order above this one always happens, so Fray never reads this far. Swap the two.'),
  'rally-needs-partner': L('A Rally is for your partner. Hauling up your own boots is another matter.'),
  'unknown-move': L('Fray does not know that move. Pick another Do.'),
  'not-known': L('That one is still to be learned. It will turn up.'),
  'not-equipped': L('That one is not in the loadout right now. Pick one that is.'),
  'bad-target': L('That move does not reach that far. Pick another On.'),
};
export const ORDER_FALLBACK = L('This one does not quite hold together. Try another Do.');

export const TRY_HEADER: Readonly<Record<'all' | 'mixed' | 'none', readonly [Line, Line, Line, Line]>> = {
  all: [
    L('Three for three. Fray has asked for a certificate.'),
    L('All settled. Fray is walking around the room very casually.'),
    L('A clean sheet. Fray has underlined it twice.'),
    L('Settled, settled and settled. Fray would like you to know that makes three.'),
  ],
  mixed: [
    L('Two sorts of afternoon in one. A respectable list.'),
    L('Some settled, some biscuits. Fray calls that a balanced diet.'),
    L('Partly tidy. Fray has filed the rest under interesting.'),
    L('It worked, and then it did something else. Fray took notes on both.'),
  ],
  none: [
    L('Fray followed the list exactly. The list may have notes for itself.'),
    L('A quiet result. Fray has put the kettle on and is not worried.'),
    L('Not this time. Fray suggests moving one thing and pressing it again.'),
    L('The knots won the toss today. Fray shook paws all round.'),
  ],
};
export const ORDERS = {
  intro: L('When you are not here, Fray holds your end and does what this list says. First rule that fits wins.'),
  introTitle: L('How this works'),
  otherwise: L('Otherwise: Fray plays it {stance}.', 'stance'),
  add: L('Add an order'),
  slot: L('Order {n}', 'n'),
  shadow: L('Rules under this one only get a turn when this one cannot happen.'),
  unequipped: L('{skill} is not in the loadout, so Fray skips this one.', 'skill'),
  twice: L('Said twice.'),
  fourth: L('The Bunkroom has room for a fourth, at level 3.'),
  splices: L('Fray can finish a Splice you two have ready, but never starts one.'),
  use: L('Use {calling} suggestions', 'calling'),
  useTitle: L('Swap in the {calling} suggestions?', 'calling'),
  useBody: L('Your own list goes back in the drawer. You can undo it right after.'),
  saved: L('Orders saved'),
  watch: L('Watch Fray try it'),
  again: L('Try three more'),
  practice: L('Practice only. Nothing here counts.'),
  settledIn: L('settled in {n|# round|# rounds}', 'n'),
  regroup: L('Everybody went for a biscuit.'),
  long: L('Still going after 12 rounds. Fray has sat down.'),
  tally: L('used {n|once|# times}', 'n'),
  unused: L('did not come up'),
  instinct: L('{stance} instinct', 'stance'),
  splice: L('finishing a Splice'),
  loading: L('Fray is finding a pencil.'),
  uses: L('Order {n} uses {skill}.', 'n', 'skill'),
  readOnly: L("{partner's} list, as Fray reads it.", 'partner'),
} as const;

// ----- the wizard ------------------------------------------------------------------------------------------------------

export const STEP_TITLE = {
  look: L('Look'), name: L('Name'), origin: L('Origin'), temperaments: L('Temperaments'), calling: L('Calling'), traits: L('Traits'), sign: L('Sign'),
} as const;
export const WIZARD = {
  title: L('New Tender'),
  progress: L('{n} of 6: {step}', 'n', 'step'),
  signing: L('Last thing: a signature'),
  needName: L('A name first. Any name.'),
  needOrigin: L('Pick where this Tender comes from.'),
  needTemperaments: L('Pick two words that fit.'),
  needOneMore: L('One more word.'),
  needCalling: L('Pick a Calling to go on.'),
  startOver: L('Start over'),
  startOverAsk: L('Start over? This Tender goes back in the box.'),
  peek: L('Let {partner} peek', 'partner'),
  making: L('{partner} is making a Tender too.', 'partner'),
  makingBare: L('Yours'),
  joined: L('{hero} is ready.', 'hero'),
  fraySpot: L('Fray is keeping this spot'),
  otherSpot: L("{partner's} spot", 'partner'),
  deciding: L('still deciding'),
  lookHelp: L('Tap Shuffle until somebody waves back. Everything here can be changed.'),
  trimOffer: L('Your Tenders are nearly the same shade. Swap your trim, to tell the two apart at a glance?'),
  trimSwap: L('Swap my trim'),
  shuffle: L('Shuffle'),
  undo: L('Undo'),
  mine: L('Start from my colors'),
  more: L('Parts and colors'),
  trimKeep: L('Keep it'),
  thisIs: L('This is {name}.', 'name'),
  sameName: L('Two of a kind. Fray will have to concentrate.'),
  threeMore: L('Three more'),
  leans: L('Leans {trait}', 'trait'),
  leansAny: L('Leans wherever you like'),
  leansToward: L('Leans toward'),
  originNote: L('Origin gives you a Memento and a few things to say. Nothing you pick here closes a door.'),
  mostly: L('Mostly {a}, a little {b}', 'a', 'b'),
  mostlyOne: L('Mostly {a}, and something else', 'a'),
  mostlyNone: L('Two words. The first one is the loud one.'),
  swapOrder: L('Swap order'),
  protect: L('Looks after people with {skill}, which arrives at level {n}.', 'skill', 'n'),
  traits: L('Key Trait {key}, then {second}.', 'key', 'second'),
  links: L('{n|# link|# links}', 'n'),
  linkMine: L('You set {mark}, {partner} cashes it', 'mark', 'partner'),
  linkTheirs: L('{partner} sets {mark}, you cash it', 'mark', 'partner'),
  spliceMine: L('{splice} when you open', 'splice'),
  spliceTheirs: L('{splice} when {partner} opens', 'splice', 'partner'),
  yourSplices: L('Your Splices'),
  same: L('Two of the same'),
  sameBonus: L("You can cash each other's marks at half bonus. Your Splices share one name."),
  anyPair: L('Every pair works. {partner} can pick anything after you.', 'partner'),
  everyPair: L('Every pair works.'),
  callingNote: L('Your Calling and Origin stay with this Tender. Skills, Path and Traits can always change.'),
  traitHelp: L('Tap one Trait, then another, to trade numbers.'),
  suggested: L('Suggested'),
  onOrdinary: L('on an ordinary check'),
  keyBonus: L('+2% power a point'),
  secondBonus: L('+2% Poise a point'),
  form: L('Form 1-T: Register of Tenders'),
  formLine: L('The undersigned will hold one end of a line, and let somebody else hold the other.'),
  signName: L('Name'),
  sign: L('Sign the register'),
  signed: L('{hero} is sworn in.', 'hero'),
  sentence: L('{hero}, a {origin} turned {calling}. Mostly {a}, a little {b}.', 'hero', 'origin', 'calling', 'a', 'b'),
} as const;

export const WELCOME = {
  both: L('That is both ends.'),
  bothBody: L('{a} and {b}, on the same line. The harbor office has rung the small bell.', 'a', 'b'),
  one: L('One end tied.'),
  oneBody: L('The other end is {partner\'s} whenever it suits. Fray has it for now.', 'partner'),
  oneAlone: L('Fray has the other end for now.'),
  joins: L('You join at level {n}, same as the party.', 'n'),
  map: L('To the map'),
  look: L('Look over my Tender'),
} as const;

// ----- the sheet -------------------------------------------------------------------------------------------------------

export const SHEET = {
  title: L('Tenders'),
  shared: L('Level {n}, shared', 'n'),
  news: L('something new'),
  knackCard: L('A Pair Knack is ready for the two of you to pick.'),
  pathCard: L('Two Paths are open. Pick the one that sounds like you.'),
  traitCard: L('{n|A Trait point is looking for a home.|# Trait points are looking for a home.}', 'n'),
  skillCard: L('{n|A new skill has turned up.|# new skills have turned up.}', 'n'),
  statPoise: L('How much rattling you can take before you sit down.'),
  statPower: L('How far your moves go.'),
  statWard: L('How much bounces off you.'),
  rowBase: L('Level and Calling'),
  rowKnacks: L('Pair Knacks'),
  rowGear: L('Gear'),
  rowTotal: L('All together'),
  checkGear: L('+{n} from {item}', 'n', 'item'),
  checkPaw: L('+{n} from {item}, with a paw lent', 'n', 'item'),
  emptySlot: L('Nothing in this slot yet'),
  emptySlotBody: L('Untanglings, caches and the workbench all turn up things to wear.'),
  kitbag: L('In the Kitbag'),
  together: L('The two of you'),
  banked: L('Banked Assists'),
  bankedFor: L('Left for {partner}: {skill}', 'partner', 'skill'),
  bankedNone: L('Nothing banked. You can leave a skill for {partner} when you step out of an untangling.', 'partner'),
  bankedNoneTheirs: L('Nothing banked right now.'),
  bankedCount: L('{n} of {cap}', 'n', 'cap'),
  editName: L('Name'),
  editColors: L('Colors'),
  editTemper: L('Temperaments'),
  saved: L('Saved'),
  sets: L('Sets {marks}.', 'marks'),
  cashes: L('Cashes {marks}.', 'marks'),
  noMark: L('Nothing here sets a mark. Snarls like to be asked with one.'),
  theyCash: L('{partner} can cash your {marks}.', 'partner', 'marks'),
  youCash: L("You can cash {partner's} {marks}.", 'partner', 'marks'),
  pickSwap: L('Pick what to swap it with'),
  swapHelp: L('Tap one of the four, then a known skill, to trade places.'),
  swapped: L('{a} in, {b} out.', 'a', 'b'),
  moved: L('{a} and {b} traded places.', 'a', 'b'),
  nextOne: L('Changes land from the next untangling.'),
  twoPaths: L('Two Paths open at level 10'),
  pathWaits: L('A Path adds two more. The choice is under Growth.'),
  look: L('Have a look'),
} as const;

export const GROWTH = {
  early: L('Pick one at level 10'),
  pick: L('Pick one'),
  chosen: L('On the {path} Path', 'path'),
  confirm: L('Take up {path}?', 'path'),
  confirmBody: L('You can switch whenever you are not mid-run.'),
  takeUp: L('Take up {path}', 'path'),
  taken: L('{path} it is. The sign is wet, mind the paint.', 'path'),
  putIn: L('Put {skill} in the loadout?', 'skill'),
  toPlace: L('{n} to place', 'n'),
  allPlaced: L('All placed'),
  shape: L('Keep one Trait at 2 and two more at 1 or above.'),
  rethink: L('Rethink'),
  rethinkHint: L('Every point is back in the pool. Nothing changes until you save.'),
  keepOld: L('Put it back'),
  save: L('Save'),
  saved: L('Traits saved'),
  locked: L('Mid-run. Path and Traits open again at the next stop.'),
  next: L('Next point at level {n}.', 'n'),
  noMore: L('That was the last point on the ladder.'),
} as const;

export const KNACKS = {
  noPair: L('A Pair Knack takes a pair. This one keeps.'),
  noPairBody: L('It waits right here until there are two Tenders to choose it, however long that is.'),
  ahead: L('Party level {n}', 'n'),
  queued: L('After the first one.'),
  open: L('Pick one each. The envelopes open together.'),
  choose: L('Tap a Knack to pick it.'),
  goWithMine: L('Go with mine'),
  goWithMineHint: L('{partner} is happy for you to go ahead. Your pick goes in, and Sway goes to {partner}.', 'partner'),
  bothHave: L('Both of you have this'),
  swayMine: L('Sway is yours'),
  swayTheirs: L("Sway is {partner's}", 'partner'),
  swayInfo: L('On a split, Sway decides, then changes paws.'),
  iPicked: L('You picked this one for the pair. Sway goes to {partner} for the next split.', 'partner'),
  theyPicked: L('{hero} picked this one for the pair. Sway is yours for the next split.', 'hero'),
  waitingLine: L('Both sealed. It opens when you are back in range.'),
  settling: L('Both sealed. Untying the ribbon.'),
  tierName: L('Knack {n}', 'n'),
  split: L('A split, talked through. {hero} holds Sway for next time.', 'hero'),
} as const;

/** How a Knack was settled. `hero` is whoever holds Sway afterwards. */
export const KNACK_OUTCOME: Readonly<Record<'in-sync' | 'sway' | 'coin', readonly [Line, Line, Line, Line]>> = {
  'in-sync': [
    L('Same envelope, twice. That is In Sync.'),
    L('Two picks, one answer. In Sync, and slightly smug about it.'),
    L('In Sync. Fray checked both envelopes for a mirror.'),
    L('You both wrote the same thing. In Sync, with no conferring.'),
  ],
  sway: [
    L('A split. Sway decides it, then changes paws.'),
    L('Two good answers. Sway leans on one, then goes to {hero}.', 'hero'),
    L('Not the same, so Sway has its say. {hero} holds it next.', 'hero'),
    L('Sway tips the boat this time and moves over to {hero}.', 'hero'),
  ],
  coin: [
    L('A split. The current tossed a coin and {hero} holds Sway for next time.', 'hero'),
    L('Two picks, one shell in the air. {hero} gets Sway for the next one.', 'hero'),
    L('The shell came down on its good side. Sway goes to {hero}.', 'hero'),
    L('No tie-breaker yet, so a shell did it. {hero} has Sway from here.', 'hero'),
  ],
};

export const EMPTY = {
  title: L("{partner's} Tender goes here.", 'partner'),
  body: L('There is a place on the line whenever it suits.'),
  invite: L('Send an invitation'),
  invited: L('Invitation sent'),
  alone: L('Your other half can join from Home whenever you are ready.'),
  aloneTitle: L('The other Tender goes here.'),
} as const;

export const PLAY = {
  title: L('How I play'),
  dontWait: L("Don't wait for me"),
  dontWaitHint: L('Big moments go ahead with Fray if you are away.'),
  shared: L('Pace, tuning and open table'),
  sharedHint: L('Shared by the two of you, on the map'),
} as const;

// ----- feed ------------------------------------------------------------------------------------------------------------

export const FEED = {
  path: L('{hero} took up the {path} Path. The sign has been repainted.', 'hero', 'path'),
  knackSync: L('{knack}, picked by both without a word.', 'knack'),
  knackSplit: L('{knack}, after a short vote.', 'knack'),
} as const;

const isLine = (v: unknown): v is Line => typeof v === 'object' && v !== null && typeof (v as Line).t === 'string';
/** Every line above, for the lint test. */
export function allLines(): Line[] {
  const out: Line[] = [];
  const walk = (v: unknown): void => {
    if (isLine(v)) out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (typeof v === 'object' && v !== null) Object.values(v).forEach(walk);
  };
  walk([
    STANCE_NAME, STANCE_BLURB, ORDER_PROBLEM, ORDER_FALLBACK, TRY_HEADER, ORDERS, STEP_TITLE, WIZARD, WELCOME, SHEET, GROWTH, KNACKS,
    KNACK_OUTCOME, EMPTY, PLAY, FEED,
  ]);
  return out;
}
