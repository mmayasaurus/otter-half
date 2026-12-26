// Every word this module writes itself. Each template declares its keys, so one test can lint the whole table.
import { fmt } from '@/kits/rpg-ui';

export interface Line { t: string; keys: readonly string[] }
const L = (t: string, ...keys: string[]): Line => ({ t, keys });

type Vars = Record<string, string | number>;
/** Loose Ends and Splices have longer names than people do. */
export const say = (line: Line, v: Vars = {}): string => fmt(line.t, v, { maxLen: 60 });

/** 6.2: the narrator, when the encounter brought no line of its own. */
export const OPENINGS: readonly Line[] = [
  L('Something has been left lying about. Several somethings.'),
  L('The knots were here first. The knots do not know what to do about it either.'),
  L('A small committee of knots has formed.'),
  L('Nobody is in charge over there. That much is clear.'),
  L('At least one of these is pretending to be furniture.'),
  L('It would like it known that it was fine before anybody pulled on it.'),
  L('There is a rustling, then a pause, then a more careful rustling.'),
  L('The path is blocked by something soft and extremely opinionated.'),
  L('Form 12-B calls this an obstruction. It calls itself a gathering.'),
  L('It has been here since the last high tide and has put out a doormat.'),
  L('Two loose bits of string look at you. One waves, then thinks better of it.'),
  L('Fray knows this sort. Fray went to school with this sort.'),
  L('It is not angry. It is only wound up, and nobody has asked it why.'),
  L('The wind has been unkind to somebody\'s washing. The washing has organized.'),
  L('A biscuit tin rattles from the inside. The lid is on. The lid has always been on.'),
  L('Everything here was tied to something once, and it shows.'),
];

/** 6.3: under a plan that waits for the other half. */
export const SEALED: readonly Line[] = [
  L('Sealed. {partner} can answer from the sofa, the bus or the moon.', 'partner'),
  L('Your half is in the shell. It keeps.'),
  L('Nicely folded, corners and all.'),
  L('Fray has offered to sit on it.'),
  L('Done. The other half goes on top, whenever that is.'),
  L('The shell is shut and the tide has been told to leave it alone.'),
  L('One plan, pressed flat like a good leaf.'),
  L('The Loose Ends have started a card game. It will keep.'),
  L('Filed under Pairs, in the drawer that never sticks.'),
  L('A gull has looked at the shell, and been looked at back.'),
  L('That is your end tied. {partner} has the other one.', 'partner'),
  L('Everything holds just as it is. Even the kettle.'),
];

/** 6.4: two captions for each of the seven notable matches. */
export const NOTABLE = {
  splice: [L('{splice}. Nobody else on this coast can do that.', 'splice'), L('One opened, one finished: {splice}.', 'splice')],
  cash: [L('{a} set it up. {b} did the honors.', 'a', 'b'), L('{a} left it there on purpose. {b} noticed.', 'a', 'b')],
  knots: [L('One each. That is how knots like it.'), L('Two ends, two pairs of paws, no knot.')],
  same: [L('You both went for the {foe}.', 'foe'), L('The {foe} has never been so popular.', 'foe')],
  guard: [L('Two shields up. Very cozy.'), L('You both hid at the same time. It was a good time to hide.')],
  slow: [L('Nobody was in a hurry.'), L('Two slow ones. The kettle could have boiled.')],
  signal: [L('Asked for cover. Got cover.'), L('Said untying, did untying. Somebody frame this.')],
} as const satisfies Record<string, readonly [Line, Line]>;

/** 6.5: losing, told by somebody who is fond of everybody. */
export const REGROUPS: readonly Line[] = [
  L('Everybody sits down at once. The Kettle takes it from there.'),
  L('The knot won that one. It seems surprised.'),
  L('Two biscuits left. That is one each, which is the right number.'),
  L('Fray has drawn a diagram of what went wrong. It is mostly a drawing of Fray.'),
  L('The Loose Ends have gone quiet, out of politeness.'),
  L('Nobody is hurt. Somebody has sand in a sock.'),
  L('That could have gone better. It could also have gone into the sea.'),
  L('The Kettle has seen worse. The Kettle was there for the Pudding Incident.'),
  L('A tactical sit, then. Very low to the ground. Hard to improve on.'),
  L('The rope is still in one piece. So are the two of you. Good start.'),
  L('It turns out knots practice too.'),
  L('Somebody says "well". Somebody else says "well". That covers it.'),
  L('The tangle sends its regards and a small amount of fluff.'),
  L('Boots off, mugs out. The rest can wait until the steam clears.'),
  L('You have now met the floor. The floor speaks highly of you both.'),
  L('Marigold has a stamp for this. The stamp says NOT YET.'),
];

