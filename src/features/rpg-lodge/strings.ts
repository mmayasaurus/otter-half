// Every sentence of the screens. Each line names its keys, so one test can read the whole table.
import { cleanName, fmt } from '@/kits/rpg-ui';

export interface Line { t: string; keys: readonly string[] }
const L = (t: string, ...keys: string[]): Line => ({ t, keys });
const NAME_MAX = 40;
/** Values that are words of ours or of content, and may be as long as they are. Everything else is a name. */
const WORDS = new Set(['items', 'gives', 'time']);
export const say = (line: Line, v: Record<string, string | number> = {}): string =>
  fmt(line.t, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' && !WORDS.has(k) ? cleanName(x, NAME_MAX) : x])), { maxLen: 300 });

export const T = {
  title: L('The Ropewalk'),
  bothIn: L('You are both in.'),
  offline: L('No signal at the harbor. Everything is where you left it.'),
  toMap: L('To the map'),

  // before it opens
  noneTitle: L('The Ropewalk is a short walk from the start.'),
  noneBody: L('Every adventure begins at the map. The kettle here stays warm.'),
  closedTitle: L('Not before the harbor is tied.'),
  closedBody: L('I have only just swept.'),

  // the door
  doorTitle: L('On the door'),
  docketCard: L('Docket: {errand}', 'errand'),
  docketFrom: L('{hero} is back.', 'hero'),
  docketsMore: L('And {n} more', 'n'),
  crewTitle: L('At the door'),
  heroIn: L('{hero} is in.', 'hero'),
  sendMe: L('Send on an errand'),
  outOn: L('Out: {errand}', 'errand'),
  outUnknown: L('Out on an errand'),
  heroOut: L('{hero} is out.', 'hero'),
  backToday: L('Back around {time}.', 'time'),
  backTomorrow: L('Back tomorrow around {time}.', 'time'),
  backWithDocket: L('{hero} is back with a docket.', 'hero'),
  openDocket: L('Open the docket'),
  waveOff: L('Wave off'),
  waveOffHero: L('Wave {hero} off', 'hero'),
  youWaved: L('You waved.'),
  wavedYou: L('{partner} waved you off.', 'partner'),
  alreadyBack: L('Already back. Good timing either way.'),
  secondPeg: L('second peg'),
  hint: L('An errand needs no minding. Go and do as you like.'),
  frayPeg: L('Fray is not insured for errands.'),
  frayName: L('Fray has the second peg.'),
  makeTender: L('Make your Tender'),
  makeTenderBody: L('One peg is free, and it is yours.'),
  bunkCard: L('There is a spare bunk. {count} have asked.', 'count'),
  bunkCardOne: L('There is a spare bunk. One has asked, politely.'),
  bunkCardGo: L('Have a look'),

  // stations
  stationsTitle: L('Around the shed'),
  level: L('Level {n}', 'n'),
  levelOf: L('Level {n} of 5', 'n'),
  nextGives: L('Next: {gives}', 'gives'),
  topLine: L('As good as it gets.'),
  progressLabel: L('{station}, toward level {n}', 'station', 'n'),
  noPlans: L('The lumber order is not in yet.'),
  chartRows: L('See what is up to {n|# row|# rows} ahead', 'n'),
  now: L('Now'),
  next: L('Next, level {n}', 'n'),
  top: L('As good as it gets. Marigold will not say so.'),
  pile: L('The pile'),
  ofNeed: L('{have} of {need}', 'have', 'need'),
  covered: L('In'),
  putInTitle: L('Put in'),
  putInItem: L('{item} to put in', 'item'),
  youHave: L('You have {n}.', 'n'),
  allNeeded: L('All that is needed'),
  allIHave: L('All I have'),
  putIn: L('Put it in'),
  nothingToPut: L('Nothing in your satchel for this pile just now. Errands and expeditions bring some home.'),
  settle: L('Set it in place'),
  settleBody: L('Everything is in. It only wants setting in place.'),
  allIn: L('Everything is in. Somebody is fetching a mallet.'),
  alreadyIn: L('That part is already in.'),
  short: L('Not quite enough for that just now.'),
  dropped: L('The signal went halfway through. The Ropewalk checks what arrived, and nothing goes in twice.'),
  addedToast: L('In it goes.'),
  salt: L('Put in {n} ember salt? It stays in the wall.', 'n'),
  saltYes: L('Put it in'),
  saltNo: L('Keep it'),
  plaque: L('Plaque'),
  plaqueEmpty: L('No names on this one yet. There is a chisel on a string.'),
  added: L('{name} added {items}.', 'name', 'items'),
  someone: L('Somebody'),
  doneBy: L('Level {n}, by {name}', 'n', 'name'),
  doneByBoth: L('Level {n}, by {a} and {b}', 'n', 'a', 'b'),
  doneByRest: L('Level {n}, from what was left over', 'n'),
  andLast: L('{items} and {item}', 'items', 'item'),
  useWorkbench: L('To the bench'),
  useGalley: L('To the stove'),
  useChart: L('To the map'),
  useGlasshouse: L('To the plots'),
  useBunkroom: L('Standing Orders'),
  useHearth: L('Read the Yarn'),

  // errands
  errandsTitle: L('Errands'),
  hours: L('{n} hours', 'n'),
  finds: L('Up to {n} finds, {wave} with a wave', 'n', 'wave'),
  send: L('Send {hero}', 'hero'),
  sendPick: L('Pick an errand'),
  noErrands: L('The errand board is empty. Marigold suspects the gull.'),

  // dockets
  docketTitle: L('Docket {n}', 'n'),
  docketOf: L('Docket'),
  signed: L('Signed, {hero}', 'hero'),
  waved: L('Waved off by {name}', 'name'),
  broughtBack: L('Brought back'),
  mostlyWeather: L('Mostly weather.'),
  pinUp: L('Pin it up'),
  notBack: L('Not quite back.'),
  opening: L('Unfolding the docket'),
  docketNote: L('The errand is done. The writing got wet.'),
  docketWave: L('Was waved off from the door, and walked taller for it.'),
  retry: L('Try again'),
  unopened: L('This docket opens as soon as there is a signal. It keeps.'),

  // the spare bunk
  bunkTitle: L('The spare bunk'),
  bunkLead: L('One bunk, and somebody will be in it by supper. Who gets it?'),
  bunkLeadOne: L('One bunk and one hopeful face. This is easily settled.'),
  bunkPick: L('Pick {name}', 'name'),
  bunkSealHint: L('Pick one first.'),
  bunkMine: L('You picked {name}.', 'name'),
  bunkTheirs: L('{partner} picked {name}.', 'partner', 'name'),
  bunkNothing: L('Nobody picked so far.'),
  settleNow: L('Settle it now'),
  settleHint: L('Or leave it sealed. The bunk is in no hurry.'),
  makeUp: L('Make up the bunk'),
  movesIn: L('{lodger} moves in.', 'lodger'),
  split: L('Two good ideas, one bunk. Marigold flipped a spoon.'),
  agreed: L('Same name on both slips. Marigold put the spoon away.'),
  bunkGone: L('That bunk is made up already.'),
  arrival: L('{lodger} has taken the bunk by the window.', 'lodger'),

  // lodgers
  lodgersTitle: L('Who lives here'),
  lodgersEmpty: L('Only the two of you, a heron and some rope. There is a spare bunk after every tied harbor.'),
  from: L('From {island}', 'island'),
  andThen: L('And?'),
  lodgersLink: L('Who lives here'),

  // the beam
  beamTitle: L('The beam'),
  beamEmpty: L('Nothing carved here so far. Plenty of beam.'),
  beamLink: L('Read the beam'),
  notch: L('{station}, level {n}', 'station', 'n'),
  carvedBy: L('{name}', 'name'),
  carvedByBoth: L('{a} and {b}', 'a', 'b'),
  carvedByRest: L('From what was left over'),

  // the ceremony
  skip: L('Skip'),
  lovely: L('Lovely'),
  nowGives: L('Now: {gives}', 'gives'),
  leveledTold: L('{station} is now level {n}.', 'station', 'n'),
  docketTold: L('A docket is on the door.'),

  // what leaves the lodge: a notice and a feed line
  notice: L('{hero} is back from {errand}. The docket is on the door.', 'hero', 'errand'),
  noticePlain: L('{hero} is back. The docket is on the door.', 'hero'),
  feedLodger: L('{lodger} has moved into the Ropewalk.', 'lodger'),
} satisfies Record<string, Line>;

const COUNT = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
export const countWord = (n: number): string => COUNT[n] ?? String(n);

/** Regional errands bring their own; an errand without a line simply shows none. */
export const ERRAND_DESC: Readonly<Record<string, string>> = {
  'errand-check-the-lines': 'Along the quay and back, with a firm tug on everything.',
  'errand-borrow-sugar': 'One clean cup, one closed door, one long chat about nothing.',
  'errand-unload-the-ferry': 'Forty crates and a captain with a story to tell.',
  'errand-low-water-walk': 'The tide goes out and leaves the good things lying about.',
  'errand-long-way-round': 'Both headlands, the small shop and the view.',
  'errand-night-watch': 'A lantern, a flask and the whole harbor asleep.',
};

/** Cost rows the lodge knows by heart; anything else is named by content, or by its own id. */
export const ITEM_WORD: Readonly<Record<string, string>> = {
  'shells': 'Shells', 'spare-line': 'spare line', 'tumbled-glass': 'tumbled glass', 'weathered-plank': 'weathered plank', 'ember-salt': 'ember salt',
};
export const itemWord = (id: string): string => ITEM_WORD[id] ?? id.replaceAll('-', ' ');
export const itemLabel = (id: string): string => itemWord(id).replace(/^./, (c) => c.toUpperCase());

/** "6 spare line, 2 tumbled glass and 20 Shells" */
export function itemList(items: Readonly<Record<string, number>>): string {
  const parts = Object.entries(items).sort(([a], [b]) => Number(a === 'shells') - Number(b === 'shells')).map(([id, n]) => `${n} ${itemWord(id)}`);
  const last = parts.pop() ?? '';
  return parts.length ? `${parts.join(', ')} and ${last}` : last;
}
