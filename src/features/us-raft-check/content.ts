// Raft Check — every word that rotates or repeats (spec section 6). Plain data, no React.
// Voice: warm, specific, bounded in time. Lines marked calm carry no jokes and no exclamation marks.
import type { Length, PrepTag, Step } from './types';

// ── steps ────────────────────────────────────────────────────────────────────────────────────────────────

/** Titles are fixed, so a step works with no nudge at all. */
export const STEP_TITLES: Record<Step, string> = {
  thanks: 'One thank-you',
  well: 'What went well for us this week',
  week: 'The week ahead',
  topic: 'Anything to talk through?',
  deeper: 'A little deeper',
  refresh: 'What would feel good right now',
  ask: 'One thing that would help me feel cared for this week',
  plan: 'Something to look forward to',
};
export const QUICK_ASK_TITLE = "One thing I'd love this week";
export const stepTitle = (step: Step, length: Length): string => (step === 'ask' && length === 'quick' ? QUICK_ASK_TITLE : STEP_TITLES[step]);

/** Short names for dots, lists and the "How it goes" line-up. */
export const STEP_SHORT: Record<Step, string> = {
  thanks: 'a thank-you',
  well: 'what went well',
  week: 'the week ahead',
  topic: 'anything to talk through',
  deeper: 'one deeper question',
  refresh: 'a care refresh',
  ask: 'one wish each',
  plan: 'something to look forward to',
};

/** One helper line per v1 step (6.1). */
export const STEP_HELP: Record<Exclude<Step, 'deeper' | 'refresh'>, string> = {
  thanks: 'Small and specific beats grand.',
  well: 'It only has to have been good for a minute.',
  week: 'Just the bits the other one should know.',
  topic: 'One each at most, and nothing is a fine answer.',
  ask: 'Small asks are the easiest to say yes to.',
  plan: 'It can be as little as toast on the sofa.',
};

/** Section titles on the assembled page and the log card. */
export const SECTION_TITLES = {
  thanks: 'One thank-you',
  well: 'What went well',
  week: 'The week ahead',
  topic: 'To talk through',
  ask: "This week, I'd love",
  plan: 'To look forward to',
} as const;

export const PREP_TAGS: { tag: PrepTag; label: string }[] = [
  { tag: 'well', label: 'Good thing' },
  { tag: 'week', label: 'Logistics' },
  { tag: 'topic', label: 'To talk through' },
  { tag: 'ask', label: 'A wish' },
];

// ── 6.2 nudges for "What went well" ──────────────────────────────────────────────────────────────────────

export const WELL_NUDGES: string[] = [
  "A moment you'd replay.",
  'Something that was easier because there were two of you.',
  'A thing you laughed at.',
  'Something ordinary that was actually nice.',
  "A time one of you had the other's back.",
  "Something you didn't have to ask for.",
  'A small mess you handled well.',
  'The best thing either of you ate.',
  'A message that arrived at the right time.',
  'Something one of you explained and the other finally got.',
  'A quiet stretch that felt comfortable.',
  'A plan that changed and turned out fine.',
  'Something you made, fixed or finished.',
  'A look you both understood.',
  'The nicest ten minutes of the week.',
  'Something new, even if it was only a sandwich.',
  'A chore that got done without a fuss.',
  'Something you were glad to tell the other one first.',
  'A bit of kindness that nobody mentioned at the time.',
  'A sound, smell or song from this week worth keeping.',
  'Something one of you was brave about.',
  "A joke that's still going.",
  'A goodbye or a hello that was a good one.',
  'Something you let go of, and it was fine.',
];

// ── 6.3 feeling words ────────────────────────────────────────────────────────────────────────────────────

export const FEELING_GROUPS: { label: string; words: string[] }[] = [
  { label: 'Tender', words: ['hurt', 'lonely', 'left out', 'sad', 'unsure', 'homesick'] },
  { label: 'Heavy', words: ['tired', 'stretched', 'overwhelmed', 'worried', 'stuck', 'tense'] },
  { label: 'Spiky', words: ['frustrated', 'annoyed', 'let down', 'rushed', 'unheard', 'impatient'] },
  { label: 'Hopeful', words: ['ready', 'curious', 'relieved', 'grateful', 'excited', 'protective'] },
];

// ── 6.4 glance cards for the week ahead ──────────────────────────────────────────────────────────────────

export const WEEK_CARDS: string[] = [
  'Which day is the fullest?',
  'Anything one of you is dreading a little?',
  'What needs buying, booking or posting?',
  "Who's out, and when?",
  'Is there an evening worth protecting?',
  'What can wait a week?',
  'Which morning needs an early start?',
  'Anyone visiting, calling or due a reply?',
  'What would make the hardest day a bit softer?',
  'What are the easy dinners this week?',
  "Anything arriving that someone should be in for?",
  'Where is there room for doing nothing?',
];

// ── 6.5 small plans ──────────────────────────────────────────────────────────────────────────────────────

