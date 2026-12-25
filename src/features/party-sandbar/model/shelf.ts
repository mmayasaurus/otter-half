// The shelf (spec 4.7): sections, rows for the virtual list, hearts, titles and the feed line.
import { FEED, KINDS, type KindRow } from '../strings';
import type { HeartDoc, KeepsakeLike, MemberId } from './types';

export type HeartDocs = Readonly<Record<string, HeartDoc | undefined>>;
export interface HeartState { mine: boolean; theirs: boolean; both: boolean; count: 0 | 1 | 2; /** The later heart, when both. */ bothAt: number }

export const SECTION_MAX = 6;
export const HEADER_H = 48;
export const TILE_ROW_H = 196;

export const newestFirst = (a: KeepsakeLike, b: KeepsakeLike) =>
  b.createdAt - a.createdAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

export function heartState(doc: HeartDoc | undefined, meId: MemberId, partnerId: MemberId | null): HeartState {
  const at = (id: MemberId | null) => {
    const v = id ? doc?.by?.[id] : undefined;
    return typeof v === 'number' ? v : null;
  };
  const [a, b] = [at(meId), at(partnerId)];
  const [mine, theirs] = [a !== null, b !== null];
  const both = mine && theirs;
  return { mine, theirs, both, count: (Number(mine) + Number(theirs)) as 0 | 1 | 2, bothAt: both ? Math.max(a!, b!) : 0 };
}

const TABLE = new Map(KINDS.map((k) => [k.key, k]));
/** The shelf row a keepsake belongs to; `title` has its own tab and gets null. */
export function kindKey(kind: string): string | null {
  if (kind === 'title') return null;
  return TABLE.has(kind) && kind !== 'ours' ? kind : 'other';
}
export const kindRow = (key: string): KindRow | undefined => TABLE.get(key);
export const kindOf = (kind: string): KindRow => TABLE.get(kindKey(kind) ?? 'other')!;

export interface ShelfSection<K extends KeepsakeLike> { kind: KindRow; total: number; items: K[] }

/** Everything of one shelf row, newest first ("ours": by the later of the two hearts). */
export function keepsakesOfKind<K extends KeepsakeLike>(key: string, keepsakes: readonly K[], hearts: HeartDocs, meId: MemberId, partnerId: MemberId | null): K[] {
  if (key !== 'ours') return keepsakes.filter((k) => kindKey(k.kind) === key).sort(newestFirst);
  return keepsakes
    .filter((k) => kindKey(k.kind) !== null)
    .map((k) => ({ k, h: heartState(hearts[k.id], meId, partnerId) }))
    .filter((x) => x.h.both)
    .sort((x, y) => y.h.bothAt - x.h.bothAt || newestFirst(x.k, y.k))
    .map((x) => x.k);
}

export function shelfSections<K extends KeepsakeLike>(keepsakes: readonly K[], hearts: HeartDocs, meId: MemberId, partnerId: MemberId | null): ShelfSection<K>[] {
  return KINDS.map((kind) => {
    const all = keepsakesOfKind(kind.key, keepsakes, hearts, meId, partnerId);
    return { kind, total: all.length, items: all.slice(0, SECTION_MAX) };
  }).filter((s) => s.total > 0);
}

export type ShelfRow<K extends KeepsakeLike> =
  | { type: 'header'; key: string; height: number; section: ShelfSection<K> }
  | { type: 'tiles'; key: string; height: number; section: ShelfSection<K> | null; items: K[] };

/** Two to a row. */
export function tileRows<K extends KeepsakeLike>(items: readonly K[], section: ShelfSection<K> | null = null): ShelfRow<K>[] {
  const rows: ShelfRow<K>[] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push({ type: 'tiles', key: `${section?.kind.key ?? 'all'}:${i}`, height: TILE_ROW_H, section, items: items.slice(i, i + 2) });
  }
  return rows;
}

export function shelfRows<K extends KeepsakeLike>(sections: readonly ShelfSection<K>[]): ShelfRow<K>[] {
  return sections.flatMap((section): ShelfRow<K>[] => [
    { type: 'header', key: `${section.kind.key}:header`, height: HEADER_H, section },
    ...tileRows(section.items, section),
  ]);
}

/** "3 doodles" is written with the plural label; a single one has its own wording. */
export const sectionLabel = (s: Pick<ShelfSection<KeepsakeLike>, 'kind' | 'total'>) => (s.total === 1 ? s.kind.one : s.kind.plural);

/** A sticker keeps its tilt for ever: −6 to 6 degrees out of its own timestamp. */
export const stickerAngle = (at: number): number => (Math.abs(Math.trunc(at)) % 13) - 6;

export interface TitleGroups<K> { mine: K[]; theirs: K[]; shared: K[] }

export function titlesByHolder<K extends KeepsakeLike>(keepsakes: readonly K[], meId: MemberId, partnerId: MemberId | null): TitleGroups<K> {
  const out: TitleGroups<K> = { mine: [], theirs: [], shared: [] };
  for (const k of keepsakes.filter((x) => x.kind === 'title').sort(newestFirst)) {
    const only = k.by.length === 1 ? k.by[0] : null;
    if (only === meId) out.mine.push(k);
    else if (only !== null && only === partnerId) out.theirs.push(k);
    else out.shared.push(k);
  }
  return out;
}

/** Kinds whose title is something the two made, never the text of an answer. */
const NAMEABLE = new Set(['doodle', 'book', 'reading', 'collage', 'ending', 'glyph', 'night', 'title']);
export const FEED_TITLE_MAX = 40;

export function feedTextFor(k: Pick<KeepsakeLike, 'kind' | 'title'>): string {
  const chars = Array.from(k.title.trim());
  if (!NAMEABLE.has(k.kind) || chars.length === 0) return FEED.generic;
  return FEED.titled(chars.length > FEED_TITLE_MAX ? `${chars.slice(0, FEED_TITLE_MAX - 1).join('').trimEnd()}…` : chars.join(''));
}
