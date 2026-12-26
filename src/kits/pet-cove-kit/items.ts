// Care items: goals, habits and shared holdfasts, and the merged Today view over them (spec 4.10).
import { useMemo } from 'react';
import { db, newId, now, useSession } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { link } from '@/core/nav';
import { day, notify, useToday as useDayKey } from '@/core/services';
import { isDone, logCareWith, onMyList, recentCare, sbsKey } from './care';
import { COLL, COVE } from './constants';
import { CARE_KIND_COPY, TODAY, fill } from './content/copy';
import { CoveError } from './errors';
import { useEngine, useLists, useMinute } from './hooks';
import { addMonths, isLocalDay, monthOf, partOfDay, wallClock } from './logic/dates';
import { countedDay } from './logic/due';
import { patchTo } from './logic/parse';
import { isCareKind, isRaftMode, itemIsPrivate, shareFor } from './logic/share';
import { pawFor, todayRows } from './logic/today';
import { crew, ensureCove, entriesIn, items, itemsIn, memberOf, report } from './store';
import type { CareItem, CareItemFilter, CareItemInput, CareResult, MemberId, Schedule, TodayRow } from './types';
import { lowTideOn } from './warmth';

const SCHEDULES: readonly Schedule['kind'][] = ['daily', 'weekdays', 'times-per-week', 'every-n-days', 'once', 'anytime'];
const invalid = (why: string): CoveError => new CoveError('invalid', why);
const whole = (v: unknown, lo: number, hi: number): boolean => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;

function checkSchedule(s: Schedule): void {
  if (!s || !SCHEDULES.includes(s.kind)) throw invalid('Unknown schedule');
  if (s.kind === 'weekdays' && (!Array.isArray(s.weekdays) || s.weekdays.length === 0 || !s.weekdays.every((d) => whole(d, 0, 6)))) throw invalid('Pick at least one weekday');
  if (s.kind === 'times-per-week' && !whole(s.times, 1, 7)) throw invalid('Times per week go from 1 to 7');
  if (s.kind === 'every-n-days' && !whole(s.n, 2, 30)) throw invalid('Every n days goes from 2 to 30');
  if (s.date !== undefined && !isLocalDay(s.date)) throw invalid('Not a calendar day');
  if (s.perDay !== undefined && !whole(s.perDay, 1, COVE.perDayMax)) throw invalid(`Times a day go from 1 to ${COVE.perDayMax}`);
}

const note = (v: string | undefined, max: number): string | undefined => {
  const t = (v ?? '').trim();
  return t ? [...t].slice(0, max).join('') : undefined;
};

/** Validate and normalise what a caller wants to store. */
function shape(input: CareItemInput, me: MemberId): Omit<CareItem, 'id' | 'createdAt'> {
  const title = (input.title ?? '').trim();
  if (!title || [...title].length > COVE.titleMax) throw invalid(`A title has 1 to ${COVE.titleMax} characters`);
  if (!isCareKind(input.kind)) throw invalid('Unknown care kind');
  if (typeof input.module !== 'string' || !input.module) throw invalid('An item needs the id of the module it belongs to');
  if (isRaftMode(input.mode) !== (input.owner === 'raft')) throw invalid('Shared modes belong to the raft, personal ones to a member');
  if (input.owner !== 'raft' && input.owner !== me) throw new CoveError('not-yours');
  checkSchedule(input.schedule);
  if (input.pausedUntil !== undefined && !isLocalDay(input.pausedUntil)) throw invalid('Not a calendar day');
  const mySize = input.per?.[me];
  if (mySize?.perDay !== undefined && !whole(mySize.perDay, 1, COVE.perDayMax)) throw invalid(`Times a day go from 1 to ${COVE.perDayMax}`);
  return {
    owner: input.owner, mode: input.mode, module: input.module, title,
    icon: note(input.icon, 8) ?? CARE_KIND_COPY[input.kind].icon,
    tiny: note(input.tiny, COVE.noteMax), anchor: note(input.anchor, COVE.noteMax), kind: input.kind, schedule: input.schedule,
    areaId: input.areaId, launch: input.launch, share: shareFor(input),
    pausedUntil: input.pausedUntil, archivedAt: input.archivedAt,
  };
}

