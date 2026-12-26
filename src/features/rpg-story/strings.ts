// Every sentence this module says itself (spec section 6). Stories, pulls and banter come from the content packs.
// All of it passes rpg-ui's lintTemplate; strings.test.ts checks the list.

export const IN_SYNC = [
  'Two shells, one answer. Dabble has asked you to stop doing that, it ruins the suspense.',
  'You both said it. Somewhere a form is being filled in with a single signature line.',
  'The same answer, twice, in two shells. The clerk stamps it once and goes to lunch.',
  'In Sync. A gull saw it happen and is telling the other gulls.',
  'Both shells click shut on the same word. The rope between you hums, quite smugly.',
  'No debate, no coin, no paperwork. The harbor is unsure what to do with its afternoon.',
  '{a} and {b} agree. The minutes of the meeting are one word long.',
  'One answer in stereo. The barnacles applaud, which takes a while.',
  'You did not even look at each other. Very stylish.',
  'Agreed, by both of you, at once. The sea makes a small note of it.',
] as const;

export const SAME_WAY = 'Same way, two reasons.';

export const SPLIT = [
  'Two good answers. The sea has room for one at a time.',
  'One of you is right and so is the other. Awkward.',
  'Two shells, two answers, one path. This is what coins are for.',
  'A difference of opinion. The rope is pretending to be a wall.',
  'Both of these are excellent. That is the whole difficulty.',
  'Two answers. Dabble is holding one in each paw and will not say which is heavier.',
  'The vote is one to one. The turnout, at least, was perfect.',
  'You have each picked something sensible. How inconvenient.',
] as const;

export const COIN = [
  "The current thinks about it, and goes {winner's} way. {other} gets the next one.",
  "The coin turns over twice, for show. {winner's} answer. {other} has the Sway now.",
  "Heads was {winner}. It was heads. {other} may keep the Sway for next time.",
  "The tide shrugs, and carries on {winner's} way. {other} picks up the Sway.",
  "It lands on its edge, thinks better of it, and falls {winner's} way. The Sway goes to {other}.",
  "The current has spoken. It said {winner}. It also said {other} next time.",
  "{winner's} answer it is. {other} is handed the Sway, with a small bow.",
  "A paper coin, a brief wobble, and {winner's} way. {other} holds the Sway from here.",
] as const;

export const SWAY_SPENT = [
  '{winner} had the Sway, and has now spent it with great dignity.',
  "The Sway was with {winner}, so {winner's} answer it is.",
  "The little brass vane points at {winner}. That settles that.",
  '{winner} had the Sway and was only waiting for a reason.',
] as const;

export const SWAY_RECEIVED = [
  'The Sway goes to {other}.',
  'The Sway squeaks across the table to {other}.',
  '{other} has the Sway now. The next split goes that way.',
  'The Sway turns round twice and settles on {other}.',
] as const;

export const HEAVES = {
  first: [
    "The rope complains. Then it gives a paw's width, as if doing you a favor.",
    'The knot notices you. It does not get up.',
    'A creak, a drip, and one loop decides this is not its fight.',
  ],
  middle: [
    'Something inside the knot goes tk. It sounds embarrassed.',
    'Two loops let go of each other. It was a close friendship.',
    'The rope finds some slack it was saving for later.',
  ],
  last: [
    'And then there is no knot. There is only a rope, looking relieved.',
    'The last loop slides out, says nothing, and is a rope again.',
    'It comes undone all at once, the way a sneeze does.',
  ],
} as const;

export const HELD = [
  'Your end is held. It is not going anywhere, and nor is the biscuit.',
  'Your end is held. It has been tied to something heavy, which is you.',
  'Your end is held, and the view from here is quite good.',
  'Your end is held. There is no clock on this. There is a biscuit.',
] as const;

export const OONA_BEFORE = 'Quiet! QUIET. There are words. I have the napkin here.';
export const OONA_REACTIONS = [
  'That is going on the wall. We have no wall. We will build one.',
  'I am not crying. It is spray. We are indoors.',
  'Good. Short. I could hear all of it from here, and I was the one reading it.',
  'I have read out whole weddings with less in the middle.',
  'Somebody write that down. It is written down. Somebody write it down again.',
  'The napkin is a keepsake now. Nobody wipe anything with it.',
  'I will be repeating that to the ferry. The ferry likes to be told.',
  'Again! No? Then I will do it again quietly, to myself.',
  'That is exactly what I would have said, with more shouting.',
  'There is a lump in my throat. It may be the biscuit. It is not the biscuit.',
  'Forty years at sea and I have never been toasted like that. Noted. No pressure.',
  'Raise the cups higher. No, higher. That one deserves the ceiling.',
] as const;
export const OONA_CUP = [
  'No words. Just the cup. That is how my grandmother did it, and four ports understood every word.',
  'A cup, held up. I will read it out: it says cup.',
  'Nothing on the napkin but a ring from the cup. That is a signature.',
  'Silence, and a cup. I have heard longer speeches say less.',
] as const;

