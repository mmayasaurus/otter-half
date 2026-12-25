// Forty things two people might like more of (spec 6.1). Every one is a suggestion: all of it can be edited, and
// every one has a version small enough for a very tired day.
import type { CareKind, Schedule } from '@/kits/pet-cove-kit';
import type { HoldfastMode } from '../logic/types';

export type TemplateGroup = 'move' | 'table' | 'home' | 'rest' | 'talk' | 'out' | 'play' | 'kind';
export interface HoldfastTemplate {
  id: string;
  group: TemplateGroup;
  title: string;
  icon: string;
  blurb: string;
  mode: HoldfastMode;
  schedule: Schedule;
  kind: CareKind;
  tiny: string;
  /** a seated or low-energy alternative, for anything that involves moving */
  tinyAlt?: string;
  /** works when the two are in different places */
  far: boolean;
}

export const GROUPS: { id: TemplateGroup; name: string; icon: string }[] = [
  { id: 'move', name: 'Move a little', icon: '🌊' },
  { id: 'table', name: 'Around the table', icon: '🍲' },
  { id: 'home', name: 'Keeping house', icon: '🧺' },
  { id: 'rest', name: 'Winding down', icon: '🏮' },
  { id: 'talk', name: 'Checking in', icon: '🫧' },
  { id: 'out', name: 'Out and about', icon: '🧭' },
  { id: 'play', name: 'Play', icon: '🎲' },
  { id: 'kind', name: 'Small kindnesses', icon: '💛' },
];

const daily = (part?: Schedule['part']): Schedule => ({ kind: 'daily', ...(part ? { part } : {}) });
const weekly = (times: number, part?: Schedule['part']): Schedule => ({ kind: 'times-per-week', times, ...(part ? { part } : {}) });
const every = (n: number): Schedule => ({ kind: 'every-n-days', n });
const weekdays = (part?: Schedule['part']): Schedule => ({ kind: 'weekdays', weekdays: [1, 2, 3, 4, 5], ...(part ? { part } : {}) });
const whenever: Schedule = { kind: 'anytime' };