const findItem = (id: string): CareItem | undefined => items().find((i) => i.id === id || i.prevIds?.includes(id));

/**
 * Create an item, or change one when `id` is given. A field passed as undefined is cleared. Personal items are
 * private documents unless shown to the partner; showing a private one needs the server (OfflineError).
 */
export async function saveCareItem(input: CareItemInput): Promise<CareItem> {
  await ensureCove();
  const { me } = crew();
  const next = shape(input, me.id);
  const before = input.id ? findItem(input.id) : undefined;
  if (input.id && !before) throw new CoveError('not-yours', 'There is no such item on this phone');
  if (before && !onMyList(before, me.id)) throw new CoveError('not-yours');
  const mySize = input.per?.[me.id];

  const joinsList = !next.archivedAt && (!before || before.archivedAt !== undefined);
  if (joinsList && items().filter((i) => onMyList(i, me.id) && !i.archivedAt).length >= COVE.itemsMax) {
    throw invalid(`A list holds at most ${COVE.itemsMax} items`);
  }

  if (!before) {
    const item: CareItem = {
      ...next, id: newId(), createdAt: now(),
      ...(next.owner === 'raft' ? { acceptedBy: [me.id], ...(mySize ? { per: { [me.id]: mySize } } : {}) } : {}),
    };
    await db.set(COLL.items, item.id, item as unknown as Json, { private: itemIsPrivate(item) });
    return item;
  }

  const raftFields = next.owner === 'raft'
    ? { acceptedBy: before.owner === 'raft' ? before.acceptedBy : [me.id], per: { ...before.per, ...(mySize ? { [me.id]: mySize } : {}) } }
    : { acceptedBy: undefined, per: undefined };
  const after: CareItem = { ...before, ...next, ...raftFields };

  if (!itemIsPrivate(before) && itemIsPrivate(after)) {
    if (before.owner === 'raft' && (before.acceptedBy ?? []).some((id) => id !== me.id)) throw invalid('Somebody else is growing this too');
    const moved: CareItem = { ...after, id: newId(), prevIds: [...(before.prevIds ?? []), before.id].slice(-10) };
    await db.batch([
      { op: 'del', coll: COLL.items, id: before.id },
      { op: 'set', coll: COLL.items, id: moved.id, data: moved as unknown as Json, opts: { private: true } },
    ]);
    return moved;
  }
  if (itemIsPrivate(before) && !itemIsPrivate(after)) await db.reveal(COLL.items, before.id);
  // Patch only what changed, and of `per` only my own size: my partner may be editing theirs right now.
  const patch = patchTo(before as unknown as Record<string, unknown>, {
    ...next,
    ...(next.owner === 'raft' ? { ...(before.owner === 'raft' ? {} : { acceptedBy: [me.id] }), ...(mySize ? { per: { [me.id]: mySize } } : {}) } : raftFields),
  } as unknown as Record<string, unknown>);
  if (mySize && isRecord(patch.per)) patch.per = { [me.id]: patchTo(before.per?.[me.id], { tiny: undefined, perDay: undefined, pausedUntil: undefined, ...mySize }) };
  // A caller hands back the whole item, so whatever it did not touch stays out of the way of the other phone. That
  // also keeps `archivedAt` out of the document when it only follows from who has the item (logic/parse.ts).
  for (const key of Object.keys(next)) if (same(before[key as keyof CareItem], next[key as keyof typeof next])) delete patch[key];
  if (before.owner !== next.owner) patch.seats = null;
  if (Object.keys(patch).length) await db.merge(COLL.items, before.id, patch);
  return after;
}
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

