// The seven moving-in crates. Day N is only when a crate is offered; any of them opens at any time.
import type { CrateDay } from '../types';

export type Emblem = 'clam' | 'dice' | 'pencil' | 'compass' | 'quill' | 'photo' | 'pearl';
export interface CrateAction {
  label: string;
  /** Module whose presence decides the link; without one, `fallback` is used as is. */
  feature?: string;
  fallback: string;
}
export interface CrateDef {
  day: Exclude<CrateDay, 0>;
  id: string;
  title: string;
  emblem: Emblem;
  lines: readonly string[];
  /** The first one is the crate's primary action. */
  actions: readonly CrateAction[];
  extra?: 'nudges' | 'pearl-shelf';
}

export const CRATES: readonly CrateDef[] = [
  {
    day: 1, id: 'question', title: 'The question crate', emblem: 'clam',
    lines: ['A fresh question washes up each day.', 'Answer when it suits; both answers open together.'],
    actions: [{ label: "Today's question", feature: 'us-tide-question', fallback: '/hub/together' }],
  },
  {
    day: 2, id: 'play', title: 'The games crate', emblem: 'dice',
    lines: ['Games built for two schedules.', 'Take a turn now; the reply can come tonight.'],
    actions: [{ label: 'Find a quick one', fallback: '/hub/play?minutes=5' }],
    extra: 'nudges',
  },
  {
    day: 3, id: 'plans', title: 'The plans crate', emblem: 'pencil',
    lines: ["Lists you both edit, and a shelf for things you're looking forward to."],
    actions: [
      { label: 'Start a list', feature: 'us-lists', fallback: '/hub/together' },
      { label: 'Add something to look forward to', feature: 'us-calendar', fallback: '/hub/together' },
    ],
  },
  {
    day: 4, id: 'voyage', title: "The explorer's crate", emblem: 'compass',
    lines: ['Your otter can head out exploring.', 'Expect a find and a postcard on the way home.'],
    actions: [{ label: 'Send an otter out', feature: 'pet-voyages', fallback: '/hub/cove' }],
  },
  {
    day: 5, id: 'heroes', title: 'The heroes crate', emblem: 'quill',
    lines: ['One long story for two.', 'It starts with each of you making a hero.'],
    actions: [{ label: 'Make a hero', fallback: '/hub/adventure' }],
  },
  {
    day: 6, id: 'memories', title: 'The memory crate', emblem: 'photo',
    lines: ["A place for photos, firsts and the things you'll want to find again."],
    actions: [{ label: 'Keep a first memory', feature: 'us-memories', fallback: '/hub/together' }],
  },
  {
    day: 7, id: 'pearls', title: 'The Pearls crate', emblem: 'pearl',
    lines: ['Pearls buy things for the two of you: Cove features, pair sets, landmarks.', "And each week there's one shared Tide Goal."],
    actions: [{ label: 'See the Pearl shelf', fallback: '/purse' }],
    extra: 'pearl-shelf',
  },
];
export const crateDef = (id: string): CrateDef | undefined => CRATES.find((c) => c.id === id);

export function actionLink(action: CrateAction, features: ReadonlySet<string>): string {
  return action.feature && features.has(action.feature) ? `/f/${action.feature}` : action.fallback;
}