export type SmallPlan = { text: string; apart: 'ok' | 'no' };
export const SMALL_PLANS: SmallPlan[] = [
  { text: 'Breakfast for dinner', apart: 'ok' },
  { text: 'Swap playlists and listen at the same time', apart: 'ok' },
  { text: "Walk a street you've never walked", apart: 'no' },
  { text: 'One episode, phones in another room', apart: 'no' },
  { text: 'Cook the same thing in two kitchens', apart: 'ok' },
  { text: 'Find the best bench nearby', apart: 'no' },
  { text: 'Teach each other one thing in ten minutes', apart: 'ok' },
  { text: 'Pancakes on Saturday', apart: 'no' },
  { text: 'Read the same short story and compare notes', apart: 'ok' },
  { text: 'A picnic on the floor', apart: 'no' },
  { text: 'Watch the same sunset from wherever you are', apart: 'ok' },
  { text: 'Tea outside before the day starts', apart: 'no' },
  { text: 'Dig out ten old photos and tell the stories', apart: 'ok' },
  { text: 'Pick a recipe with your eyes closed', apart: 'no' },
  { text: "A phone call that isn't about logistics", apart: 'ok' },
  { text: 'Dance to exactly one song', apart: 'no' },
  { text: 'Draw each other in one minute', apart: 'ok' },
  { text: 'A slow browse round a second-hand shop', apart: 'no' },
  { text: 'Press play on the same film at the same time', apart: 'ok' },
  { text: 'An early night, agreed in advance', apart: 'no' },
  { text: "Plan a trip you won't take, in great detail", apart: 'ok' },
  { text: 'Take the long way home', apart: 'no' },
  { text: 'Post each other something flat', apart: 'ok' },
  { text: 'Try the other seat, side of the bed or mug', apart: 'no' },
  { text: 'Ask each other five silly questions', apart: 'ok' },
  { text: 'Feed some birds', apart: 'no' },
  { text: 'Send three photos of your day, no explaining', apart: 'ok' },
  { text: 'A hot drink somewhere with a view', apart: 'no' },
  { text: 'Read aloud to each other for ten minutes', apart: 'ok' },
  { text: 'Ice cream, whatever the weather', apart: 'no' },
  { text: 'Look for the same star at the same time', apart: 'ok' },
  { text: 'A puzzle on the table, all week', apart: 'no' },
  { text: 'Fall asleep on a call', apart: 'ok' },
  { text: 'Try the snack neither of you has tried', apart: 'no' },
  { text: 'Write down one thing to do when it gets warmer', apart: 'ok' },
  { text: 'Candles with an ordinary dinner', apart: 'no' },
];

// ── 6.6 closing lines ────────────────────────────────────────────────────────────────────────────────────

/** Calm lines are the only ones used when the session had a topic. */
export const CLOSING_LINES: { text: string; calm?: true }[] = [
  { text: 'Paddle down. Good float.' },
  { text: "That's the week, seen from both sides." },
  { text: 'Said, heard, done.' },
  { text: "Raft's still together." },
  { text: 'Same time next tide, or whenever.' },
  { text: 'Two otters, one raft, no hurry.' },
  { text: 'Good talk. Go and find a snack.' },
  { text: 'Tied up and dry. Nice paddling.' },
  { text: 'Thank you both for that.', calm: true },
  { text: 'That took some care. It was worth it.', calm: true },
  { text: 'You made room for each other. Rest now.', calm: true },
  { text: 'Enough for tonight. The rest will keep.', calm: true },
];

// ── 6.7 listener lines (calm) ────────────────────────────────────────────────────────────────────────────

export const LISTENER_LINES: string[] = [
  'Your job: listen, then say back what you heard.',
  'No need to fix it.',
  'You can agree later. Understand first.',
  "If you're planning your reply, come back to their words.",
  'Quiet is fine. Let them find the next bit.',
  'Look at them, not at the clock.',
  'It can be true for them and new to you.',
  'If you feel the urge to explain, breathe out first.',
];

// ── 6.8 fixed copy that more than one place needs ────────────────────────────────────────────────────────

export const HINTS = {
  'always-never': "'Always' and 'never' tend to start a debate. Is there one time that comes to mind?",
  'why-you': 'Could this be a wish instead of a question?',
} as const;

export const BIGGER_THAN_AN_APP =
  'If conversations here, or anywhere, leave either of you feeling unsafe, controlled or afraid, that is bigger than an app. A qualified professional or a local support service is the right next step.';

export const AFTER_LINE = "Some things don't get solved, just understood a bit better. That counts.";
export const BREATHER_LINE = 'Get some water. Look out of a window.';
export const TOPIC_FADE_LINE = 'This opens with the rest of your half and fades after 30 days. It never goes in the log.';
export const LOG_LINE = 'For you two to look back on if you want. The app never brings these up by itself.';
export const RANGE_LINE = "You're out of range. This will sail when you're back.";

/** Everything the calm zone can say, for the copy test. */
export const CALM_COPY: string[] = [
  ...LISTENER_LINES, ...CLOSING_LINES.filter((l) => l.calm).map((l) => l.text), ...Object.values(HINTS),
  BIGGER_THAN_AN_APP, AFTER_LINE, BREATHER_LINE, TOPIC_FADE_LINE, STEP_HELP.topic, STEP_TITLES.topic,
];
/** Words this module never uses (6.8). */
export const NEVER_SAY = ['waiting on', "haven't", 'overdue', 'streak', 'score', 'missed', 'resolved', 'issue', 'conflict'];
