// Reading stored documents defensively: a half-written or older document must never break a screen. Pure.
import type { Doc } from '@/core/sdk';
import type { CareDoc, CareItem, DayMark, ItemCard, ItemDoc, MemberId, MemberState, MineState, NightDoc, PearlDoc, RaftSettings, WeekDoc } from '../types';
import { isLocalDay } from './dates';
import { isCareKind, isShareLevel } from './share';

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** The readable data of a document, or undefined when it is missing or sealed. */
export function dataOf<T>(doc: Doc<T> | undefined): T | undefined {
  return doc && !doc.locked && isObj(doc.data) ? doc.data : undefined;
}

export function toEntry(doc: Doc<CareDoc>): CareDoc | null {
  const d = dataOf(doc);
  if (!d || typeof d.by !== 'string' || !isCareKind(d.kind) || !isLocalDay(d.day) || !isShareLevel(d.share)) return null;
  const g: Loose = isObj(d.g) ? d.g : {};
  return { ...d, id: doc.id, at: num(d.at, doc.createdAt), warmth: num(d.warmth), g: { w: num(g.w), o: num(g.o), s: num(g.s), ...(typeof g.k === 'string' ? { k: g.k } : {}) } };
}

export function toMark(doc: Doc<DayMark>): DayMark | null {
  const d = dataOf(doc);
  if (!d || typeof d.by !== 'string' || !isLocalDay(d.day)) return null;
  return { ...d, n: Math.max(0, num(d.n)) };
}

export function toItem(doc: Doc<CareItem>): CareItem | null {
  const d = dataOf(doc);
  if (!d || typeof d.owner !== 'string' || typeof d.title !== 'string' || !isObj(d.schedule) || !isCareKind(d.kind)) return null;
  const { seats, ...item } = d as ItemDoc;
  return { ...item, id: doc.id, createdAt: num(d.createdAt, doc.createdAt), ...(d.owner === 'raft' ? seated(item, seats) : {}) };
}

/** Who has a shared item now: the list it was made with, overlaid with each member's own seat. */
function seated(item: CareItem, seats: ItemDoc['seats']): Pick<CareItem, 'acceptedBy' | 'archivedAt'> {
  const own = Object.entries(isObj(seats) ? seats : {}).filter(([, s]) => isObj(s));
  const made = Array.isArray(item.acceptedBy) ? item.acceptedBy : [];
  const acceptedBy = [...made.filter((id) => !own.some(([m, s]) => m === id && !s.in)), ...own.filter(([m, s]) => s.in && !made.includes(m)).map(([m]) => m)];
  const away = own.flatMap(([, s]) => (!s.in && typeof s.away === 'number' ? [s.away] : []));
  const archivedAt = item.archivedAt ?? (acceptedBy.length === 0 && away.length > 0 ? Math.max(...away) : undefined);
  return { acceptedBy, ...(archivedAt === undefined ? {} : { archivedAt }) };
}

/** The card of a shown item (spec 4.9). */
export function cardOf(item: ItemCard): ItemCard {
  return {
    owner: item.owner, title: item.title, icon: item.icon, module: item.module,
    ...(item.archivedAt === undefined ? {} : { archivedAt: item.archivedAt }), ...(item.prevIds?.length ? { prevIds: item.prevIds } : {}),
  };
}
/** My partner's shown item as my phone knows it: read only, and only what its card says. */
const shownItem = (card: ItemCard, id: string, createdAt: number): CareItem =>
  ({ ...cardOf(card), id, createdAt, mode: 'mine-flagged', kind: 'goal', schedule: { kind: 'anytime' }, share: 'full' });

export function toCard(doc: Doc<ItemCard>): CareItem | null {
  const d = dataOf(doc);
  if (!d || typeof d.owner !== 'string' || typeof d.title !== 'string' || typeof d.module !== 'string') return null;
  return shownItem({ ...d, icon: typeof d.icon === 'string' ? d.icon : '', prevIds: Array.isArray(d.prevIds) ? d.prevIds : undefined }, doc.id, doc.createdAt);
}
/**
 * Everything I may see: my own and the raft's items whole, my partner's only as cards. Versions before the cards kept a
 * shown goal as one shared document; until its owner's phone has tidied it (settle), no more is read from it than a card.
 */
export function visibleItems(items: readonly CareItem[], cards: readonly CareItem[], me: MemberId | undefined): CareItem[] {
  const own = items.map((i) => (i.owner === 'raft' || i.owner === me ? i : shownItem(i, i.id, i.createdAt)));
  const known = new Set(own.map((i) => i.id));
  return [...own, ...cards.filter((c) => c.owner !== me && !known.has(c.id))];
}

export function toNight(doc: Doc<NightDoc>): NightDoc | null {
  const d = dataOf(doc);
  if (!d) return null;
  return { ...d, night: isLocalDay(d.night) ? d.night : doc.id, holds: isObj(d.holds) ? d.holds : {} };
}

export function toMember(d: MemberState | undefined): MemberState {
  return { ...(d ?? {}), warmth: num(d?.warmth), rests: Array.isArray(d?.rests) ? d.rests : [] };
}
export const toMine = (d: MineState | undefined): MineState => d ?? {};
export const toSettings = (d: RaftSettings | undefined): RaftSettings => d ?? {};
export function toWeek(d: Partial<WeekDoc> | undefined): Partial<WeekDoc> & { sparkle: number; paid: WeekDoc['paid'] } {
  return { ...(d ?? {}), sparkle: num(d?.sparkle), paid: isObj(d?.paid) ? d.paid : {} };
}
export function toPearl(d: PearlDoc | undefined): PearlDoc | undefined {
  return d ? { ...d, waiting: d.waiting ?? null, made: num(d.made), stepped: isObj(d.stepped) ? d.stepped : {} } : undefined;
}

/**
 * A JSON merge patch that turns `cur` into `next` for exactly the keys of `next` (undefined = remove). Nested
 * plain objects are diffed too, so replacing a schedule does not leave old keys behind.
 */
export function patchTo(cur: Loose | undefined, next: Loose): Loose {
  const out: Loose = {};
  for (const [key, value] of Object.entries(next)) {
    const had = cur?.[key];
    if (value === undefined) {
      if (had !== undefined) out[key] = null;
    } else if (isObj(value) && isObj(had)) {
      const gone = Object.fromEntries(Object.keys(had).filter((k) => !(k in value)).map((k) => [k, undefined]));
      out[key] = patchTo(had, { ...gone, ...value });
    } else {
      out[key] = value;
    }
  }
  return out;
}