export const TEMPLATES: HoldfastTemplate[] = [
  // Move a little
  {
    id: 'move-stretch', group: 'move', title: 'Stretch before bed', icon: '🧘', mode: 'parallel', schedule: daily('evening'), kind: 'movement', far: true,
    blurb: 'Two minutes of unknotting before the day ends.', tiny: 'One slow shoulder roll.', tinyAlt: 'Point and flex your toes under the covers.',
  },
  {
    id: 'move-wander', group: 'move', title: 'A wander', icon: '🥾', mode: 'side-by-side', schedule: weekly(1), kind: 'movement', far: false,
    blurb: 'No route, no step count. Just out and back.', tiny: 'To the corner and back.', tinyAlt: 'Ten minutes by an open window.',
  },
  {
    id: 'move-one-song', group: 'move', title: 'One song, all the way through', icon: '🎶', mode: 'side-by-side', schedule: weekly(2), kind: 'movement', far: true,
    blurb: 'Press play at the same time and move however it suits you.', tiny: 'Just the chorus.', tinyAlt: 'Tap it out with your fingers, sitting down.',
  },
  {
    id: 'move-loosen-up', group: 'move', title: 'Loosen the desk shoulders', icon: '🪢', mode: 'parallel', schedule: weekdays('afternoon'), kind: 'movement', far: true,
    blurb: 'Reach, roll, shake it out, and carry on as you were.', tiny: 'Unclench your hands and your jaw.', tinyAlt: 'Circle your wrists without leaving the chair.',
  },
  {
    id: 'move-morning-sway', group: 'move', title: 'Greet the morning standing up', icon: '🌅', mode: 'parallel', schedule: weekly(3, 'morning'), kind: 'movement', far: true,
    blurb: 'Curtains open, arms up, one large and undignified yawn.', tiny: 'One yawn with your arms out.', tinyAlt: 'Do the yawn lying down. It counts.',
  },

  // Around the table
  {
    id: 'table-phone-free', group: 'table', title: 'A phone-free meal', icon: '🍽️', mode: 'side-by-side', schedule: weekly(3), kind: 'ritual', far: false,
    blurb: 'Phones face down until the plates are empty.', tiny: 'The first five minutes.',
  },
  {
    id: 'table-water', group: 'table', title: 'Water before anything', icon: '💧', mode: 'parallel', schedule: daily('morning'), kind: 'goal', far: true,
    blurb: 'A glass of water before the day gets a say.', tiny: 'Three sips.',
  },
  {
    id: 'table-something-green', group: 'table', title: 'Something green on the plate', icon: '🥬', mode: 'parallel', schedule: weekly(4), kind: 'goal', far: true,
    blurb: 'Whatever green thing is easiest. Peas have been underrated for years.', tiny: 'One leaf, one pea, one herb.',
  },
  {
    id: 'table-new-recipe', group: 'table', title: 'A dish we have never made', icon: '🥘', mode: 'side-by-side', schedule: every(14), kind: 'ritual', far: true,
    blurb: 'One of you reads the steps aloud, the other improvises regardless.', tiny: 'A new topping on an old favourite.',
  },
  {
    id: 'table-tomorrow-lunch', group: 'table', title: 'Tomorrow’s lunch, tonight', icon: '🍱', mode: 'either', schedule: weekly(3, 'evening'), kind: 'goal', far: false,
    blurb: 'A favour for two people who will be hungry in fifteen hours.', tiny: 'Set out one snack.',
  },

  // Keeping house
  {
    id: 'home-plants', group: 'home', title: 'Water the plants', icon: '🪴', mode: 'either', schedule: every(3), kind: 'goal', far: false,
    blurb: 'Whoever passes the watering can first.', tiny: 'The thirstiest one.',
  },
  {
    id: 'home-reset', group: 'home', title: 'The reset hour', icon: '🧹', mode: 'side-by-side', schedule: weekly(1), kind: 'ritual', far: false,
    blurb: 'One hour, some music, and the place is ours again.', tiny: 'One surface each.', tinyAlt: 'Pick the music and direct from the sofa.',
  },
  {
    id: 'home-clear-sink', group: 'home', title: 'An empty sink by night', icon: '🫧', mode: 'either', schedule: daily('evening'), kind: 'goal', far: false,
    blurb: 'Tomorrow’s first cup deserves somewhere to go.', tiny: 'Wash the two mugs.',
  },
  {
    id: 'home-fresh-sheets', group: 'home', title: 'Fresh sheets', icon: '🛏️', mode: 'either', schedule: every(14), kind: 'goal', far: false,
    blurb: 'Ten minutes of wrestling a corner, two weeks of reward.', tiny: 'Just the pillowcases.',
  },
  {
    id: 'home-out-goes', group: 'home', title: 'Bins and recycling', icon: '♻️', mode: 'either', schedule: weekly(1, 'evening'), kind: 'goal', far: false,
    blurb: 'Glamour is not everything.', tiny: 'Tie up one bag and put it by the door.',
  },

  // Winding down
  {
    id: 'rest-lights-low', group: 'rest', title: 'Lights low by ten', icon: '🏮', mode: 'parallel', schedule: weekdays('evening'), kind: 'winddown', far: true,
    blurb: 'Lamps instead of ceiling lights for the last stretch.', tiny: 'One lamp swapped.',
  },
  {
    id: 'rest-phones-parked', group: 'rest', title: 'Phones sleep elsewhere', icon: '📵', mode: 'parallel', schedule: weekly(4, 'evening'), kind: 'winddown', far: true,
    blurb: 'They charge across the room. So do you.', tiny: 'Face down, an arm’s length away.',
  },
  {
    id: 'rest-one-chapter', group: 'rest', title: 'One chapter each', icon: '📖', mode: 'parallel', schedule: weekly(3, 'evening'), kind: 'rest', far: true,
    blurb: 'Two books, one quiet, no quiz at the end.', tiny: 'One page. Even the same page as last night.',
  },
  {
    id: 'rest-proper-nothing', group: 'rest', title: 'Half an hour of nothing', icon: '🛋️', mode: 'side-by-side', schedule: weekly(1), kind: 'rest', far: false,
    blurb: 'Same sofa, no plan, no improving anything.', tiny: 'Five minutes with your feet up.',
  },
  {
    id: 'rest-slow-breaths', group: 'rest', title: 'Ten slow breaths', icon: '🌬️', mode: 'parallel', schedule: daily(), kind: 'breath', far: true,
    blurb: 'In your own time, at your own pace, wherever you happen to be.', tiny: 'One breath out, longer than the one in.',
  },

  // Checking in
  {
    id: 'talk-two-good', group: 'talk', title: 'Two good things', icon: '✨', mode: 'side-by-side', schedule: daily('evening'), kind: 'gratitude', far: true,
    blurb: 'Each of us says two things that went fine today.', tiny: 'One thing each.',
  },
  {
    id: 'talk-week-ahead', group: 'talk', title: 'The week on one page', icon: '🗓️', mode: 'side-by-side', schedule: weekly(1), kind: 'ritual', far: true,
    blurb: 'Who is where, what is heavy, and which evening stays empty.', tiny: 'Name the one hard day.',
  },
  {
    id: 'talk-midday-hello', group: 'talk', title: 'A hello in the middle', icon: '📨', mode: 'parallel', schedule: weekdays('afternoon'), kind: 'kindness', far: true,
    blurb: 'One message at midday that is not about logistics.', tiny: 'A single well-chosen emoji.',
  },
  {
    id: 'talk-real-question', group: 'talk', title: 'One real question', icon: '💬', mode: 'side-by-side', schedule: weekly(2), kind: 'reflection', far: true,
    blurb: 'Ask something you do not already know the answer to.', tiny: 'Ask what the best minute of today was.',
  },
  {
    id: 'talk-long-call', group: 'talk', title: 'The long call', icon: '📞', mode: 'side-by-side', schedule: weekly(2, 'evening'), kind: 'ritual', far: true,
    blurb: 'No agenda. Folding laundry on the line is allowed.', tiny: 'Three minutes to say goodnight.',
  },

  // Out and about
  {
    id: 'out-somewhere-new', group: 'out', title: 'Somewhere new', icon: '🧭', mode: 'side-by-side', schedule: every(14), kind: 'ritual', far: false,
    blurb: 'A street, a café, a bench we have not tried.', tiny: 'A different way home.', tinyAlt: 'Pick the next place from a map, sitting down.',
  },
  {
    id: 'out-daylight', group: 'out', title: 'Ten minutes of daylight', icon: '🌤️', mode: 'parallel', schedule: daily(), kind: 'goal', far: true,
    blurb: 'Outside, or as near to it as today allows.', tiny: 'Face the window for one song.',
  },
  {
    id: 'out-same-sky', group: 'out', title: 'Same sky', icon: '🌙', mode: 'side-by-side', schedule: weekly(1, 'evening'), kind: 'ritual', far: true,
    blurb: 'Look up at the same time and report what is there. Clouds count.', tiny: 'One glance and one word.',
  },
  {
    id: 'out-library-run', group: 'out', title: 'The library run', icon: '📚', mode: 'either', schedule: every(14), kind: 'goal', far: false,
    blurb: 'Returns go in, something unexpected gets out.', tiny: 'Put the returns by the door.', tinyAlt: 'Renew online and call it an expedition.',
  },
  {
    id: 'out-water-visit', group: 'out', title: 'Visit some water', icon: '🦆', mode: 'side-by-side', schedule: every(14), kind: 'rest', far: false,
    blurb: 'River, pond, fountain, one ambitious puddle.', tiny: 'Listen to rain, real or recorded.', tinyAlt: 'Sit by the nearest tap and use your imagination.',
  },

  // Play
  {
    id: 'play-game-night', group: 'play', title: 'Game night', icon: '🎲', mode: 'side-by-side', schedule: weekly(1, 'evening'), kind: 'ritual', far: true,
    blurb: 'One game of anything. Gloating is limited to ninety seconds.', tiny: 'One quick round.',
  },
  {
    id: 'play-make-something', group: 'play', title: 'Make something small', icon: '✂️', mode: 'parallel', schedule: weekly(1), kind: 'focus', far: true,
    blurb: 'Draw it, fold it, knit it, glue it. Being good at it is optional.', tiny: 'One doodle on the nearest paper.',
  },
  {
    id: 'play-swap-song', group: 'play', title: 'Song swap', icon: '🎧', mode: 'parallel', schedule: weekly(2), kind: 'sound', far: true,
    blurb: 'Send one track with no explanation whatsoever.', tiny: 'Hum it into a voice note.',
  },
  {
    id: 'play-puzzle-corner', group: 'play', title: 'The slow puzzle', icon: '🧩', mode: 'either', schedule: weekly(3), kind: 'focus', far: false,
    blurb: 'It lives on the table. Whoever walks past adds a piece.', tiny: 'Find one edge piece.',
  },
  {
    id: 'play-film-turn', group: 'play', title: 'Your pick, my snacks', icon: '🍿', mode: 'side-by-side', schedule: every(7), kind: 'ritual', far: true,
    blurb: 'One chooses the film, the other the food, then the roles swap.', tiny: 'One episode, shared bowl or not.',
  },

  // Small kindnesses
  {
    id: 'kind-thank-you', group: 'kind', title: 'One real thank-you', icon: '💌', mode: 'parallel', schedule: daily(), kind: 'kindness', far: true,
    blurb: 'Thanks for one specific thing, said out loud or sent.', tiny: 'A two-word message.',
  },
  {
    id: 'kind-warm-cup', group: 'kind', title: 'Bring a warm cup', icon: '☕', mode: 'either', schedule: weekly(3), kind: 'kindness', far: false,
    blurb: 'Tea, cocoa, hot water with ideas. Delivered without being asked.', tiny: 'Put the kettle on.',
  },
  {
    id: 'kind-family-ping', group: 'kind', title: 'Someone we both like', icon: '📮', mode: 'either', schedule: every(7), kind: 'kindness', far: true,
    blurb: 'One friend or relative hears from us this week.', tiny: 'A thumbs-up on their photo.',
  },
  {
    id: 'kind-say-it-first', group: 'kind', title: 'Say the nice thing first', icon: '🗣️', mode: 'parallel', schedule: whenever, kind: 'kindness', far: true,
    blurb: 'When a kind thought turns up, it gets said before it wanders off.', tiny: 'Think it on purpose, facing their way.',
  },
  {
    id: 'kind-good-neighbour', group: 'kind', title: 'Good neighbours', icon: '🏘️', mode: 'either', schedule: whenever, kind: 'kindness', far: true,
    blurb: 'Hold the door, carry the parcel, ask after the cat.', tiny: 'A wave.',
  },
];

const BY_ID = new Map(TEMPLATES.map((t) => [t.id, t]));
export const template = (id: string | null | undefined): HoldfastTemplate | undefined => (id ? BY_ID.get(id) : undefined);
export const QUICK_STARTS = ['move-stretch', 'table-phone-free', 'home-plants'] as const;