export const FRAY_TOASTS = [
  '(Fray holds up a very small cup.)',
  '(Fray holds up a very small cup and most of a biscuit.)',
  '(Fray says it in rope. It is a good speech.)',
] as const;

export const TOAST_STARTERS = [
  'To {hero}, who held the rope.',
  'To {hero}, for the business with the ladder.',
  'To {hero}: again, sometime?',
  'To {hero}, who knew.',
  'To {hero}, and biscuits.',
  'To {hero}, best paw on the quay.',
  'To {hero}, who laughed first.',
  'To {hero}, for asking the goose.',
  'To {hero}, still the good end of the rope.',
  'To {hero}, with one sock.',
] as const;

export const STAR_IDEAS = [
  'Second Helping', 'Dry Socks', 'Mind the Step', 'The Good Spoon', 'Half Past Tea', 'Left at the Buoy', 'Old Reliable-ish', 'Your Turn',
  'The Spare Button', 'Biscuit Point', 'Nearly There', 'Low Tide Lounge', 'The Other Mitten', 'Soup Weather', 'Two Spoons', 'The Long Way',
  'Porch Light', 'Bramble Major', 'Quite Bright', 'The Snooze', 'Pocket Lint', 'Kettle On', 'The Last Chip', 'Small Applause',
  'Warm Side', 'Not a Ferry', 'The Hiccup', 'Wet Paint', 'Good Knot', 'Little Honk', 'The Loose Tile', 'Best Pebble',
  'Extra Blanket', 'The Understudy', 'Shell Six', 'Same Again', 'The Nodding Cup', 'Ladder Weather', 'Tuesday', 'The Quiet Oar',
] as const;

export const PAW_GRIT = {
  lent: [
    '{lender} leans in. Three dice, best two. This is technically cheating and entirely allowed.',
    "{lender's} paw is on the table. So is one more of the dice.",
    'With {lender} leaning in there are three dice, and the worst one is asked to leave.',
  ],
  grit: [
    'That went badly in a useful way. Grit +1.',
    'Well. That happened. Grit +1, and a story.',
    'It is not a stumble if you write it down. Grit +1.',
  ],
} as const;

