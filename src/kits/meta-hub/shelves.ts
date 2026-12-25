// The whole catalog of shelves, pillars, two-player model labels and filter chips. Labels are original.
import type { FilterChip, Pillar, ShelfId, TwoPlayerModel } from './types';

export interface ShelfInfo {
  id: ShelfId;
  label: string;
  blurb: string;
  /** Pillars this shelf may appear in; the first is its home. */
  pillars: Pillar[];
  /** Typical [shortest, longest] minutes, used when a manifest gives none. */
  minutes: [number, number];
}

/** In display order. An empty shelf is never rendered. */
export const SHELF_ORDER: readonly ShelfId[] = [
  'word', 'puzzle', 'arcade', 'board', 'cards', 'dice', 'party', 'quiz', 'creative',
  'talk', 'plan', 'remember', 'care', 'calm', 'adventure',
];

export const SHELVES: Readonly<Record<ShelfId, ShelfInfo>> = {
  word: { id: 'word', label: 'Word Shallows', blurb: 'Letters, guesses and wordplay', pillars: ['play'], minutes: [3, 10] },
  puzzle: { id: 'puzzle', label: 'Puzzle Pool', blurb: 'Slow thinking, tidy endings', pillars: ['play'], minutes: [5, 15] },
  arcade: { id: 'arcade', label: 'Quick Paws', blurb: 'Fast fingers, short rounds', pillars: ['play'], minutes: [2, 5] },
  board: { id: 'board', label: 'Board Rock', blurb: 'Classic boards for two', pillars: ['play'], minutes: [5, 15] },
  cards: { id: 'cards', label: 'Card Raft', blurb: 'Hands, tricks and matches', pillars: ['play'], minutes: [5, 15] },
  dice: { id: 'dice', label: 'Dice Cup', blurb: 'Roll, hold and hope', pillars: ['play'], minutes: [5, 10] },
  party: { id: 'party', label: 'Party Tide', blurb: 'Loud, silly, best in one room', pillars: ['play'], minutes: [10, 20] },
  quiz: { id: 'quiz', label: 'Quiz Lantern', blurb: 'Trivia and how well you know each other', pillars: ['play'], minutes: [5, 10] },
  creative: { id: 'creative', label: 'Making Corner', blurb: 'Draw, write and build', pillars: ['play', 'together'], minutes: [5, 15] },
  talk: { id: 'talk', label: 'Talk', blurb: 'Chat, questions and notes', pillars: ['together', 'play'], minutes: [1, 5] },
  plan: { id: 'plan', label: 'Plan', blurb: 'Lists, dates and decisions', pillars: ['together'], minutes: [1, 10] },
  remember: { id: 'remember', label: 'Remember', blurb: 'Memories, thanks and keepsakes', pillars: ['together'], minutes: [2, 10] },
  care: { id: 'care', label: 'Care', blurb: 'Goals, check-ins and looking after yourself', pillars: ['cove', 'together'], minutes: [1, 5] },
  calm: { id: 'calm', label: 'Calm', blurb: 'Breathing, quiet and winding down', pillars: ['cove'], minutes: [1, 10] },
  adventure: { id: 'adventure', label: 'The Long Voyage', blurb: 'One campaign, told together', pillars: ['adventure'], minutes: [10, 30] },
};

export interface PillarInfo {
  id: Pillar;
  title: string;
  blurb: string;
  /** "12 games", "4 things". */
  noun: [one: string, many: string];
  openLabel: string;
  /** One emoji for the pillar card. */
  icon: string;
}

/** The order pillars are listed in on /hub and in grouped search results. */
export const PILLAR_ORDER: readonly Pillar[] = ['play', 'together', 'cove', 'adventure'];

export const PILLARS: Readonly<Record<Pillar, PillarInfo>> = {
  cove: { id: 'cove', title: 'Cove', blurb: 'Your otters, and your own care', noun: ['thing', 'things'], openLabel: 'Open', icon: '🦦' },
  together: { id: 'together', title: 'Together', blurb: 'Everyday life for two', noun: ['thing', 'things'], openLabel: 'Open', icon: '🫶' },
  play: { id: 'play', title: 'Play', blurb: 'Games for two, or one for now', noun: ['game', 'games'], openLabel: 'Play', icon: '🎲' },
  adventure: { id: 'adventure', title: 'Adventure', blurb: 'One long story for two', noun: ['chapter', 'chapters'], openLabel: 'Set out', icon: '🧭' },
};

export function isPillar(value: unknown): value is Pillar {
  return value === 'cove' || value === 'together' || value === 'play' || value === 'adventure';
}

export const MODELS: readonly TwoPlayerModel[] = ['coop', 'versus', 'async-turns', 'realtime', 'shared-state', 'same-room'];

export const MODEL_LABELS: Readonly<Record<TwoPlayerModel, { label: string; phrase: string }>> = {
  coop: { label: 'Team up', phrase: 'On the same side' },
  versus: { label: 'Head to head', phrase: 'Friendly rivalry' },
  'async-turns': { label: 'Take turns', phrase: 'A move now, a move whenever' },
  realtime: { label: 'Live', phrase: 'Both aboard at once' },
  'shared-state': { label: 'Shared', phrase: 'One thing you both keep' },
  'same-room': { label: 'One room', phrase: 'Best side by side' },
};

/** Canonical chip order — also the order chips take in the URL. */
export const CHIP_ORDER: readonly FilterChip[] = ['live', 'turns', 'solo', 'room', 'quick', 'sea'];

export const CHIP_LABELS: Readonly<Record<FilterChip, string>> = {
  live: 'Both here now',
  turns: 'Take turns',
  solo: 'Just me',
  room: 'Same room',
  quick: 'Under 5 minutes',
  sea: 'Works at sea',
};

/** "5 min" when both ends match, otherwise "2–5 min". */
export function timeLabel(minutes: readonly [number, number]): string {
  return minutes[0] === minutes[1] ? `${minutes[0]} min` : `${minutes[0]}–${minutes[1]} min`;
}
