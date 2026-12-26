// The Arcade Kit's copy deck (spec 6.2). Every line is ours. Strings are functions of names and formatted scores.
// House rules: warm, short, a little witty; credit both; never name who scored less as such.
// copy.test.ts scans the whole deck for the overview's avoided words.
import type { ArcadeMoment, ComfortLevel, PairBand, PlayModel } from './types';

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
export const possessive = (name: string): string => (/s$/i.test(name) ? `${name}'` : `${name}'s`);
const SMALL = ['No', 'One', 'Two', 'Three'];
export const dips = (n: number): string => `${SMALL[n] ?? String(n)} ${plural(n, 'dip', 'dips')}`;
/** Picks one of a few alternates; the same key always gives the same line, on both phones. */
export const pickLine = (lines: readonly string[], key: number): string => lines[Math.abs(Math.trunc(key)) % lines.length]!;

export const copy = {
  results: {
    washed: (score: string) => `Washed ashore with ${score}.`,
    clock: (score: string) => `Tide's out. ${score} on the clock.`,
    best: 'New personal best. The otters are impressed.',
    raftBest: 'That is the best this raft has ever seen.',
    first: 'First one on the board. A fine place to start.',
    near: (gap: string) => `So close: ${gap} off your best.`,
    bestBadge: 'Personal best',
    raftBadge: 'Raft best',
    previous: (score: string) => `Was ${score}`,
    current: (score: string) => `Best ${score}`,
    again: 'Dip again',
    againFun: 'Dip again, just for fun',
    back: 'Back',
    freeAnyway: 'This one counted as a free dip. Your bests still know about it.',
  },
  sealed: {
    waiting: (name: string) => `Sealed. Opens when ${name} dips.`,
    theirsIn: (name: string) => `${possessive(name)} dip is in and sealed. Yours whenever you like.`,
    both: 'Both dips are in. The shells are about to open.',
    label: 'Sealed',
  },
  chase: {
    banner: (name: string, pace: string, left: number, gap: string | null) =>
      `Chasing ${possessive(name)} ${pace}. ${dips(left)} left${gap ? `, ${gap} to go` : ''}.`,
    level: (name: string, pace: string, left: number, lower: boolean) =>
      `Level with ${possessive(name)} ${pace}. Anything ${lower ? 'under' : 'over'} it takes the lead. ${dips(left)} left.`,
    caught: (mine: string, pace: string) => `Caught it! ${mine} beats ${pace}.`,
    call: 'Call it',
    callHint: 'Happy with that one? Settle it now.',
    beingChased: (name: string, pace: string) => `${name} is chasing your ${pace}.`,
    setting: (name: string) => `${name} is still setting the pace.`,
    strip: (pace: string, left: number) => `Chasing ${pace} · ${left} ${plural(left, 'dip', 'dips')} left`,
    setPaceBanner: 'Setting the pace',
    blindBanner: 'Sealed dip',
  },
  /** A gap too small to show in the score's own digits. */
  hair: 'a hair',
  reveal: {
    ready: 'Both dips are in',
    open: 'Open the shells',
    you: (mine: string, theirs: string) => `You take the knot, ${mine} to ${theirs}. Same Shells for you both.`,
    them: (name: string, theirs: string, mine: string) =>
      `${name} takes the knot, ${theirs} to ${mine}. Same Shells for you both.`,
    tie: (score: string) => `Dead heat at ${score}. The rope stays put.`,
    whiskerYou: (gap: string) => `A whisker in it. You take the knot by ${gap}.`,
    whiskerThem: (name: string, gap: string) => `A whisker in it. ${name} takes the knot by ${gap}.`,
    done: 'Back to shore',
    skip: 'Tap to skip ahead',
    capped: 'Your Shell basket is full for today',
    again: 'Send another',
  },
  drift: {
    title: 'Drifted off',
    nobody: 'This one drifted off before either of you dipped. No knot, no fuss.',
    one: (name: string, score: string) =>
      `${possessive(name)} ${score} stands on its own. The challenge drifted and the rope stayed put.`,
    mine: (score: string) => `Your ${score} stands on its own. The challenge drifted and the rope stayed put.`,
    version: 'The tide changed since this was sent, so it drifted. Send a fresh one?',
    withdrawn: 'This one was called back to shore before it was answered.',
    fresh: 'Send a fresh one',
  },
  daily: {
    when: (about: string) => `Today's dip, ${about}`,
    card: (game: string, variant: string) => `${game}, ${variant}`,
    title: "Today's dip",
    tag: "Today's dip",
    dipIn: 'Dip in',
    sealed: (name: string) => `Dipped. Sealed until ${name} dips or the day ends.`,
    sealedSolo: 'Dipped. It opens when the day ends.',
    theirs: (name: string) => `${name} has dipped. The score is under the shell.`,
    open: 'One dip each, same seed for you both.',
    soloClose: (ordinal: string) => `You dipped solo on the ${ordinal}. The shoreline waits for two.`,
    theirSolo: (name: string, ordinal: string) => `${name} dipped solo on the ${ordinal}.`,
    split: 'You dipped in different pools today. Still counts.',
    mixed: 'You each dipped on a slightly different tide, so nobody is ahead. Still counts.',
    unopened: 'Both dips are in. The shells are ready to open.',
    pair: (score: number) => `Pair score ${score}`,
    elsewhere: (game: string) => `Today's dip is over in ${game}.`,
    goThere: (game: string) => `Open ${game}`,
    past: (ordinal: string) => `The ${ordinal} has washed away. Today's dip is waiting.`,
    toToday: "To today's dip",
  },
  launch: {
    updateTitle: 'A newer tide',
    update: 'This challenge was made with a newer tide. Refresh to play it.',
    refresh: 'Refresh',
    gone: 'That challenge has drifted out of sight.',
    other: 'Play something else',
    back: 'Back',
  },
  sheet: {
    button: 'Challenge',
    title: 'Send a challenge',
    blind: 'Blind duel',
    chase: 'Chase my score',
    chaseFresh: 'Set a pace',
    blindBody: "One dip each on the same seed. Scores stay sealed until you've both played.",
    chaseBody: (name: string) => `Your score sets the pace. ${name} gets three dips to catch it.`,
    note: 'Tuck a note in (optional)',
    notePlaceholder: 'No peeking. Winner picks the film.',
    send: 'Send it',
    setPace: 'Set the pace',
    sentBlind: (name: string) => `Out to sea. ${name} has three days to dip.`,
    dipNow: 'Dip now',
    later: 'Later',
    bringYours: 'The dip you just finished goes in with it.',
    noPartner: 'Challenges open up when your other half joins the raft.',
    notDuel: 'This mode is just for the fun of it, so there is nothing to duel over.',
    tooMany: 'Three are already out to sea here. Let the tide bring some back first.',
    tooManyAll: 'A dozen are already out to sea. Let the tide bring some back first.',
  },
  list: {
    title: 'Challenges',
    ready: 'Ready to open',
    yours: 'Your dip',
    drifted: 'Drifted off',
    empty: 'No challenges afloat',
    emptyBody: "Finish a run you like and send its seed over. Same Shells for you both, whoever's ahead.",
    withdraw: 'Call it back',
    withdrawn: 'Called back to shore',
    offline: 'No signal out here. Try again once you are back online.',
  },
  live: {
    readyUp: "I'm ready",
    notYet: 'Not yet',
    ready: 'Ready',
    notReady: 'Not ready yet',
    waiting: (name: string) => `Ready when ${name} is.`,
    prompt: 'Both tap ready, then three, two, one.',
    theyReady: (name: string) => `${name} is ready. Whenever you are.`,
    away: (name: string) => `${name} isn't around right now. Send a nudge, or take a solo dip while you wait.`,
    nudge: 'Send a nudge',
    nudged: 'Nudged',
    nudgeTitle: (name: string, game: string) => `${name} is at the start line in ${game}`,
    nudgeBody: 'Fancy a live round?',
    solo: 'Take a solo dip',
    waitThere: 'Go in anyway',
    pickUp: (mine: number, theirs: number) => `Pick up at ${mine}-${theirs}`,
    fresh: 'Fresh series',
    version: 'Your phones are on different tides. Refresh both, then try again.',
    seriesYou: 'The series is yours. Same Shells for you both.',
    seriesThem: (name: string) => `${name} takes the series. Same Shells for you both.`,
    seriesTie: 'All square. The rope stays put.',
    finishing: (name: string) => `${name} is still finishing the last round. You go on as soon as it is done.`,
    kept: (score: string) => `That round floated free. Your ${score} counts as a solo dip.`,
    rematch: 'Go again',
    go: 'Go!',
  },
  holding: {
    title: (name: string) => `Holding ${possessive(name)} spot`,
    silent: 'Their otter dozed off mid-swim.',
    left: (name: string) => `${name} had to paddle off.`,
    voided: (name: string) => `${name} is back on shore, so this round floats free. No knot, no fuss.`,
    done: (name: string) => `Your round is safely in. ${name} still has theirs to finish.`,
    keep: 'Keep waiting',
    again: 'Back to the start line',
    keepScore: 'Count mine as a solo dip',
    solo: 'Continue solo',
    save: 'Save for later',
  },
  shell: {
    paused: 'Paused',
    resume: 'Keep going',
    pause: 'Pause',
    sound: 'Sound',
    haptics: 'Haptics',
    calm: 'Calm effects',
    calmHint: 'Fewer sparkles, gentler motion.',
    comfort: 'Comfort',
    comfortNext: 'Applies to your next dip.',
    comfortLocked: 'Set for this dip. You can change it for the next one afterwards.',
    how: 'How to play',
    again: 'Dip again',
    leave: 'Leave',
    leaveTitle: 'Leave this dip?',
    leaveFree: "Your score so far won't be kept.",
    leaveSealed: "This dip hasn't been counted. It'll be waiting for you.",
    leaveLiveTitle: 'Step out?',
    leaveLive: "This round won't count for either of you.",
    stay: 'Stay',
  },
  lobby: {
    modes: 'Ways to play',
    bests: 'Bests',
    noBest: 'Not yet',
    rivalry: (mine: number, name: string, theirs: number) => `You ${mine} · ${name} ${theirs}`,
    ties: (n: number) => `${n} dead ${plural(n, 'heat', 'heats')}`,
    coop: (n: number) => `${n} together`,
    captain: "Last week's rope captain",
    howTo: 'How to play',
    comfortBoth: (mine: string, name: string, theirs: string) => `You: ${mine} · ${name}: ${theirs}`,
    here: (name: string) => `${name} is in here right now`,
    around: (name: string) => `${name} is around`,
    asleep: (name: string) => `${name} is ashore`,
  },
  comfort: {
    title: 'Comfort level',
    lead: "Same seed, your own pace. You can each see the other's pick.",
    theirs: (name: string) => `${possessive(name)} pick`,
    ping: (name: string) => `Tell me when ${name} passes my best`,
  },
  tug: {
    knots: (n: number) => `${n} ${plural(n, 'knot', 'knots')}`,
    meter: 'Together meter',
    full: 'Full for the week. Lovely teamwork.',
  },
} as const;

