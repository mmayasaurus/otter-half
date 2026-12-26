// Every other word on the screens of the Yarn.
import { fmt } from '@/kits/rpg-ui';

export const S = {
  'book': 'The Yarn',
  'tab.sofar': 'So Far', 'tab.chapters': 'Chapters', 'tab.splices': 'Splices', 'tab.settled': 'Settled', 'tabs': 'Pages of the Yarn',

  'sofar.title': 'The story so far',
  'sofar.quiet': 'The last page you turned',
  'sofar.turn': 'Turn the page',
  'sofar.again': 'Read this one again',
  'sofar.pill': 'Dabble has added something',
  'sofar.cards': 'Worth a second look',
  'sofar.shelves': 'On the shelves',
  'sofar.dabble': 'Dabble, the apprentice',
  'sofar.blot': 'An ink blot. Dabble is very sorry.',
  'empty.title': 'The first page is blank',
  'empty.body': 'Dabble has sharpened a pencil. Then the other end of the pencil.',
  'empty.button': 'To the map',

  'shelf.chapter': 'Chapter {n}, {title}', 'shelf.chapter.plain': 'Chapter {n}',
  'shelf.splices': '{n|No Splices written down so far|1 Splice written down|# Splices written down}',
  'shelf.settled': '{n|A cabinet, freshly dusted|1 Loose End settled|# Loose Ends settled}',

  'card.choice': 'A choice', 'card.roll': 'Best roll', 'card.setback': 'Funniest setback', 'card.fray': 'Fray, on your orders',
  'card.choice.sync': 'In Sync: {pick}.', 'card.choice.split': '{pick}. The other idea was: {other}.', 'card.choice.plain': '{pick}.',
  'card.roll.dice': 'A flourish on {trait}, {total} on the dice.', 'card.roll.flourish': 'A flourish. Dabble drew a box around it.',
  'card.roll.tug': 'One tug undid {best} at once.',
  'card.fray.rule': 'Standing Order {rule}, {skill}. It worked. Fray would like it framed.',

  'chapters.number': 'Chapter {n}',
  'chapters.tied': 'Tied {day}', 'chapters.tied.star': 'Tied {day} · under {star}', 'chapters.tied.plain': 'Tied',
  'chapters.now': 'Being written',
  'chapters.more': 'The line goes on from here.',

  'chapter.star': 'Under {star}',
  'chapter.told': 'As Dabble tells it',
  'filter': 'Show', 'filter.all': 'Everything', 'filter.scenes': 'Scenes', 'filter.choices': 'Choices',
  'section.before': 'Before setting out', 'section.since': 'Since then', 'section.outing': '{nth} outing', 'section.outing.n': 'Outing {n}',
  'section.scenes': '{n|no scenes|1 scene|# scenes}',
  'chapter.more': 'More of this chapter',
  'chapter.blank': 'Dabble has the date and nothing else yet.',
  'chapter.nochoices': 'No choices in this stretch. Plenty of rope, though.',
  'chapter.noscenes': 'No scenes in this stretch. Plenty of rope, though.',
  'chapter.signal': 'The pictures and names for this chapter need a signal.',
  'chapter.retry': 'Retry',
  'chapter.fray': 'Fray, asleep on the margin',

  'row.new': 'New ink', 'row.read': 'Read it', 'row.chip': '{name}: {label}',
  'row.fold': '{count} untanglings along the way',
  'row.rounds': 'Settled in {n|one round|# rounds}', 'row.splice': 'Splice: {name}', 'row.fray': 'Fray held an end',
  'row.best': 'Best tug: {n}', 'row.quiet': 'Nothing more on this one. It was a tidy knot.', 'row.camp': 'Open the evening',
  'row.scene': 'A scene', 'row.untangle': 'A small tangle', 'row.knotty': 'A large tangle', 'row.snarl': 'The Snarl', 'row.tieup': 'The Tie-up', 'row.camp.title': 'A Kettle stop',

  'scene.picked': 'What was picked',
  'scene.nothing': 'Nobody had to pick anything. It was that sort of page.',
  'scene.again': 'Read it again', 'scene.first': 'Read it', 'scene.party.join': 'Join the party',
  'scene.party': 'The party', 'scene.star': 'The star is called {star}.', 'scene.toast': '{name}: {text}', 'scene.toast.cup': '{name} raised a cup',
  'scene.damp': 'The rest of this page got damp.',
  'scene.lost': 'That page is not in the Yarn on this phone yet.', 'scene.lost.button': 'To the chapters',
  'scene.prev': 'The scene before', 'scene.next': 'The scene after',
  'pick.solo': '{name} picked: {label}',
  'pick.sync': 'In Sync',
  'pick.sway': 'The Sway settled it: {label}.', 'pick.coin': 'The current settled it: {label}.',
  'pick.tried': '{name} tried it', 'pick.paw': 'With a paw from {name}',
  'pick.ends': 'Two ends of the rope', 'pick.end.one': 'One end', 'pick.end.other': 'The other end', 'pick.end': '{end}: {name}', 'pick.end.fray': '{end}: Fray, leaning', 'pick.late': 'A paw from {name}, too',

  'splices.mine': 'Yours to tie',
  'splices.either': 'One of you opens, the other finishes',
  'splices.opens': '{a} opens, {b} finishes',
  'splices.first': 'First tied {day}', 'splices.count': 'Tied {n} times',
  'splices.unnamed': 'A Splice with no name yet',
  'splices.how': 'Three pips of Tether, then one of you opens and the other finishes.',
  'splices.two': 'A page for two', 'splices.two.body': 'A Splice wants a second Tender. The page is ruled and ready.',
  'splices.others': "Other crews' Splices",
  'splices.caption': 'Thirty-six ways to tie two Tenders together. These belong to other pairs.',
  'splices.theirs': "{open} opens, {finish} finishes. Another pair's to name.",
  'splices.cell': '{open} opens, {finish} finishes', 'splices.cell.yours': '{open} opens, {finish} finishes: yours', 'splices.cell.found': '{name}: {open} opens, {finish} finishes',
  'splices.corner': 'Opens, down. Finishes, across.',
  'splices.half.open': '{name} opens', 'splices.half.finish': '{name} finishes',
  'splices.hear': 'Hear it',

  'settled.count': '{n} settled, all told.',
  'settled.unknown': 'Some sort of {shape}', 'settled.notmet': 'Not met',
  'settled.dust': 'And some shelves with only dust.',
  'settled.unlabelled': 'Something unlabeled', 'settled.unlabelled.line': 'First settled {day} · {n|once|# times}',
  'settled.empty.title': 'The cabinet is ready', 'settled.empty.body': 'Dabble has labeled the dust.',
  'settled.habit': 'The habit', 'settled.answer': 'The answer', 'settled.answer.later': 'Dabble is still working out what you did.',
  'settled.first': 'First settled {day}', 'settled.times': 'Settled on {n|one outing|# outings}', 'settled.became': 'Became: {keep}',
  'settled.does': 'What it does', 'settled.wobble': 'Give {name} a pat', 'settled.cousins': 'Cousins',

  'link.later': 'That page is still on its way.',
} as const;
export type StringKey = keyof typeof S;

/** Names are cut to 24 characters before they get here; labels and titles may be longer. */
export const say = (key: StringKey, vars: Record<string, string | number> = {}): string => fmt(S[key], vars, { maxLen: 90 });

const NTH = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth'];
/** "First" to "Twelfth", then "Outing 13" is said by the caller. */
export const nth = (n: number): string | undefined => NTH[n - 1];
export const outing = (n: number): string => (nth(n) ? say('section.outing', { nth: nth(n)! }) : say('section.outing.n', { n }));

const COUNT = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
export const inWords = (n: number): string => COUNT[n] ?? String(n);