export type HintId = 'knots' | 'windup' | 'cash' | 'tether' | 'rally' | 'repeat' | 'focus' | 'general';
export const HINTS: Record<HintId, Line> = {
  knots: L("Marigold's note: Each loop wants a mark. Look whose side it is on, then take one each."),
  windup: L("Marigold's note: When it coils, Guard. Then have your turn."),
  cash: L("Marigold's note: One of you leaves a mark, the other uses it. That is the whole trick."),
  tether: L("Marigold's note: Three pips on the line is a Splice. Pips are for spending."),
  rally: L("Marigold's note: A sit-down partner is one Rally away. It costs a single Focus."),
  repeat: L("Marigold's note: Read the little cards. Each of these has one habit, and it is on the card."),
  focus: L("Marigold's note: Guard gives you Focus back. A quiet round buys a loud one."),
  general: L("Marigold's note: Settle one at a time. Two half-done jobs is no jobs."),
};

/** 6.6: the six built-in lesson cards, for packs that bring none. */
export const LESSONS = {
  basic: { title: L('Focus'), body: L('Skills cost Focus. You get one a round. {basic} and Guard are free.', 'basic') },
  'sealed-plans': { title: L('Two shells'), body: L('Seal a plan. {partner} seals one too. Then both open together.', 'partner') },
  marks: { title: L('Marks'), body: L('Marks are left for each other. Yours are the ones {partner} can cash in.', 'partner') },
  splice: { title: L('Splices'), body: L('Three pips. One of you opens, one finishes, same round.') },
  knots: { title: L('Knots'), body: L('Undo every loop before it lands and it loses a turn.') },
  'fray-holds': { title: L('Fray holds an end'), body: L('Fray follows the Standing Orders {partner} wrote. You both still get everything.', 'partner') },
} as const;

/** 6.7: one line per round when playback is skipped. */
export const DIGESTS = {
  splice: [L('Round {n}: a Splice, and then quiet.', 'n'), L('Round {n}: one big two-person thing.', 'n')],
  cashSettle: [L('Round {n}: {k|# cash-in|# cash-ins}, {m} settled.', 'n', 'k', 'm')],
  cash: [L('Round {n}: {k|# cash-in|# cash-ins}. Tidy.', 'n', 'k')],
  settle: [L('Round {n}: {m} settled, no fuss.', 'n', 'm')],
  knots: [L('Round {n}: {k|# Knot|# Knots} undone.', 'n', 'k')],
  frazzle: [L('Round {n}: somebody sat down for a biscuit.', 'n')],
  guard: [L('Round {n}: mostly Guarding. Sensible.', 'n')],
  plain: [L('Round {n}: steady tugging all round.', 'n'), L('Round {n}: a bit of this, a bit of that.', 'n')],
} as const satisfies Record<string, readonly Line[]>;

export const HIT_NOTE = {
  guarded: L('Guarded'), misted: L('Through the mist'), slipped: L('Slipped past'), decoyed: L('Went for the decoy'),
  'no-grip': L('No grip'), staggered: L('Off balance'),
} as const;

export const WARNINGS = {
  'looped-extra': L('About to tie you in a loop. Pick something worth doing twice.'),
  'will-be-put-off': L('This may be put off a round.'),
  'no-grip': L('It has already seen this one. Half effect.'),
  'not-cornered': L('Reach for it together and it stays put.'),
  'seen-it': L('Seen it before. Something new works better.'),
} as const;

export const DISABLED = {
  focus: L('Needs {n} Focus', 'n'), tether: L('Needs {n} Tether', 'n'), 'no-target': L('Nothing to reach'), frazzled: L('Sitting this one out'),
  'partner-down': L('Needs you both standing'), looped: L('Tied in a loop'),
} as const;