/** Three lines for each band of the daily pair score. */
export const BAND_LINES: Record<PairBand, readonly [string, string, string]> = {
  ripple: [
    "A ripple today. You both showed up, and that's the point.",
    'Small splash, two otters in the water. That counts.',
    'A gentle one. The sea will still be here tomorrow.',
  ],
  swell: [
    'A nice swell.',
    'Good water today, and plenty of it.',
    'That swell carried you both along nicely.',
  ],
  wave: [
    'A proper wave. You two were close.',
    'That one had some height to it.',
    'Two strong dips, one very good wave.',
  ],
  'spring-tide': [
    'Spring tide! You two were in sync.',
    'The whole cove felt that one.',
    'High water, both paws up.',
  ],
};

export const MODEL_BADGE: Record<PlayModel, string> = {
  solo: 'Solo',
  'async-duel': 'Duel, your pace',
  'async-turns': 'Turns',
  'async-coop': 'Together, your pace',
  'live-versus': 'Live duel',
  'live-coop': 'Live together',
  'same-phone': 'One phone',
};

export const COMFORT_BLURB: Record<ComfortLevel, string> = {
  calm: 'More time, more help, softer waves.',
  rolling: 'The way the game was tuned.',
  choppy: 'Faster and tighter, with fewer hints.',
};

