// Every word the kit says, as one flat record (spec 6). `prefix.1`, `prefix.2` ... are wordings of one line; the
// composers choose among them with a shared seed, so both phones read the same sentence.
// Rules: describe what is there, never what is not; totals only, never a week against a week; never a length of
// absence; never a figure beside one partner's name; never that something was not tried yet, because not every module
// leaves a trace we may read. copy.lint.test.ts and privacy.test.ts guard them.

export const S = {
  // ---- card one: the moment
  'moment.title.1': 'A moment worth keeping',
  'moment.title.2': 'This one made a splash',
  'moment.title.3': 'The ripple of the week',
  'moment.title.4': 'Worth a second look',
  'moment.title.5': 'One for the shelf',
  'moment.title.6': 'Caught in the Wake',
  'moment.title.7': 'Look what floated by',
  'moment.title.8': 'A good bit of water',

  'moment.both-day.1': 'Both aboard on {weekday}. Small days count.',
  'moment.both-day.2': "{weekday} had the two of you on the Raft. That's the good stuff.",
  'moment.both-day.3': 'On {weekday} two otters shared one patch of water. Nothing fancy, all good.',
  'moment.both-day.4': 'Four paws on deck on {weekday}, and the Raft sat a little steadier for it.',
  'moment.both-day.5': '{weekday} was a both-of-us day. Those are the ones that hold the Raft together.',
  'moment.both-day.6': 'A plain, lovely {weekday} with both otters home.',

  'moment.calm.1': 'Calm water this week. The Cove kept everything just where you left it.',
  'moment.calm.2': 'A quiet tide. The otters floated and nothing needed fixing.',
  'moment.calm.3': 'Still water this week, and still yours.',
  'moment.calm.4': 'The kelp swayed, the otters napped, the Raft stayed put. A fine week for it.',
  'moment.calm.5': 'Not much to write in the log, and that suits an otter perfectly well.',
  'moment.calm.6': 'Soft swell, slow clouds. Some weeks are for floating.',

  // ---- card two: the number. Titles are the labels.
  'number.together-days.label': 'Together Days',
  'number.questions.label': 'Questions opened together',
  'number.rounds.label': 'Rounds side by side',
  'number.paw-holds.label': 'Paw Holds',
  'number.bond-level.label': 'Bond level',
  'number.moments.label': 'Big ripples in the Wake',
  'number.reactions.label': 'Hearts, hugs and laughs',
  'number.kept.label': 'Tide Reports kept',
  'number.reports.label': 'Tide Reports',

  'number.together-days.one.1': 'Our very first Together Day is in the book.',
  'number.together-days.one.2': 'One Together Day, and nothing can take it back.',
  'number.together-days.past.1': '{n} Together Days. We sailed past {r} since the last report.',
  'number.together-days.past.2': 'Number {r} slipped by, and the count stands at {n} Together Days.',
  'number.together-days.exact.1': '{n} Together Days, on the dot. That one deserves a little bow.',
  'number.together-days.exact.2': 'Together Day number {n} is in the book. Lanterns up for that one.',
  'number.together-days.plain.1': '{n} Together Days so far, and they all still count.',
  'number.together-days.plain.2': '{n} days with both of us aboard. Every one is ours for good.',

  'number.questions.one.1': 'One question opened together. A whole jar still to go.',
  'number.questions.one.2': 'The first question is open, with two answers side by side.',
  'number.questions.past.1': '{n} questions opened together, with number {r} somewhere in the pile.',
  'number.questions.past.2': 'We passed {r} questions. {n} pairs of answers live here now.',
  'number.questions.exact.1': '{n} questions opened together, exactly. A tidy pile of us.',
  'number.questions.exact.2': 'Question number {n} is open, with two answers side by side.',
  'number.questions.plain.1': '{n} questions opened together so far.',
  'number.questions.plain.2': '{n} questions, two answers each, one good pile of us.',

  'number.rounds.one.1': 'One round finished side by side. The board is warm now.',
  'number.rounds.one.2': 'Our first round together is in the log.',
  'number.rounds.past.1': '{n} rounds side by side. Somewhere back there was number {r}.',
  'number.rounds.past.2': 'Round {r} came and went. We are at {n} and still friends.',
  'number.rounds.exact.1': 'Round number {n} is in the log. The board takes a small bow.',
  'number.rounds.exact.2': '{n} rounds side by side, on the dot. Snacks all round.',
  'number.rounds.plain.1': '{n} rounds side by side, wins and wobbles included.',
  'number.rounds.plain.2': '{n} rounds finished together. The good snacks were earned.',

  'number.paw-holds.one.1': 'One Paw Hold so far. Two seconds, well spent.',
  'number.paw-holds.one.2': 'The first Paw Hold is in the book.',
  'number.paw-holds.past.1': '{n} Paw Holds. Number {r} was in there somewhere, warm as the rest.',
  'number.paw-holds.past.2': 'We held on past {r}. {n} Paw Holds and counting.',
  'number.paw-holds.exact.1': 'Paw Hold number {n}, as warm as the first.',
  'number.paw-holds.exact.2': '{n} Paw Holds, on the dot. Two paws take a bow.',
  'number.paw-holds.plain.1': '{n} Paw Holds, two seconds at a time.',
  'number.paw-holds.plain.2': '{n} times two paws found each other.',

  'number.bond-level.one.1': 'The Raft sits at Bond level {n}, right where every good Raft starts.',
  'number.bond-level.one.2': 'Bond level {n}. The knots are fresh and holding.',
  'number.bond-level.past.1': 'Bond level {n}. We climbed past {r} since the last report.',
  'number.bond-level.past.2': 'The Raft went by Bond level {r} and settled at {n}.',
  'number.bond-level.exact.1': 'The Raft has reached Bond level {n}. A good place to tie a ribbon.',
  'number.bond-level.exact.2': 'Bond level {n}. The knots are looking very smart.',
  'number.bond-level.plain.1': 'The Raft sits at Bond level {n}.',
  'number.bond-level.plain.2': 'Bond level {n}, tied one small knot at a time.',

  'number.moments.one.1': 'One big ripple in the Wake. That is how they all begin.',
  'number.moments.one.2': 'The Wake has its first big ripple.',
  'number.moments.past.1': '{n} big ripples in the Wake. Number {r} went by while we were busy.',
  'number.moments.past.2': 'The Wake grew past {r} big ripples. It holds {n} now.',
  'number.moments.exact.1': '{n} big ripples in the Wake, on the dot.',
  'number.moments.exact.2': 'Big ripple number {n} has rolled through the Wake.',
  'number.moments.plain.1': '{n} big ripples in the Wake since day one.',
  'number.moments.plain.2': 'The Wake holds {n} moments that made a proper splash.',

  'number.reactions.one.1': 'One little reaction in the Wake. It still glows.',
  'number.reactions.one.2': 'The first heart-shaped ripple is in the Wake.',
  'number.reactions.past.1': '{n} reactions in the Wake. We drifted past {r} without noticing.',
  'number.reactions.past.2': 'Number {r} is behind us: {n} small hearts, hugs and laughs so far.',
  'number.reactions.exact.1': '{n} hearts, hugs and laughs in the Wake, on the dot.',
  'number.reactions.exact.2': 'Little nod number {n} has landed in the Wake.',
  'number.reactions.plain.1': '{n} hearts, hugs and laughs left in the Wake.',
  'number.reactions.plain.2': '{n} little nods in the Wake, all still there.',

  'number.kept.one.1': 'One Tide Report kept in the Logbook.',
  'number.kept.one.2': 'The shelf has its first small true story.',
  'number.kept.past.1': '{n} Tide Reports kept, with number {r} pressed in along the way.',
  'number.kept.past.2': 'The shelf grew past {r}. {n} Tide Reports live there now.',
  'number.kept.exact.1': '{n} Tide Reports kept. The shelf takes a small bow.',
  'number.kept.exact.2': 'Tide Report number {n} has its place on the shelf.',
  'number.kept.plain.1': '{n} Tide Reports kept in the Logbook.',
  'number.kept.plain.2': '{n} Tide Reports on the shelf, each one a small true story.',

  'number.reports.one.1': 'This is Tide Report number one. The shelf starts here.',
  'number.reports.one.2': 'The very first Tide Report. Mind the wet ink.',
  'number.reports.past.1': 'Tide Report number {n}. The bottles went past {r} on the way here.',
  'number.reports.past.2': 'We are past {r} bottles. This one is number {n}.',
  'number.reports.exact.1': 'Tide Report number {n}. That one deserves a ribbon on the cork.',
  'number.reports.exact.2': 'Bottle number {n}. The shelf takes a small bow.',
  'number.reports.plain.1': 'Tide Report number {n}. The shelf is filling up.',
  'number.reports.plain.2': 'Bottle number {n}, uncorked and dry inside.',

  // ---- card three: the suggestion
  'suggest.title.1': 'An idea for the week',
  'suggest.title.2': 'Something to try',
  'suggest.title.3': 'For the days ahead',
  'suggest.title.4': 'If you fancy',
  'suggest.title.5': 'A thought, no rush',
  'suggest.title.6': 'Maybe this one',

  'suggest.crate.1': 'A moving-in crate is ready to open together.',
  'suggest.crate.2': 'There is a crate on deck with both your names on it.',
  'suggest.crate.3': 'One of the moving-in crates still has its lid on. Two paws each should do it.',
  'suggest.crate.4': 'Pop the next crate open together and see what rolls out.',

  'suggest.day.1': '{label} is on {weekday}. Worth a small plan?',
  'suggest.day.2': '{weekday} is {label}. Pencil in something nice.',
  'suggest.day.3': '{label} lands on {weekday}. A little something would suit it.',
  'suggest.day.4': 'Keep a corner of {weekday} free: it is {label}.',

  'suggest.season-step.1': 'The {path} path has a step ready to claim.',
  'suggest.season-step.2': 'Something is waiting on the {path} path. Go and pick it up together.',
  'suggest.season-step.3': 'The {path} path moved along while you were living your lives. Have a look.',
  'suggest.season-step.4': 'There is a small find on the {path} path with your names on it.',

  'suggest.feature.1': 'How about {title} this week? Side by side, or one paw at a time.',
  'suggest.feature.2': '{title} takes about {minutes} minutes. A good fit for one of the evenings ahead.',
  'suggest.feature.3': '{title} is out on the water. Fancy a go together this week?',
  'suggest.feature.4': 'Got {minutes} minutes? {title} is a good place to spend them together.',

  'suggest.date-idea.1': 'Pick one small date for the week. The idea jar is full.',
  'suggest.date-idea.2': 'Pull one idea from the date jar and do the easy version of it.',
  'suggest.date-idea.3': 'One evening, one small plan, no fuss. The date ideas are a good place to start.',
  'suggest.date-idea.4': 'Each of you pick a date idea, then do the shorter one.',

  'suggest.evergreen.1': 'Try the Paw Hold at a new time of day.',
  'suggest.evergreen.2': "Let the Compass pick tonight's game.",
  'suggest.evergreen.3': 'Leaf back through the Logbook together.',
  'suggest.evergreen.4': 'See what the Almanac has coming.',
  'suggest.evergreen.5': 'Find one thing in Together you have both been meaning to open.',
  'suggest.evergreen.6': 'Read the Wake from the top, like a tiny newspaper.',

  // The same ideas on a Raft of one: bankFor() takes these when there is nobody else aboard yet. The evergreen lines
  // keep the order and the links of the six above.
  'suggest.crate.solo.1': 'A moving-in crate is ready to open.',
  'suggest.crate.solo.2': 'Pop the next crate open and see what rolls out.',
  'suggest.season-step.solo.1': 'The {path} path has a step ready to claim.',
  'suggest.season-step.solo.2': 'Something is waiting on the {path} path. Go and pick it up.',
  'suggest.feature.solo.1': 'How about {title} this week? Have a look around and stay as long as you like.',
  'suggest.feature.solo.2': '{title} takes about {minutes} minutes. Good company for a quiet evening.',
  'suggest.feature.solo.3': '{title} is out on the water. Paddle over whenever you like.',
  'suggest.feature.solo.4': 'Got {minutes} minutes? {title} is a good place to spend them.',
  'suggest.date-idea.solo.1': 'Pick one small treat for the week. The idea jar is full.',
  'suggest.date-idea.solo.2': 'One evening, one small plan, no fuss. The ideas jar is a good place to start.',
  'suggest.evergreen.solo.1': 'Give your otter a wave before anything else in the morning.',
  'suggest.evergreen.solo.2': "Let the Compass pick tonight's game.",
  'suggest.evergreen.solo.3': 'Leaf through the Logbook and see what it likes to collect.',
  'suggest.evergreen.solo.4': 'See what the Almanac has coming.',
  'suggest.evergreen.solo.5': 'Look around Together and set one small thing up for later.',
  'suggest.evergreen.solo.6': 'Read the Wake from the top, like a tiny newspaper.',

  // ---- Raft Day
  'raftday.title': 'Raft Day {n}',
  'raftday.year.one': 'One year on the Raft',
  'raftday.year.many': '{years} years on the Raft',
  'raftday.row.together.label': 'Together Days',
  'raftday.row.together.text': '{n} so far',
  'raftday.row.game.label': 'Most played together',
  'raftday.row.kept-question.label': 'A question we kept',
  'raftday.question.heading': 'One to talk about',
  'btn.answer': 'Answer together',
  'btn.answers': 'Read our answers',
  'raftday.home.fallback': 'The Raft has another month in its timbers.',

  // ---- First Season Together
  'season.title': 'First Season Together',
  'season.together.one': '1 Together Day',
  'season.together.many': '{n} Together Days',
  'season.bond': 'Bond level {n}',
  'season.game': 'Most played together: {title}',
  'season.close.1': 'The knots held. On to the next stretch of water.',
  'season.close.2': 'Two otters, one Raft, a whole season of it.',
  'season.close.3': 'Everything after this is built on these days.',
  'season.close.4': 'A first season only happens once, and we kept this one.',
  'season.home.line': 'Your first season on the Raft, pressed into one page.',

  // ---- while you were ashore
  'ashore.header.1': 'Good to see you. The Cove kept your spot.',
  'ashore.header.2': "There you are. The water's just right.",
  'ashore.header.3': 'Welcome aboard again. Nothing moved without you.',
  'ashore.header.4': 'Hello, you. Your otter saved the warm end of the kelp.',
  'ashore.header.5': 'Back on the water. No rush, no list, just hello.',
  'ashore.header.6': 'The tide brought you in at a very good moment.',
  'ashore.title.moment': 'A good one from the Wake',
  'ashore.title.waiting': "Something's here for you",
  'ashore.title.new': 'Something new on the water',
  'ashore.title.idea': 'An idea for the water',
  'ashore.spot': 'The Cove kept your spot. Everything is where you left it.',
  'ashore.report': "This week's Tide Report is in.",
  'ashore.pawhold': 'A Paw Hold is ready whenever you both are.',
  'ashore.solo': 'Your otter kept your spot warm and is glad of the company.',
  'ashore.new.event': '{title} has drifted into the Almanac. Come and look.',
  'ashore.new.feature': '{title} washed up on the Raft and is ready to try.',
  'ashore.new.bond': 'The Raft is at Bond level {n} now.',
  'ashore.gift.title': 'Your otter kept something for you',
  'ashore.gift.1': 'Your otter found this at low tide and saved it for you.',
  'ashore.gift.2': 'This was tucked under your side of the kelp.',
  'ashore.gift.3': 'Kept dry in a clamshell, just for you.',
  'ashore.gift.4': 'A small shiny thing. Your otter insisted.',
  'ashore.gift.5': 'It rolled in with the foam and had your name all over it.',
  'ashore.gift.6': 'Your otter has been sitting on this. Literally.',
  'ashore.gift.7': 'Polished on one belly, handed over with both paws.',
  'ashore.gift.8': 'Found between two rocks, saved for one good person.',
  'ashore.region.aria': 'While you were ashore',

  // ---- screens
  'screen.index.title': 'Tide Reports',
  'screen.report.title': 'Tide Report',
  'screen.raftday.title': 'Raft Day',
  'screen.raftdays': 'Raft Days',
  'screen.special': 'One of a kind',
  'screen.earlier': 'Earlier reports',
  'screen.earlier.more': 'Earlier',
  'screen.settings': 'Your Tide Report',
  'screen.empty.title': 'The bottle is still at sea',
  'screen.empty.body': 'The first Tide Report washes up after your first full week on the Raft.',
  'screen.none.title': 'No report for this week. Calm water.',
  'screen.none.link': 'All Tide Reports',
  'screen.noraftday.title': 'No Raft Day card for that month.',
  'screen.noseason.title': 'This page is still being pressed.',
  'screen.noseason.body': 'It turns up here once the Raft has a whole season behind it.',
  'screen.error.title': 'This report got tangled in kelp.',
  'screen.sea.report': "At sea · this report settles when signal's back",
  'screen.step.aria': 'Card {n} of {total}',
  'screen.newest': 'Newest',
  'btn.back.aria': 'Back one card',
  'btn.keep': 'Keep in the Logbook',
  'btn.uncork': 'Uncork it',
  'btn.readAgain': 'Read it again',
  'btn.seeMoment': 'See it in the Wake',
  'btn.takeUsThere': 'Take us there',
  'btn.floatHome': 'Float home',
  'btn.seeNumbers': 'See our numbers',
  'btn.seePurse': 'Open the purse',
  'btn.seeShelf': 'See the shelf',
  'btn.tuckAway': 'Tuck away',
  'report.kept': 'In the Logbook',
  'report.kept.toast': 'Kept in the Logbook',
  'report.keepsake.title': 'Tide Report · {range}',
  'report.react': 'Leave a reaction',
  'report.reacted': '{name} left {reaction}',
  'report.reacted.mine': 'You left {reaction}',
  'report.end': 'That is the whole bottle. See you on the next tide.',
  'home.report.title': "This week's Tide Report is in",
  'home.report.line': 'Three small cards, corked up tight.',
  'shells.both': '{n} together {n|day|days}',
  'shells.one': '{n} other {n|day|days}',
  'shells.aria': '{parts} on the Raft this week',

  // ---- settings
  'settings.title': 'Tide Report',
  'settings.weekly': 'Weekly Tide Report',
  'settings.weekly.hint': 'Three small cards a week, in one bottle.',
  'settings.day': 'Washes up on',
  'settings.day.hint': 'Changing the day takes effect from the next full week.',
  'settings.welcome': 'Welcome-back cards',
  'settings.welcome.hint': 'Just for you: a soft landing after some time ashore.',

  // ---- feed lines (stored; read by both)
  'feed.kept': 'We kept a Tide Report in the Logbook',
  'feed.season': 'We finished our first season together',
} as const;