export const T = {
  // frame
  titleUntangle: L('An untangling'), titleKnotty: L('A knotty one'), round: L('Round {n}', 'n'), roundsOf: L('Rounds {n} to {m}', 'n', 'm'),
  live: L('Live'), relay: L('Relay'), echo: L('With Fray'),
  liveHint: L('Both of you are here. One round at a time.'), relayHint: L('Plan up to three rounds ahead. The other half opens all of it.'),
  echoHint: L('Fray holds the other end, so every round opens at once.'),
  more: L('More'), menuLog: L('What happened'), menuWho: L('Who is here'), menuHow: L('How it works'), menuSettings: L('Battle sounds and motion'),
  menuLeave: L('Come back later'),
  gone: L('This one is already settled up.'), goneBody: L('The clearing is empty and somebody has swept it.'), toHub: L('Back to the map'),
  none: L('No untangling open'), noneBody: L('Nothing is in a knot right now. The map knows where the next one is.'),
  failed: L('This knot is not in the book on this phone.'), clearing: L('The clearing'),
  offline: L('Both plans are safe. The round opens when this phone is back in range.'),
  hello: L('{partner} is here. Fray hands back the line.', 'partner'),
  heldFor: L('Fray held your end for rounds {n} to {m}. Here is the latest.', 'n', 'm'),
  heldForOne: L('Fray held your end for round {n}. Here is the latest.', 'n'),
  whileAway: L('Rounds {n} to {m} are played. Here is the latest.', 'n', 'm'),
  whileAwayOne: L('Round {n} is played. Here is the latest.', 'n'), aheadAgain: L('Plan ahead instead'), bothOpen: L('Both shells were already open.'),

  // intro
  meet: L('First time meeting'), allKnown: L('Old acquaintances, all of it.'), showCards: L('Show the cards'), hideCards: L('Hide the cards'),
  becomes: L('Settles into: {thing}.', 'thing'), tier: L('Tier {n}', 'n'), times: L('x{n}', 'n'), here: L('The day itself'),
  phases: L('{n|One temper|# tempers}. Winds up every {m} rounds.', 'n', 'm'), firstKnots: L('First Knots: {list}.', 'list'),
  ready: L('Ready the line'), withFray: L('Play on with Fray'), ahead: L('Plan ahead for {partner}', 'partner'),
  elsewhereNote: L('Both ways pay you both the same.'),

  // intents
  windingUp: L('Winding up'), likely: L('likely'), noAct: L('Off balance'), targetsBoth: L('both of you'), landsNow: L('lands this round'),
  landsIn: L('lands in {n|# round|# rounds}', 'n'), wandered: L('wandered off'), settledWord: L('settled'),
  foeLabel: L('{foe}, Tangle {n} of {m}.', 'foe', 'n', 'm'), foePlans: L('Plans to use {move} on {target}.', 'move', 'target'),
  foePlansFor: L('Plans to use {move} on {target} for {n} to {m}.', 'move', 'target', 'n', 'm'), foeMark: L('{mark} for {n|# round|# rounds}.', 'mark', 'n'),
  foeSettled: L('{foe}, settled.', 'foe'), foeAway: L('{foe}, wandered off.', 'foe'), looking: L('{partner} is looking here', 'partner'),
  about: L('About {foe}', 'foe'), reachFor: L('Reach for this one'), nextRounds: L('What it plans'), habits: L('Its habits'), marksOn: L('Marks'),
  noMarks: L('No marks on it yet.'), forAmount: L('{n} to {m}', 'n', 'm'), noFocus: L('Takes a breath'), focusOf: L('Focus {n}', 'n'),
  reversedSoon: L('Round {n} runs Slow first', 'n'), reversedNow: L('Slow goes first this round'),

  // plan
  choosing: L('{partner} is choosing', 'partner'), hasSealed: L('{partner} has sealed', 'partner'), notHere: L('{partner} is elsewhere. Plan as far as you like.', 'partner'),
  reaching: L('{partner} is reaching for a Splice', 'partner'), draftIs: L("{partner's} draft: {list}", 'partner', 'list'),
  offerOpen: L('{partner} is holding out half a Splice: opens, round {n}.', 'partner', 'n'),
  offerFinish: L('{partner} is holding out half a Splice: finishes, round {n}.', 'partner', 'n'),
  takeEnd: L('Take the other end'), endTaken: L('You have the other end.'),
  addRound: L('Add round {n}', 'n'), add: L('Add'), clearRound: L('Clear round {n}', 'n'), fromLast: L('from your last plan'), maybeOver: L('It may be settled by then.'),
  ifUp: L('if {partner} gets you up', 'partner'), pickFirst: L('Pick a move first'), seal: L('Seal my plan'), sealGo: L('Seal and go'),
  signal: L('Signal'), signalTitle: L('Send a Signal'), signalWhy: L('{partner} sees it as soon as your plan is sealed. Never the plan itself.', 'partner'),
  signalMore: L('Today carries {n} Signals.', 'n'), done: L('Done'), moves: L('Your moves'), rounds: L('Rounds'),
  free: L('free'), guardNote: L('halves hits, +1 Focus'), rallyNote: L('1 Focus, stands {hero} up', 'hero'), rallyIdle: L('Nobody is sitting down'),
  biscuit: L('Have a biscuit'), biscuitBody: L('{hero} is sitting this round out. A Rally brings a paw and a third of the Poise back.', 'hero'),
  aimAt: L('Aimed at {foe}', 'foe'), chooseTarget: L('Who is it for?'), details: L('About this move'), couldCash: L('{partner} can cash {mark} with {skill}.', 'partner', 'mark', 'skill'),
  useThis: L('Use this move'),

  // preview
  loosens: L('Loosens {foe} by {n} to {m}.', 'foe', 'n', 'm'), loosensOne: L('Loosens {foe} by {n}.', 'foe', 'n'), loosensAll: L('Loosens everything by {n} to {m}.', 'n', 'm'),
  settlesIt: L('Settles it.'), mightSettle: L('Might settle it.'), leaves: L('Leaves {mark}.', 'mark'), leavesAll: L('Leaves {mark} on everything.', 'mark'),
  cashes: L('Cashes {mark}.', 'mark'), cashesPip: L('Cashes {mark}, +1 Tether.', 'mark'), halfBonus: L('Half bonus: same Calling.'),
  steadies: L('Steadies {hero} by {n}.', 'hero', 'n'), covers: L('{hero} gets cover worth {n}.', 'hero', 'n'), unties: L('Undoes {n|a Knot|# Knots}.', 'n'),
  guards: L('Halves what lands on you, +1 Focus.'), rallies: L('{hero} gets up again.', 'hero'), helps: L('A quiet sort of help.'),
  perhaps: L('About: {line}', 'line'), mayFrazzle: L('That could Frazzle you. Guard halves it.'), focusLeft: L('Focus after: {n}', 'n'),

  // order
  order: L('Who goes when'), slotSplice: L('Splice'), sealedToken: L('{partner}, sealed', 'partner'), unknownToken: L('{partner} can go anywhere', 'partner'),
  timely: L('Early enough for {partner} to cash in this round.', 'partner'), nextRound: L('{partner} can use this next round.', 'partner'),
  cashNow: L("Cashes {partner's} {mark}: half as much again, +1 Tether.", 'partner', 'mark'), cashOwn: L('Cashes {mark}: half as much again.', 'mark'),
  cashIf: L('If {partner} leaves {mark} first, this cashes it.', 'partner', 'mark'),

  // splice
  spliceReady: L('A Splice is ready'), youOpen: L('you open, {partner} finishes', 'partner'), youFinish: L('{partner} opens, you finish', 'partner'),
  spliceCost: L('Both moves and {n} Tether', 'n'), fraySplice: L('Fray can finish a Splice, not start one.'), orElse: L('If it does not come off'),
  newSplice: L('New Splice'), journal: L('Written in the Splice journal'), spliceXp: L('+{n} XP for you both', 'n'),
  twoOpeners: L('Two openers. Very polite. Nobody finished.'), twoFinishers: L('Two finishers. Everybody was ready for the end.'),
  loneHalf: L('Half a Splice, and nobody on the other half. No Tether spent.'),

  // knots
  knot: L('{mark} Knot', 'mark'), anyKnot: L('Any mark'), yours: L('yours'), theirs: L("{partner's}", 'partner'), either: L('either'), undone: L('undone'),
  knotsTitle: L('Knots'), knotCan: L('{hero}: {list}', 'hero', 'list'), knotNobody: L('Neither of you has a move for this one equipped. Guard is the other answer.'),
  knotNeeds: L('Leave {mark} on it and the loop opens.', 'mark'), knotAny: L('Any mark at all opens this loop.'),
  knotsBoth: L('Between you, this comes undone.'), knotsPartner: L('{partner} has the {mark} one.', 'partner', 'mark'), knotsGuard: L('Guard is the answer to this one.'),
  knotsOff: L('Off balance! It loses its next move.'), knotsKeep: L('Every loop you undo stays undone.'),

  // sealed
  yourPlan: L('Your plan'), addTwo: L('Add two more rounds'), addTwoTogether: L('{partner} stepped out. Your plan stands.', 'partner'),
  leaveAssist: L('Leave a Banked Assist'), change: L('Change my plan'), opening: L('Opening both shells'), waitTogether: L('Your plan is in the shell already.'),

  // assist
  assistTitle: L('Leave {partner} a move?', 'partner'), assistBody: L('{partner} can call on it whenever Fray has your end.', 'partner'), assistNo: L('Not this time'),
  assistLeft: L('{skill} is left for {partner}.', 'skill', 'partner'), assistFrom: L('From {partner}: {skill}', 'partner', 'skill'),
  assistRow: L("Fray's place: {skill} for {target}", 'skill', 'target'), assistTake: L('Use it this round'), assistDrop: L('Save it'),

  // reveal and playback
  bothPlans: L('Both plans'), planRow: L('Round {n}', 'n'), insteadOf: L('{was}, then {now} instead', 'was', 'now'), byOrder: L("By {hero's} Standing Order {n}", 'hero', 'n'),
  byStance: L("By {hero's} stance", 'hero'), frayPlayed: L("Fray took {hero's} end", 'hero'), watch: L('Watch it happen'),
  speed: L('Speed'), skip: L('Skip'), onward: L('Onward'), nextUp: L('Next round'), cashIn: L('Cash-in!'), cashInBy: L('Cash-in! Set up by {hero}', 'hero'),
  logEmpty: L('Nothing has happened yet. Give it a tug.'), logTitle: L('What happened'), asOrders: L("As {hero's} orders say: {rule}", 'hero', 'rule'),
  spliceDone: L('{splice}!', 'splice'), assistDone: L('{hero} left a paw for this', 'hero'),

  yourOrder: L('Your order'), noStatus: L('Nothing going on. Fit as a fiddle.'), statusFor: L('{status}: {n|one more round|# more rounds}', 'status', 'n'), poiseOf: L('Poise {n} of {m}', 'n', 'm'),
  coverOf: L('Cover {n}', 'n'), equipped: L('Moves'), lines: L('The rounds'), heroLabel: L('{hero}, Poise {n} of {m}, Focus {k}.', 'hero', 'n', 'm', 'k'),
  heroDown: L('{hero}, sitting down with a biscuit.', 'hero'), more2: L('The whole story'), helpTitle: L('How it works'), skyTitle: L('The day itself'),
  reversedWhy: L('Every so often the order turns round: Slow moves first, Swift moves last.'), late: L('It was over before this turn came.'),
  fogLog: L('Quiet so far.'), moreRounds: L('Up to three rounds'), stay: L('Stay'), sayFray: L('Fray'), inviteTo: L('This knot'),
  // lessons
  gotIt: L('Got it'), noLessons: L('No cards collected yet. One turns up when it is useful.'),

  // outcome
  settledTitle: L('All settled'), settledOne: L('The {foe} settles down.', 'foe'), awayOne: L('The other one wandered off. It looked cheerful about it.'),
  allAway: L('It wandered off in the end. It looked cheerful about it.'),
  tieUp: L('To the tie-up'), tucking: L('Tucking the finds away.'), tuckingOffline: L('Tucking the finds away. This finishes by itself when you are back in range.'),
  finishAgain: L('The finds are safe. The receipt slipped.'), tryAgain: L('Try again'), foundTitle: L('What the two of you found'),
  regroupTitle: L('Regrouping at the Kettle'), nearly: L('That was nearly all of it.'), onceMore: L('Once more'), join: L('Join {partner}', 'partner'),
  gentler: L('Try gentler untanglings'), hint: L("A note from Marigold"),
  feedSnarl: L('{snarl} is settled. It took both ends.', 'snarl'), feedSplice: L('A new Splice for the journal: {name}.', 'name'),
} as const;

/** Everything above in one list, for the lint. */
export const ALL_LINES: readonly Line[] = [
  ...OPENINGS, ...SEALED, ...REGROUPS, ...Object.values(HINTS), ...Object.values(NOTABLE).flat(), ...Object.values(DIGESTS).flat(),
  ...Object.values(LESSONS).flatMap((l) => [l.title, l.body]), ...Object.values(HIT_NOTE), ...Object.values(WARNINGS), ...Object.values(DISABLED),
  ...Object.values(T),
];

/** A line of a set, the same on both phones for the same fight. */
export const pickLine = <X,>(set: readonly X[], n: number): X => set[Math.abs(Math.trunc(n)) % set.length]!;
