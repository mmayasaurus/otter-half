// The gift card (spec 4.11, 5.3), built field by field. Nothing from the stash is ever spread into it.
import { LINE_MAX, THOUGHT_MAX, TITLE_MAX, UNWRAPPED_KEEP } from '../constants';
import type { GiftCard, LocalDay, MemberId, Row } from '../types';
import { cleanLine, cleanText } from './text';

export type GiftRow = Row<GiftCard>;
/** What the giver sees and approves in the preview, and nothing more. */
export interface Preview {
  title: string;
  day: LocalDay;
  thought: string;
  occasion: { title: string; emoji?: string } | null;
  photo: string | null;
}

export function giftCardFrom(p: Preview, by: MemberId, shownAt: number): GiftCard {
  const card: GiftCard = { v: 1, by, day: p.day, title: cleanLine(p.title, TITLE_MAX), shownAt };
  const thought = cleanText(p.thought, THOUGHT_MAX);
  if (thought) card.thought = thought;
  if (p.occasion) card.occasion = p.occasion.emoji ? { title: p.occasion.title, emoji: p.occasion.emoji } : { title: p.occasion.title };
  if (p.photo) card.photo = p.photo;
  return card;
}

/** The merge for editing a card that is already shown. */
export function giftPatch(p: Preview, at: number): Record<string, unknown> {
  const c = giftCardFrom(p, '', 0);
  return { title: c.title, day: c.day, thought: c.thought ?? null, occasion: c.occasion ? { title: c.occasion.title, emoji: c.occasion.emoji ?? null } : null, photo: c.photo ?? null, editedAt: at };
}

export const liveGifts = (rows: readonly GiftRow[]): GiftRow[] =>
  rows.filter((r) => r.data.deletedAt === undefined).sort((a, b) => (a.data.day < b.data.day ? 1 : a.data.day > b.data.day ? -1 : b.data.shownAt - a.data.shownAt || (a.id < b.id ? -1 : 1)));

/** Only the newest hundred openings are remembered; a card from before the oldest of those counts as opened. */
export function isUnwrapped(id: string, card: GiftCard, me: MemberId, opened: Readonly<Record<string, number>>): boolean {
  if (card.by === me || opened[id] !== undefined) return true;
  const times = Object.values(opened);
  return times.length >= UNWRAPPED_KEEP && card.shownAt < Math.min(...times);
}
export function withUnwrapped(opened: Readonly<Record<string, number>>, id: string, at: number): Record<string, number> {
  const all = Object.entries({ ...opened, [id]: at }).sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(all.slice(0, UNWRAPPED_KEEP));
}

export const cleanSide = (line: string): string => cleanLine(line, LINE_MAX);
