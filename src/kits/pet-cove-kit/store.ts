// The kit's view of the shared documents: who is signed in, what is loaded, and typed reads from the local cache.
import { db, session } from '@/core/sdk';
import type { Doc, Member } from '@/core/sdk';
import { day } from '@/core/services';
import { COLL } from './constants';
import { addMonths, monthOf } from './logic/dates';
import { dataOf, toCard, toEntry, toItem, toMark, toMember, toMine, toNight, toPearl, toSettings, toWeek, visibleItems } from './logic/parse';
import type {
  CareDoc, CareItem, DayMark, ItemCard, LocalDay, MemberId, MemberState, MineState, NightDoc, PearlDoc, RaftSettings, WeekDoc,
} from './types';

export interface Crew { me: Member; partner: Member | null; ids: MemberId[]; spaceId: string }

export function crewOrNull(): Crew | null {
  const s = session.get();
  if (!s.me || !s.space) return null;
  return { me: s.me, partner: s.partner, ids: s.partner ? [s.me.id, s.partner.id] : [s.me.id], spaceId: s.space.id };
}
export function crew(): Crew {
  const c = crewOrNull();
  if (!c) throw new Error('pet-cove-kit: nobody is signed in on this phone');
  return c;
}

export const markId = (d: LocalDay, by: MemberId): string => `${d}_${by}`;
export const BASE_COLLS = [COLL.members, COLL.mine, COLL.raft, COLL.days, COLL.weeks, COLL.nights, COLL.items, COLL.cards] as const;

/** True when the browser itself says there is no network (the SDK's own state is only visible to hooks). */
export const noNetwork = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;
export const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
/** The promise's value, or `fallback` when it takes longer than `ms`. Rejections still reject. */
export function within<T, F>(task: Promise<T>, ms: number, fallback: F): Promise<T | F> {
  if (ms <= 0) return Promise.resolve(fallback);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<F>((resolve) => { timer = setTimeout(() => resolve(fallback), ms); });
  return Promise.race([task, late]).finally(() => clearTimeout(timer));
}
/** A background step went wrong: later runs of the reconciler try again, so it is reported and not thrown. */
export function report(step: string, error: unknown): void {
  console.warn(`[pet-cove-kit] ${step} did not finish; it will be tried again`, error);
}

// ---- loading -------------------------------------------------------------------------------------------------

/** Resolves once a collection's local cache has been read. The server refresh carries on in the background. */
export function cached(coll: string): Promise<void> {
  const loading = db.load(coll).catch((error: unknown) => report(`loading ${coll}`, error));
  if (!db.isLoading(coll)) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const off = db.subscribe(coll, () => { if (!db.isLoading(coll)) done(); });
    const done = (): void => { off(); resolve(); };
    void loading.then(done);
  });
}

let ready: { key: string; task: Promise<void> } | null = null;

/** Everything `logCare` reads, from the local cache. A phone that has never seen this Raft asks the server first. */
export function ensureCove(): Promise<void> {
  const { me, spaceId } = crew();
  const month = monthOf(day.today());
  const key = `${spaceId}|${me.id}|${month}`;
  if (ready?.key === key) return ready.task;
  const colls = [...BASE_COLLS, COLL.care(month), COLL.care(addMonths(month, -1))];
  const task = (async () => {
    await Promise.all(colls.map(cached));
    // Nothing cached about me: a new Raft or a new device. Give the server a moment, so a second phone of mine
    // does not count today's care from zero.
    if (!db.get(COLL.members, me.id) && !noNetwork()) await within(Promise.all(colls.map((c) => db.load(c))), 2500, null);
  })();
  ready = { key, task };
  task.catch(() => { if (ready?.task === task) ready = null; });
  return task;
}

// ---- typed reads ---------------------------------------------------------------------------------------------

/** Parse a cached list once per change: `db.list` keeps its identity until the collection changes. */
function parsed<D, T>(parse: (doc: Doc<D>) => T | null): (list: Doc<D>[]) => T[] {
  const seen = new WeakMap<Doc<D>[], T[]>();
  return (list) => {
    let out = seen.get(list);
    if (!out) {
      out = list.flatMap((doc) => { const v = parse(doc); return v === null ? [] : [v]; });
      seen.set(list, out);
    }
    return out;
  };
}
export const entriesIn = parsed<CareDoc, CareDoc>(toEntry);
export const marksIn = parsed<DayMark, DayMark>(toMark);
export const itemsIn = parsed<CareItem, CareItem>(toItem);
export const cardsIn = parsed<ItemCard, CareItem>(toCard);
export const nightsIn = parsed<NightDoc, NightDoc>(toNight);

export const careOf = (month: string): CareDoc[] => entriesIn(db.list<CareDoc>(COLL.care(month)));
export const entriesOn = (d: LocalDay): CareDoc[] => careOf(monthOf(d)).filter((e) => e.day === d);
export const marks = (): DayMark[] => marksIn(db.list<DayMark>(COLL.days));
/** Every item document on this phone. Something of my partner's is in here only until `settle` on their phone has tidied it. */
export const items = (): CareItem[] => itemsIn(db.list<CareItem>(COLL.items));
/** Everything this phone may show, my partner's shown goals as their cards. */
export const shownItems = (me: MemberId): CareItem[] => visibleItems(items(), cardsIn(db.list<ItemCard>(COLL.cards)), me);
export const nights = (): NightDoc[] => nightsIn(db.list<NightDoc>(COLL.nights));

export function markOf(d: LocalDay, by: MemberId): DayMark | undefined {
  const doc = db.get<DayMark>(COLL.days, markId(d, by));
  return doc ? (toMark(doc) ?? undefined) : undefined;
}
export function nightOf(night: LocalDay): NightDoc | undefined {
  const doc = db.get<NightDoc>(COLL.nights, night);
  return doc ? (toNight(doc) ?? undefined) : undefined;
}
export const memberOf = (id: MemberId): MemberState => toMember(dataOf(db.get<MemberState>(COLL.members, id)));
export const mineOf = (id: MemberId): MineState => toMine(dataOf(db.get<MineState>(COLL.mine, id)));
export const settingsDoc = (): RaftSettings => toSettings(dataOf(db.get<RaftSettings>(COLL.raft, 'settings')));
export const pearlDoc = (): PearlDoc | undefined => toPearl(dataOf(db.get<PearlDoc>(COLL.raft, 'pearl')));
export const weekDoc = (week: string): ReturnType<typeof toWeek> | undefined => {
  const d = dataOf(db.get<WeekDoc>(COLL.weeks, week));
  return d ? toWeek(d) : undefined;
};

/** Merge into my private document (created privately on the first write). */
export async function patchMine(patch: Record<string, unknown>): Promise<void> {
  await db.merge(COLL.mine, crew().me.id, patch, { private: true });
}
/** Merge into my shared member document. */
export async function patchMember(patch: Record<string, unknown>): Promise<void> {
  await db.merge(COLL.members, crew().me.id, patch);
}

// ---- facts only a mounted component can read ----------------------------------------------------------------

/** My otter, as last seen by a mounted component (the otter kit offers hooks only). */
const seenOtter: { memberId?: MemberId; name?: string; tideDays?: number } = {};
export function rememberOtter(memberId: MemberId, name: string | undefined, tideDays: number | undefined): void {
  Object.assign(seenOtter, { memberId, name, tideDays });
}
export function myOtterName(): string {
  const { me } = crew();
  return (seenOtter.memberId === me.id && seenOtter.name) || me.name;
}
export const knownTideDays = (): number | undefined => (seenOtter.memberId === crewOrNull()?.me.id ? seenOtter.tideDays : undefined);