/** Labels, buttons and short lines. Keys in braces are filled by rpg-ui's fmt. */
export const STRINGS = {
  // fallbacks for pulls that say little themselves
  pullTitle: 'The knot', pullIntro: 'One rope, two ends. Pick one.', pullDone: 'Two ends, one line. It holds.',
  pullFray: 'Fray takes the other end in both paws and leans back until it is mostly rope.',
  pullEnds: ['This end', 'That end'], pullAsk: 'Which way?', pullSlip: 'The knot considers it, and stays a knot. Try another.',

  // reading
  next: 'Next', log: 'Log', logEmpty: 'Nothing said yet. Give it a second.', back: 'Back a line', toChoice: 'Skip to the next choice',
  skipping: 'Skipping ahead', here: '{partner} is here', reading: '{partner} is reading', deciding: '{partner} is deciding',
  parcel: 'A parcel for both Tenders', noted: 'Noted in the Yarn.', nothing: 'The end of this one.', finish: 'Turn the page',
  signal: 'This one needs a signal. The scene will keep.', wet: 'This page got wet. The rest of the map is fine.',
  onward: 'On along the line', notHere: 'That page is not in the Yarn on this phone.', stamped: 'The page is written. It will be stamped when there is a signal.',
  toMap: 'Back to the map', openMap: 'Open the map', emptyTitle: 'Scenes live on the map.',
  emptyText: 'Pick a stop on the chart and the story starts there.', starless: 'a star', somebody: 'Somebody', kettle: 'The Kettle', dabble: 'Dabble',
  bunk: 'There is a free bunk at the Ropewalk. Dabble is still measuring it.',

  // choices
  leadTheirs: '{partner} has this one.', leadMine: 'This one is yours.', youPick: 'You pick', picked: '{name} picked: {label}',
  passed: 'Passed over. {partner} has this one.', first: '{partner} got there first: {label}', theyKnow: '{hero} has a way with this',
  looking: '{partner} is looking at this one',

  // Crossroads
  crossTitle: 'A Crossroads', crossWhat: 'This Crossroads', pickFirst: 'Pick one first.', votesHidden: 'Shells open when both are sealed.',
  inSync: 'In Sync', split: 'Two good answers', together: 'One Crossroads, two votes.',
  swayMine: 'Sway: you', swayTheirs: 'Sway: {partner}', swayMeaning: 'When the shells disagree, the Sway decides. Then it changes paws, so the next split goes the other way.',
  talk: 'Talk it over', current: 'Let the current decide', nodded: 'You nodded. {partner} can nod too.', theirNod: '{partner} has nodded.',
  before: 'Last time: {a} said "{one}", {b} said "{two}".', reopened: 'Reopened. Same answer or a new one, both are fine.',
  chat: "About the Crossroads: I said '{mine}', you said '{theirs}'. Convince me.", flipping: 'The current is thinking', landed: 'It goes with {name}',
  playing: 'So it is: {label}', goWithMine: 'Go with my answer', leftAlone: '{partner} is elsewhere just now. Your answer can stand on its own here.', voteAlone: '{name} chose: {label}', tetherUp: 'Tether +1', frayVote: 'Your answer stands. {partner} holds the Sway for the next one.',

  // checks
  tryTitle: 'Who tries this?', difficulty: ['Easy', 'Tricky', 'Awkward', 'Stubborn'], iTry: 'I will try', letTry: 'Let {hero} try', oneGo: 'One go at this',
  spendGrit: 'Spend 1 Grit for +1', roll: 'Roll', neverMind: 'Never mind', lend: 'Lend a paw (1 Paw)', lendSub: 'Three dice, keep the best two.',
  takeBack: 'Take the paw back', tryingNow: '{hero} is getting ready.', partnerRolls: '{partner} has the dice.', withPaw: 'A paw is lent: three dice, best two.',
  gear: 'Gear and Knacks', trueWord: 'A true word', grit: 'Grit', traitFor: "{hero's} {trait}", frayEyes: 'Fray covers its eyes.', clearDraft: 'Start over', rolledBy: '{hero} rolled',

  // pips
  tether: 'Tether', paws: 'Paws', gritPips: 'Grit', pipsOf: '{what}, {n} of {max}',

  // the pull
  takeEnd: 'Take this end', yourEnd: 'Your end', theirEnd: "{partner's} end", freeEnd: 'Free end', swap: 'Swap ends', ends: 'Two ends. Take one.',
  endTaken: '{partner} has the other end.', pull: 'Pull', pulling: 'Pulling', latched: 'Pulling. Tap to let go.', holdOr: 'Hold it, or tap once and it keeps going.',
  bothPulling: 'Both of you, together', onRope: '{partner} is on the rope.', rightOne: 'This one looks right.', callAcross: 'Call it across', called: 'Called across.',
  clue: 'You can see something from this end:', clueShown: 'From the other end:', askFor: '{partner} can see something from the other end. Ask.',
  heldTitle: 'Held', frayTakes: 'Fray takes the other end', begin: 'Whenever you both like.', begins: 'Ready in {n}', step: 'Heave {n} of {max}',
  latePaw: 'Add your paw', latePawText: 'Fray held an end for you here. The rope would like yours on it as well.', lateDone: 'Your paw is on the rope now.',
  toRope: 'To the rope', lit: '{region} is tied.', litSub: 'The line is lit.', watchAgain: 'Watch the line light again', party: 'To the party', knotHeld: 'The knot is undone.',

  // the festival
  festival: 'Mooring Festival', festivalAt: 'The party at {region}', leave: 'Leave the party', toastTo: 'To {hero}', toastLabel: 'Your toast', toastHint: 'One line. Oona reads it out.',
  justCup: 'Just raise a cup', toastSend: 'Hand it to Oona', toastIn: 'Oona has it, and is clearing a throat for it.', toastEdit: 'Change it', toastTheirs: '{partner} has written one. Oona is keeping it folded.',
  toastRead: 'Hear the toasts', toastBoth: 'Two toasts', toastFrom: 'From {hero}', cupOnly: 'A cup, raised.', hearAgain: 'Hear it again',
  starTitle: 'Name a star', starSettled: 'A new star', starIntro: 'There is a new star over {region}. It would like a name.', starLabel: 'A name for it', starSuggest: 'Suggest something', starOffer: 'Offer it',
  starMine: 'Offered. {partner} can say yes, or counter.', starTheirs: '{partner} offers', starYes: 'That is the one', starCounter: 'Counter', starHat: 'Both in the hat',
  starShine: 'Let it shine', starDone: 'It is called {star}.', starChange: 'Change it', starBad: 'A name needs a letter or a number in it.', legendTitle: 'Name a legend', bunkTitle: 'Name the spare bunk',
  kettleStay: 'Stay for the Kettle', kettleSub: 'It is on, and there are two cups out.', stillOpen: 'Still open at the party', partyDone: 'Every cup is raised and the star has a name.',
  noParty: 'The party starts when the rope is tied.', goodNight: 'Good night, all',

  // the page
  again: 'Read it again', inYarn: 'In the Yarn', settledBy: { 'in-sync': 'You both said: {label}', sway: 'The Sway chose: {label}', coin: 'The current chose: {label}', alone: '{name} chose: {label}', solo: '{name} chose: {label}' },
  said: '{name} said: {label}', endOf: '{name} held {end}', heldByFray: 'Fray held {end}', chosen: '{name} picked: {label}', watchPage: 'The whole scene, as it went.',
} as const;

export const FEED = {
  star: 'There is a new star over {region}. It is called {star}.',
  toasts: 'Oona read the toasts at {region}. Everybody heard. Everybody.',
  tied: '{region} is tied. The line is lit.',
} as const;

export const CARD = { title: '{chapter}, tied', heroes: '{a} and {b}', star: 'The star is called {star}.', toast: '{hero}: {text}', cup: '{hero} raised a cup.' } as const;
