// Every line people read that is rotated or reused (spec 6.4, 6.5). Plain, quick, lightly witty; never "you forgot".
import type { ListKind } from '../types';

export const KINDS: readonly { id: ListKind; label: string; emoji: string; line: string }[] = [
  { id: 'groceries', label: 'Groceries', emoji: '🛒', line: 'sorts itself by aisle' },
  { id: 'todo', label: 'To-dos', emoji: '✅', line: 'who, when, repeat' },
  { id: 'checklist', label: 'Checklist', emoji: '☑️', line: 'plain and reusable' },
  { id: 'packing', label: 'Packing', emoji: '🧳', line: 'mine, yours, ours' },
];
export const kindMeta = (kind: ListKind): (typeof KINDS)[number] => KINDS.find((k) => k.id === kind) ?? KINDS[2];

export const PLACEHOLDER: Record<ListKind, readonly string[]> = {
  groceries: ['oat milk, 2 lemons, rice…', 'eggs, 6 tomatoes…', 'pasta, 500 g flour…'],
  todo: ['bins every thu', 'book dentist fri @me', 'sheets every 2 weeks after done'],
  checklist: ['lock the back door', 'lights off, windows shut'],
  packing: ['socks, charger @us', 'raincoat, book'],
};

export const EMPTY: Record<ListKind, { icon: string; title: string; body: string }> = {
  groceries: { icon: '🛒', title: 'Nothing to get', body: 'Type below, or tap Staples for your regulars.' },
  todo: { icon: '✅', title: 'All clear', body: 'Try: bins every thu, or book dentist fri @me' },
  checklist: { icon: '☑️', title: 'A fresh checklist', body: 'Add the steps once, reuse them forever.' },
  packing: { icon: '🧳', title: 'Nothing packed yet', body: 'Add things below. Mine, theirs and ours each have a pane.' },
};

/** Short on purpose: the bubble sits between the name and the two paw prints and must cover neither. */
export const GREAT_MINDS: readonly string[] = ['Great minds!', 'Same wave 🌊', 'Twin otters', 'Snap!', 'Same thought', 'Two paws up', 'Jinx!'];

export const landedLines = (got: number, total: number): readonly string[] => [
  `Landed! ${got} of ${total} in the basket.`, `Back on dry land. ${got} of ${total}.`, `Haul secured: ${got} of ${total}.`,
  `Paws up, bags down. ${got} of ${total}.`, `Ashore with ${got} of ${total}.`, `${got} of ${total}, safely landed.`,
];

export const cheerLines = (name: string): readonly string[] => [
  `${name} is cheering you on`, `A little splash from ${name}`, `${name} is waving from the shore`,
  `${name} says keep paddling`, `Go on, says ${name}`, `${name} did a small dance`,
];

export const paddlingLines = (name: string): readonly string[] => [
  `${name} is paddling the aisles`, `${name} is out with the basket`, `${name} is nosing along the shelves`,
  `${name} is drifting past the bread`, `${name} has the trolley`, `${name} is on a run`,
];

export const COPY = {
  offline: 'Offline. Everything you do here will sync.',
  shareOffline: 'Sharing needs a connection. It’s still just yours.',
  lapsedSignal: 'paddling out of signal, will catch up',
  flareMany: 'A flare carries one thing. Pick the one that can’t wait.',
  flareSpent: 'That’s today’s flares used. It’s on the list, right at the top.',
  flareSoon: 'It’s on the list, right at the top. The last flare only just went up, so no new ping.',
  lastCallQuiet: 'Last call already went out a little while ago.',
  alreadyOn: 'Already on the list',
} as const;

/** One line of a set, the same on both phones for the same seed. */
export function pick(lines: readonly string[], seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (Math.imul(h, 31) + seed.charCodeAt(i)) >>> 0;
  return lines[h % lines.length];
}

/** "oat milk" → "Oat milk" for display. A first word with its own capitals ("eReader") is left alone. */
export function nice(title: string): string {
  const first = title.split(' ', 1)[0];
  return first === first.toLowerCase() ? title.charAt(0).toUpperCase() + title.slice(1) : title;
}

export const count = (n: number, one: string, many: string = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
