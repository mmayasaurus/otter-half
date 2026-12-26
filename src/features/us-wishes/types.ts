// Documents of this module (spec section 5) and a validator for each. A validator answers null for a document that
// misses its title or author, and drops any optional field of the wrong shape, so a stray partial never breaks a list.
import { isLocalDay } from '@/kits/us-plan-kit';
import type { LocalDay, MemberId } from '@/kits/us-common-kit';

export type { LocalDay, MemberId };

export const CATEGORIES = ['places', 'food', 'skills', 'home', 'adventures', 'tiny-joys'] as const;
export type DreamCategory = (typeof CATEGORIES)[number];
export const BANDS = ['small', 'treat', 'splurge', 'dreamy'] as const;
export type PriceBand = (typeof BANDS)[number];
export const STATUSES = ['idea', 'got', 'wrapped', 'given'] as const;
export type StashStatus = (typeof STATUSES)[number];

export interface DreamSide { line?: string; photo?: string }
export interface DreamDone {
  day: LocalDay;
  marks: Record<MemberId, number>;
  sides?: Record<MemberId, DreamSide>;
}
export interface Dream {
  v: 1;
  title: string;
  why?: string;
  cat: DreamCategory;
  pos: string;
  by: MemberId;
  createdAt: number;
  editedAt?: number;
  wants: Record<MemberId, number>;
  sentAt?: number;
  done?: DreamDone;
  deletedAt?: number;
  deletedBy?: MemberId;
}
export interface Wish {
  v: 1;
  by: MemberId;
  title: string;
  note?: string;
  band?: PriceBand;
  where?: string;
  pos: string;
  createdAt: number;
  editedAt?: number;
  hintAt?: number;
  got?: { at: number; how: 'self' | 'gift'; giftId?: string };
  deletedAt?: number;
  deletedBy?: MemberId;
}
export interface GiftCard {
  v: 1;
  by: MemberId;
  day: LocalDay;
  title: string;
  thought?: string;
  occasion?: { title: string; emoji?: string };
  photo?: string;
  shownAt: number;
  editedAt?: number;
  deletedAt?: number;
  deletedBy?: MemberId;
}
export interface Occ { dateId: string; day: LocalDay; title: string; emoji?: string }
export interface StashItem {
  v: 1;
  by: MemberId;
  title: string;
  notes?: string;
  thought?: string;
  status: StashStatus;
  occ?: Occ;
  budget?: { minor: number; cur: string };
  wishId?: string;
  givenDay?: LocalDay;
  shownAt?: number;
  createdAt: number;
  editedAt?: number;
  deletedAt?: number;
}
export interface OnIt { v: 1; by: MemberId; title: string; at: number; stashId?: string }

/** A valid document with what a list needs around it. */
export interface Row<T> { id: string; data: T; pending: boolean }

type Raw = Record<string, unknown>;
const raw = (v: unknown): Raw | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : null);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() !== '' ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const day = (v: unknown): LocalDay | undefined => (typeof v === 'string' && isLocalDay(v) ? v : undefined);
const oneOf = <T extends string>(all: readonly T[], v: unknown): T | undefined => all.find((x) => x === v);
/** Leaves out keys without a value, so `'why' in dream` means there is one. */
function tidy<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}
function times(v: unknown): Record<MemberId, number> {
  const out: Record<MemberId, number> = {};
  for (const [id, at] of Object.entries(raw(v) ?? {})) {
    const t = num(at);
    if (t !== undefined) out[id] = t;
  }
  return out;
}

function parseDone(v: unknown): DreamDone | undefined {
  const d = raw(v);
  const on = d && day(d.day);
  if (!d || !on) return undefined;
  const marks = times(d.marks);
  if (Object.keys(marks).length === 0) return undefined;
  const sides: Record<MemberId, DreamSide> = {};
  for (const [id, side] of Object.entries(raw(d.sides) ?? {})) {
    const s = raw(side);
    if (s && marks[id] !== undefined) sides[id] = tidy({ line: str(s.line), photo: str(s.photo) });
  }
  return { day: on, marks, sides };
}

