// From documents to the items the screens use, and how an item is named, linked and read aloud.
import type { Doc, Member } from '@/core/sdk';
import { STICKERS, type UsRef } from '@/kits/us-common-kit';
import { KIND_EMOJI } from './content/copy';
import { isOnBoard } from './layout';
import type { Item, ItemData } from './types';

const cache = new WeakMap<Doc<ItemData>, Item>();

/** Same document → same object, so memoised cards only render when their own pin changes. */
function toItem(doc: Doc<ItemData>): Item | null {
  if (doc.locked || !doc.data || typeof doc.data !== 'object') return null;
  let item = cache.get(doc);
  if (!item) {
    item = { ...doc.data, id: doc.id, pending: doc.pending } as Item;
    cache.set(doc, item);
  }
  return item;
}
export const toItems = (docs: readonly Doc<ItemData>[]): Item[] => docs.map(toItem).filter((i): i is Item => i !== null);

export const newestPinFirst = (a: Item, b: Item): number => b.pinnedAt - a.pinnedAt || (a.id < b.id ? 1 : -1);
export const stickerLabel = (id: string): string => STICKERS.find((s) => s.id === id)?.label ?? 'Sticker';

export function itemTitle(item: Item): string {
  if (item.kind === 'note') return item.text.replace(/\s+/g, ' ').slice(0, 40);
  if (item.kind === 'sticker') return stickerLabel(item.sticker);
  return item.caption || (item.kind === 'doodle' ? 'A doodle' : 'A photo');
}

export const itemRef = (item: Item): UsRef => ({ module: 'us-board', kind: item.kind, id: item.id, title: itemTitle(item), emoji: KIND_EMOJI[item.kind] });
export const itemPath = (item: Pick<Item, 'kind' | 'id'>): string => `/${item.kind}/${item.id}`;

export function nameOf(id: string, me: Member, partner: Member | null): string {
  if (id === me.id) return me.name;
  return partner?.id === id ? partner.name : 'your partner';
}
export function colorOf(id: string, me: Member, partner: Member | null): string {
  if (id === me.id) return me.color;
  return partner?.id === id ? partner.color : 'var(--oh-ink-3)';
}

export function spokenName(item: Item, by: string, flags: { fresh?: boolean; wrapped?: boolean } = {}): string {
  const lead = flags.fresh ? 'New. ' : '';
  if (flags.wrapped) return `${lead}A doodle note from ${by}, wrapped. Open it`;
  if (item.kind === 'note') return `${lead}Note from ${by}: ${item.text}`;
  if (item.kind === 'doodle') return `${lead}Doodle by ${by}: ${item.caption || 'no caption'}`;
  if (item.kind === 'photo') return `${lead}Photo from ${by}: ${item.caption || 'no caption'}`;
  return `${lead}Sticker: ${stickerLabel(item.sticker)}`;
}

/** What Undo and "Pin back" still have to check: is there something on that spot now? */
export const neighbours = (items: readonly Item[], id: string): Item[] => items.filter((i) => i.id !== id && isOnBoard(i));