/** The titles of the three notices; they also pass the stricter nudge lint. */
export const NOTICES = {
  'notice.app.report.title': "This week's Tide Report is in",
  'notice.app.season.title': 'Your first season is in the Logbook',
} as const;

/** Everything above in one record, for the copy lint of meta-voice. */
export const STRINGS = { ...S, ...NOTICES } as const;

/** Written exceptions to the copy lint, each with its reason. */
export const COPY_ALLOW = {
  'btn.keep': { rules: ['too-long' as const], why: 'A full-width button, and "the Logbook" has to be named in full.' },
};

export type StringKey = keyof typeof S;

/** 1250 -> "1,250". The same on every phone. */
export function num(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+$)/g, ',');
}

type Vars = Readonly<Record<string, string | number>>;
const PLACEHOLDER = /\{([a-zA-Z]+)(?:\|([^|{}]*)\|([^|{}]*))?\}/g;

/** Fills {name} and {n|one|many}. An unknown placeholder is left alone, so '{actors}' survives composing. */
export function fillVars(template: string, vars: Vars): string {
  return template.replace(PLACEHOLDER, (whole, name: string, one?: string, many?: string) => {
    if (!Object.prototype.hasOwnProperty.call(vars, name)) return whole;
    const value = vars[name];
    if (one !== undefined && many !== undefined) return Number(value) === 1 ? one : many;
    return typeof value === 'number' ? num(value) : value;
  });
}

export function text(key: StringKey, vars: Vars = {}): string {
  return fillVars(S[key], vars);
}

const BANKS = new Map<string, string[]>();
for (const [key, line] of Object.entries(S)) {
  const m = /^(.*)\.\d+$/.exec(key);
  if (m) BANKS.set(m[1], [...(BANKS.get(m[1]) ?? []), line]);
}

/** Every wording of a line, in order. Empty for an unknown prefix. */
export function bank(prefix: string): readonly string[] {
  return BANKS.get(prefix) ?? [];
}

/** The bank for this Raft: with one member aboard, the '.solo' wordings where a bank has them. */
export function bankFor(prefix: string, solo: boolean): readonly string[] {
  const alone = solo ? bank(`${prefix}.solo`) : [];
  return alone.length > 0 ? alone : bank(prefix);
}

/** The wordings whose placeholders can all be filled with these variables. */
export function usableBank(prefix: string, vars: Vars, solo = false): readonly string[] {
  return bankFor(prefix, solo).filter((line) =>
    [...line.matchAll(PLACEHOLDER)].every((m) => {
      const v = Object.prototype.hasOwnProperty.call(vars, m[1]) ? vars[m[1]] : '';
      return v !== '';
    }),
  );
}