/** The two steps every lobby adds to the feature's own how-to (spec 6.3). */
export const KIT_HOW_TO: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: 'Challenges',
    body: 'Send the seed you just played. In a blind duel you each get one sealed dip; in a chase, three dips to catch '
      + 'a pace. Unanswered ones drift off after three days, and you both earn the same Shells either way.',
  },
  {
    title: 'Comfort levels',
    body: 'Calm, rolling or choppy: pick what feels good today. The level changes the pace and the help you get, never '
      + "the seed. You can both see each other's pick, and every score carries its little wave.",
  },
];

/** Human wording for the wallet's ledger. */
export const MOMENT_REASON: Record<ArcadeMoment, string> = {
  'run.first-of-day': 'First dip of the day',
  'run.personal-best': 'New personal best',
  'daily.done': 'The daily dip',
  'daily.both': 'You both dipped today',
  'challenge.both-played': 'A finished challenge',
  'versus.played': 'A round together',
  'coop.win': 'A win as a team',
  'coop.milestone': 'A milestone together',
  'gift.solved': 'Solved a gift',
};

export const ordinalDay = (raftDay: string): string => {
  const n = Number(raftDay.slice(8, 10));
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${tail}`;
};

// ---------------------------------------------------------------- notifications and feed lines (spec 7)
export const push = {
  blindTitle: (me: string, game: string) => `${me} sent you a sealed ${game} challenge`,
  blindBody: "One dip each. Opens when you've both played.",
  paceTitle: (me: string, game: string, pace: string) => `${me} set a pace in ${game}: ${pace}`,
  paceBody: 'Three dips to catch it.',
  challengeReady: (game: string) => `Your ${game} challenge is ready to open`,
  challengeReadyBody: 'Both dips are in. The shells open when you are.',
  dailyReady: "Today's dip is ready to open",
  dailyReadyBody: (game: string) => `You both dipped in ${game}. The shells open when you are.`,
  passedTitle: (me: string, game: string) => `${me} just passed your ${game} best`,
  passedBody: (score: string) => `${score} is the one to look at now.`,
};

/**
 * Predicates. The platform writes the subject: the poster's name, or "You two" for a `together` line. Lines about a
 * sealed contest name no score and no winner, because the feed may be read before the shells are opened.
 */
export const feed = {
  duel: (game: string) => `finished a ${game} duel. The shells are ready to open`,
  raftBest: (game: string, variant: string, score: string) => `set a new raft best in ${game} ${variant}: ${score}`,
  daily: (game: string) => `both dipped in ${game}. The shells are open`,
  together: "filled this week's together meter",
  week: (a: string, ak: number, b: string, bk: number, together: number) =>
    `wrapped up the week's Kelp Tug: ${a} ${copy.tug.knots(ak)}, ${b} ${bk}, together meter ${together}`,
};
