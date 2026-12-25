// "What I'd like" chips and the line the partner reads (spec 6.4).
import type { WishChip } from '../types';

export interface WishDef { id: WishChip; label: string; header: string }

export const WISHES: WishDef[] = [
  { id: 'listen', label: 'Just listen', header: '{name} would like you to just listen. No fixing needed.' },
  { id: 'cheer', label: 'Cheer me on', header: '{name} would love a cheer.' },
  { id: 'distract', label: 'Distract me', header: '{name} would like a distraction.' },
  { id: 'space', label: 'Some space', header: "{name} would like some space. A lantern says you're near without knocking." },
  { id: 'hug-later', label: 'A hug later', header: '{name} would like a hug later.' },
  { id: 'one-thing', label: 'Help with one thing', header: '{name} would like a hand with one thing.' },
  { id: 'nothing', label: 'Nothing needed', header: "{name} doesn't need anything. Just letting you in." },
];

export const WISH_BY_ID = Object.fromEntries(WISHES.map((w) => [w.id, w])) as Record<WishChip, WishDef>;

export function wishHeader(wish: WishChip, name: string): string {
  return (WISH_BY_ID[wish] ?? WISH_BY_ID.nothing).header.replace('{name}', name);
}