async function stepBack(id: string, archiveEmpty: boolean): Promise<void> {
  await ensureCove();
  const { me } = crew();
  const item = findItem(id);
  if (!item || !onMyList(item, me.id)) throw new CoveError('not-yours');
  if (item.owner !== 'raft') {
    await db.merge(COLL.items, item.id, { archivedAt: now() });
    return;
  }
  // Only my own seat: my partner may be joining or leaving in the same moment.
  await db.merge(COLL.items, item.id, { seats: { [me.id]: { in: false, away: archiveEmpty ? now() : null } } });
}
/** Put an item away. A shared one leaves only my list, and is archived once nobody has it. History stays. */
export const archiveCareItem = (id: string): Promise<void> => stepBack(id, true);
/** Take a shared item off my list without putting it away. */
export async function leaveCareItem(id: string): Promise<void> {
  await ensureCove();
  if (findItem(id)?.owner !== 'raft') throw new CoveError('not-yours', 'Only a shared item can be left');
  await stepBack(id, false);
}
/** Take a shared item onto my list. */
export async function joinCareItem(id: string): Promise<void> {
  await ensureCove();
  const { me } = crew();
  const item = findItem(id);
  if (!item || item.owner !== 'raft') throw new CoveError('not-yours');
  if (onMyList(item, me.id)) return;
  if (items().filter((i) => onMyList(i, me.id) && !i.archivedAt).length >= COVE.itemsMax) throw invalid(`A list holds at most ${COVE.itemsMax} items`);
  await db.merge(COLL.items, item.id, { seats: { [me.id]: { in: true, away: null } }, ...(item.archivedAt ? { archivedAt: null } : {}) });
}

/** Every item this phone can see: mine, shared ones, and those my partner shows me. Oldest first. */
export function useCareItems(filter?: CareItemFilter): CareItem[] {
  useEngine();
  const [list] = useLists([COLL.items]);
  const { owner, module, includeArchived } = filter ?? {};
  return useMemo(
    () => itemsIn(list)
      .filter((i) => (owner === undefined || i.owner === owner) && (module === undefined || i.module === module) && (includeArchived || !i.archivedAt))
      .sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1)),
    [list, owner, module, includeArchived],
  );
}

/** Tick an item. Rejects with CoveError 'not-yours' or 'done-for-today'. */
export async function completeCareItem(itemId: string, opts: { tiny?: boolean; minutes?: number } = {}): Promise<CareResult> {
  await ensureCove();
  const { me, partner } = crew();
  const item = findItem(itemId);
  if (!item || item.archivedAt || !onMyList(item, me.id)) throw new CoveError('not-yours');
  const t = now();
  const today = day.key(t);
  const paw = pawFor(item, recentCare(today), me.id, today, t);
  if (!paw && isDone(item, me.id, today)) throw new CoveError('done-for-today');

  const together = item.mode === 'side-by-side';
  const result = await logCareWith(
    { kind: item.kind, source: item.module, refId: item.id, tiny: opts.tiny, minutes: opts.minutes, together },
    paw ? { confirms: { id: paw.id, day: countedDay(paw) } } : {},
  );
  if (together && !paw && partner && (item.acceptedBy ?? []).includes(partner.id)) {
    void notify.partner({
      feature: item.module, kind: 'nudge', title: fill(TODAY.pawNudgeTitle, { title: item.title }),
      link: item.launch ?? link(item.module), key: sbsKey(result.entry.id),
    }).catch((error: unknown) => report('telling my partner', error));
  }
  return result;
}

/** One row per item on my list that is due today, done today, or on the "any time" shelf. */
export function useToday(opts?: { evenIfResting?: boolean }): TodayRow[] {
  useEngine();
  const today = useDayKey();
  const minute = useMinute();
  const month = monthOf(today);
  const [itemList, thisMonth, lastMonth, members] = useLists([COLL.items, COLL.care(month), COLL.care(addMonths(month, -1)), COLL.members]);
  const meId = useSession().me?.id;
  const evenIfResting = opts?.evenIfResting === true;
  return useMemo(() => {
    if (!meId) return [];
    return todayRows({
      items: itemsIn(itemList),
      entries: [...entriesIn(lastMonth), ...entriesIn(thisMonth)].filter((e) => e.by === meId || e.share === 'full'),
      me: meId, day: today, at: now(), part: partOfDay(wallClock(minute).hour),
      resting: !evenIfResting && lowTideOn(memberOf(meId), today),
    });
  }, [meId, itemList, thisMonth, lastMonth, members, today, minute, evenIfResting]);
}