export function parseDream(v: unknown): Dream | null {
  const d = raw(v);
  const title = d && str(d.title);
  const by = d && str(d.by);
  if (!d || !title || !by) return null;
  return tidy<Dream>({
    v: 1, title, by, why: str(d.why), cat: oneOf(CATEGORIES, d.cat) ?? 'adventures', pos: str(d.pos) ?? '', createdAt: num(d.createdAt) ?? 0,
    editedAt: num(d.editedAt), wants: times(d.wants), sentAt: num(d.sentAt), done: parseDone(d.done), deletedAt: num(d.deletedAt), deletedBy: str(d.deletedBy),
  });
}

export function parseWish(v: unknown): Wish | null {
  const d = raw(v);
  const title = d && str(d.title);
  const by = d && str(d.by);
  if (!d || !title || !by) return null;
  const got = raw(d.got);
  const gotAt = got && num(got.at);
  return tidy<Wish>({
    v: 1, title, by, note: str(d.note), band: oneOf(BANDS, d.band), where: str(d.where), pos: str(d.pos) ?? '', createdAt: num(d.createdAt) ?? 0,
    editedAt: num(d.editedAt), hintAt: num(d.hintAt),
    got: got && gotAt != null ? tidy({ at: gotAt, how: got.how === 'gift' ? 'gift' as const : 'self' as const, giftId: str(got.giftId) }) : undefined,
    deletedAt: num(d.deletedAt), deletedBy: str(d.deletedBy),
  });
}

export function parseGift(v: unknown): GiftCard | null {
  const d = raw(v);
  const title = d && str(d.title);
  const by = d && str(d.by);
  const on = d && day(d.day);
  if (!d || !title || !by || !on) return null;
  const occ = raw(d.occasion);
  const occTitle = occ && str(occ.title);
  return tidy<GiftCard>({
    v: 1, title, by, day: on, thought: str(d.thought), occasion: occ && occTitle ? tidy({ title: occTitle, emoji: str(occ.emoji) }) : undefined,
    photo: str(d.photo), shownAt: num(d.shownAt) ?? 0, editedAt: num(d.editedAt), deletedAt: num(d.deletedAt), deletedBy: str(d.deletedBy),
  });
}

export function parseStash(v: unknown): StashItem | null {
  const d = raw(v);
  const title = d && str(d.title);
  const by = d && str(d.by);
  if (!d || !title || !by) return null;
  const occ = raw(d.occ);
  const [dateId, occDay, occTitle] = occ ? [str(occ.dateId), day(occ.day), str(occ.title)] : [];
  const budget = raw(d.budget);
  const [minor, cur] = budget ? [num(budget.minor), str(budget.cur)] : [];
  return tidy<StashItem>({
    v: 1, title, by, notes: str(d.notes), thought: str(d.thought), status: oneOf(STATUSES, d.status) ?? 'idea',
    occ: occ && dateId && occDay && occTitle ? tidy({ dateId, day: occDay, title: occTitle, emoji: str(occ.emoji) }) : undefined,
    budget: minor !== undefined && cur ? { minor, cur } : undefined, wishId: str(d.wishId), givenDay: day(d.givenDay), shownAt: num(d.shownAt),
    createdAt: num(d.createdAt) ?? 0, editedAt: num(d.editedAt), deletedAt: num(d.deletedAt),
  });
}

export function parseOnIt(v: unknown): OnIt | null {
  const d = raw(v);
  const title = d && str(d.title);
  const by = d && str(d.by);
  if (!d || !title || !by) return null;
  return tidy<OnIt>({ v: 1, title, by, at: num(d.at) ?? 0, stashId: str(d.stashId) });
}

/** The valid documents of a collection, live and removed alike. */
export function rowsOf<T>(docs: readonly { id: string; data: unknown; pending: boolean }[], parse: (v: unknown) => T | null): Row<T>[] {
  return docs.flatMap((d) => {
    const data = parse(d.data);
    return data ? [{ id: d.id, data, pending: d.pending }] : [];
  });
}
