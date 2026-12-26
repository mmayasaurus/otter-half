// Every sentence of the screens. Each line names its keys, so one test can read the whole table.
import { cleanName, fmt } from '@/kits/rpg-ui';

export interface Line { t: string; keys: readonly string[] }
const L = (t: string, ...keys: string[]): Line => ({ t, keys });
const NAME_MAX = 40;
/** Values that are words of ours or of content. Everything else is a name. */
const WORDS = new Set(['title', 'region', 'material', 'finds', 'job', 'step', 'day']);
export const say = (line: Line, v: Record<string, string | number> = {}): string => sayText(line.t, v);
export const sayText = (t: string, v: Record<string, string | number> = {}): string =>
  fmt(t, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' && !WORDS.has(k) ? cleanName(x, NAME_MAX) : x])), { maxLen: 300 });

export const T = {
  title: L('The Slate'),
  toMap: L('Back to the map'),
  toSlate: L('Back to the Slate'),
  tender: L('your Tender'),

  // before it opens
  closed: L('The Slate goes up once the harbor is untied. I have ordered chalk.'),

  // banners
  offline: L('The chalk is fine. Filing needs a connection.'),
  halfXp: L('Finds as usual, half XP on solo side trips until morning.'),
  here: L('{partner} is here too', 'partner'),

  // the strip
  yourDoodle: L('Your doodle'),
  drawDoodle: L('Draw a doodle in the margin'),
  partnerDoodle: L("{partner's} doodle", 'partner'),
  changeDoodle: L('Your doodle: {doodle}. Draw another.', 'doodle'),

  // flags
  flagsTitle: L('Flags up'),
  flagLine: L('{region} has a flag up.', 'region'),
  aboutAMinute: L('About a minute.'),
  visit: L('Visit'),
  visitName: L('Visit {region}: {title}', 'region', 'title'),
  goBackIn: L('Go back in'),
  goBackInName: L('Go back in: {title}', 'title'),
  visited: L('Visited. Something for each of you.'),
  unpacking: L('The storyteller is still unpacking.'),

  // jobs
  jobsTitle: L('Odd Jobs'),
  onSlate: L('{n} on the slate', 'n'),
  hint: L('These keep. Whenever you like, or by accident.'),
  fileIt: L('File it'),
  fileName: L('File: {job}', 'job'),
  ready: L('Ready to file'),
  ofN: L('{have} of {n}', 'have', 'n'),
  stampAll: L('Stamp all {n}', 'n'),
  more: L('More for {job}', 'job'),
  swap: L('Swap for another'),
  swapUsed: L('One swap a day'),
  swapNone: L('No other chalk in the box today.'),
  swapReady: L('This one is ready to file'),
  withdrawn: L('Form withdrawn'),
  withdrawnText: L('Paid anyway. Marigold was not consulted.'),
  unread: L('A form from far out'),
  unreadText: L('It is out of range right now. It keeps.'),
  allFiled: L('All filed. Fresh chalk in the morning.'),
  nothing: L('Nothing on the slate. Marigold is choosing a font.'),
  chalking: L('Chalking the jobs in'),
  filedInk: L('FILED'),
  xp: L('+{xp} XP', 'xp'),
  filedLive: L('Filed. {xp} XP and {finds}.', 'xp', 'finds'),
  filedLiveXp: L('Filed. {xp} XP.', 'xp'),
  filedAll: L('{n} forms filed', 'n'),
  lovely: L('Lovely'),
  skip: L('Skip'),

  // links on a row
  linkTrail: L('The trail'),
  linkGear: L('The Kitbag'),
  linkLodge: L('The Ropewalk'),
  linkMap: L('The map'),
  linkFishing: L('Line Fishing'),
  linkGalley: L('The Galley'),

  // the pair form
  pairTitle: L('One form, two paws'),
  pairOpen: L('open'),
  pairMine: L('Your half is in.'),
  pairMineMore: L('The other half is open, any time.'),
  pairTheirs: L("{partner's} half is in. The other half is open, any time.", 'partner'),
  pairReady: L('Both halves are in.'),
  pairStamp: L('Stamp it for both'),
  pairFiled: L('Another form tomorrow.'),
  pairAlt: L('Signed by {a} and {b}', 'a', 'b'),
  signedBy: L('{name}: in', 'name'),
  notSigned: L('{name}: open', 'name'),

  // errands
  goingTitle: L('On the go'),
  askingTitle: L('Asking'),
  moreAsking: L('{n} more', 'n'),
  stepOf: L('{i} of {n}', 'i', 'n'),
  allSteps: L('All done. Hand it in.'),
  rewritten: L('This one is being rewritten.'),
  outOfRange: L('Some islanders are out of range right now.'),
  tryAgain: L('Try again'),
  partnerSide: L("On {partner's} side", 'partner'),
  folder: L('The folder'),
  alwaysOpen: L('Always open'),

  // one errand
  steps: L('Steps'),
  doneBy: L('Done by {name}', 'name'),
  doneTogether: L('Done together'),
  sayYes: L('Say yes'),
  noHurry: L('No hurry on this one.'),
  go: L('Go'),
  goScene: L('A short scene'),
  goLooking: L('Go looking'),
  goLookingUnder: L('A small untangling'),
  yourHalf: L('Do your half'),
  yourHalfUnder: L('Two halves, any order.'),
  frayHalf: L('Do the other half with Fray'),
  frayHalfUnder: L('Fray has cleared the afternoon.'),
  halfIn: L('Your half is in. The other half keeps.'),
  withFray: L('Take it with Fray'),
  theirName: L("This one has {partner's} name on it.", 'partner'),
  yourName: L('This one has your name on it.'),
  handOver: L('Hand over {n} {material}', 'n', 'material'),
  haveOf: L('You have {have} of {n}. More turns up along the trail.', 'have', 'n'),
  notEnough: L('Not quite enough in the Kitbag yet.'),
  onTrail: L('That sort turns up along the trail.'),
  handIn: L('Hand it in'),
  somethingEach: L('Something for each of you'),
  settledTitle: L('Settled'),
  giverless: L('A note on the slate'),

  // margin
  marginTitle: L('A doodle in the margin'),
  marginLine: L('It stays until you draw another.'),
  wipe: L('Wipe it'),

  // folder
  folderTotal: L('{n|One form|# forms} filed between the two of you.', 'n'),
  folderTotalAlone: L('{n|One form|# forms} filed.', 'n'),
  folderEmpty: L('An empty folder, neatly labelled.'),
  folderEmptyHint: L('Favors and visits are kept in here once settled.'),
  folderErrands: L('Settled'),
  folderVisits: L('Visits'),
  oneAnd: L('{a} and {b}', 'a', 'b'),
  openYarn: L('Read {title} in the Yarn', 'title'),
} satisfies Record<string, Line>;

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
