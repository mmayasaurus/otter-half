// The care log: one call turns "I looked after myself" into everything the couple feels (spec 4.1, 4.9, 4.15).
import { useMemo } from 'react';
import { db, newId, now, useSession } from '@/core/sdk';
import type { BatchOp, Json } from '@/core/sdk';
import { activity, day, notify, rewards, useToday as useDayKey } from '@/core/services';
import type { GrantReceipt } from '@/core/services';
import { STAGES, setGrowth } from '@/kits/pet-otter-kit';
import { COLL, COVE, KIT_ID } from './constants';
import { CARE_KIND_COPY, REWARD_REASON, TODAY, fill } from './content/copy';
import { CoveError } from './errors';
import { useEngine, useLists } from './hooks';
import { addMonths, monthOf, monthsBetween, weekOf } from './logic/dates';
import { entriesFor, targetOf } from './logic/due';
import { pearlStep } from './logic/pearlMath';
import { categoryOf, isCareKind, isShareLevel, shareFor } from './logic/share';
import { bankWarmth, clampWarmth, computeWarmth } from './logic/warmthMath';
import { settlePearl, withdrawPearl } from './pearl';
import { payTier, poolOf } from './pool';
import { settle } from './settle';
import { shareDefaultOf } from './share';
import {
  careOf, crew, cached, ensureCove, entriesIn, entriesOn, items, markId, markOf, memberOf, mineOf, noNetwork,
  patchMine, pearlDoc, report, weekDoc, within,
} from './store';
import { tideDaysOf } from './tides';
import type {
  CareDoc, CareEntry, CareItem, CareKind, CareResult, LocalDay, LogCareInput, MemberId, PearlOutcome, ServerTime,
  ShareLevel,
} from './types';
import { isGentleDay } from './warmth';

export const RAFT_UP_REF = 'raft-up';
export const SQUEEZE_REF = 'squeeze';

/** The daily repeat rule counts by this key. By kind on purpose: see spec 4.2 and the README. */
export const repeatKey = (e: { kind: CareKind }): string => e.kind;

const clip = (text: string | undefined): string | undefined => {
  const t = typeof text === 'string' ? text.trim() : '';
  return t ? [...t].slice(0, COVE.labelMax).join('') : undefined;
};
/** One key per entry for its reward and its feed line. An entry that changed its id keeps paying under the first. */
const rewardKey = (id: string): string => `${KIT_ID}:care:${id}`;
/** A CareEntry without the engine's own bookkeeping. */
export function publicEntry(doc: CareDoc): CareEntry {
  const { g: _g, ...entry } = doc;
  return entry;
}

export const onMyList = (item: CareItem, me: MemberId): boolean =>
  item.owner === 'raft' ? (item.acceptedBy ?? []).includes(me) : item.owner === me;

/** The entries of a day that count toward an item for me: both of ours for 'either' and 'side-by-side'. */
export function countingOn(item: CareItem, me: MemberId, d: LocalDay): CareDoc[] {
  const both = item.mode === 'either' || item.mode === 'side-by-side';
  return entriesFor(item, entriesOn(d)).filter((e) => both || e.by === me) as CareDoc[];
}

export interface LogExtra {
  /** side-by-side: the partner entry this one adds a paw to. Skips the daily target check */
  confirms?: string;
}

/** `logCare` plus the options only the kit's own flows use. */
export async function logCareWith(input: LogCareInput, extra: LogExtra = {}): Promise<CareResult> {
  if (!input || !isCareKind(input.kind)) throw new CoveError('invalid', `Unknown care kind "${String(input?.kind)}"`);
  if (typeof input.source !== 'string' || !input.source) throw new CoveError('invalid', 'logCare needs the id of the module it comes from');
  if (input.share !== undefined && !isShareLevel(input.share)) throw new CoveError('invalid', `Unknown share level "${String(input.share)}"`);
  if (input.minutes !== undefined && (!Number.isFinite(input.minutes) || input.minutes < 0)) throw new CoveError('invalid', 'minutes must be 0 or more');
  await ensureCove();

  // From here to the batch nothing awaits: two quick taps can never read the same "today so far".
  const { me } = crew();
  const t = now();
  const D = day.key(t);
  const W = weekOf(D);
  const { kind } = input;
  const minutes = input.minutes === undefined ? undefined : Math.min(COVE.minutesMax, input.minutes);

  const item = input.refId ? items().find((i) => (i.id === input.refId || i.prevIds?.includes(input.refId as string)) && onMyList(i, me.id)) : undefined;
  if (item && !extra.confirms && item.schedule.kind !== 'anytime' && countingOn(item, me.id, D).length >= targetOf(item, me.id)) {
    throw new CoveError('done-for-today');
  }
  const share: ShareLevel = item ? shareFor(item) : (input.share ?? shareDefaultOf(me.id, categoryOf(kind)));
  const label = clip(input.label ?? item?.title);

  const mineToday = entriesOn(D).filter((e) => e.by === me.id);
  const nToday = mineToday.length;
  const firstOfDay = nToday === 0;
  const sameKindBefore = mineToday.filter((e) => repeatKey(e) === repeatKey({ kind })).length;

  const gentle = isGentleDay(me.id, D, t);
  const warmth = computeWarmth({ minutes, gentle, sameKindBefore });
  const state = memberOf(me.id);
  const have = clampWarmth(state.warmth);
  const { add, overflow } = bankWarmth(have, warmth);

  const rewarded = nToday < COVE.rewardedEntriesPerDay;
  const wantShells = rewarded ? COVE.shellsPerCare : 0;
  const wantXp = (rewarded ? COVE.xpPerCare : 0) + (firstOfDay ? COVE.xpFirstOfDay : 0);
  let room = rewards.remaining(KIT_ID);
  /** Shells we expect to be paid, given what is left of today's cap. */
  const expect = (n: number): number => { const got = Math.min(n, Math.max(0, room)); room -= got; return got; };
  const careShells = expect(wantShells);

  const entry: CareEntry = {
    id: newId(), by: me.id, kind, source: input.source, at: t, day: D, warmth, share,
    ...(input.refId ? { refId: item?.id ?? input.refId } : {}),
    ...(label && share !== 'sky' ? { label } : {}),
    ...(minutes !== undefined ? { minutes } : {}),
    ...(input.tiny ? { tiny: true } : {}),
    ...(input.together ? { together: true } : {}),
    ...(extra.confirms ? { confirms: extra.confirms } : {}),
  };
  const { id, ...stored } = entry;
  const mark = markOf(D, me.id);
  const owesStep = firstOfDay && !mark?.p;
  const step = owesStep ? pearlStep(pearlDoc(), me.id, D, t) : undefined;
  const poolBefore = poolOf(W, D);

  const care = COLL.care(monthOf(D));
  const ops: BatchOp[] = [
    { op: 'set', coll: care, id, data: { ...stored, id, g: { w: add, o: overflow, s: careShells } } as unknown as Json, opts: share === 'me' ? { private: true } : undefined },
    {
      op: 'merge', coll: COLL.days, id: markId(D, me.id),
      patch: { by: me.id, day: D, ...(mark?.first ? {} : { first: t }), ...(owesStep ? { p: 'pending' } : {}) },
    },
    { op: 'inc', coll: COLL.days, id: markId(D, me.id), field: 'n', by: 1 },
  ];
  // Written as "to the new value", which also heals a stored number outside 0..90 (two of my devices offline).
  const delta = have + add - state.warmth;
  if (delta !== 0) ops.push({ op: 'inc', coll: COLL.members, id: me.id, field: 'warmth', by: delta });
  if (overflow > 0) ops.push({ op: 'inc', coll: COLL.weeks, id: W, field: 'sparkle', by: overflow });
  if ((state.asleepUntil ?? 0) > t && input.refId !== RAFT_UP_REF) {
    ops.push({ op: 'merge', coll: COLL.members, id: me.id, patch: { asleepUntil: null } });
  }
  await db.batch(ops);

  const poolAfter = poolOf(W, D);
  const tierReached = poolAfter.reached > poolBefore.reached ? (poolAfter.reached as 1 | 2 | 3) : undefined;

  // ---- everything below either is local or carries on in the background -------------------------------------
  const totals = { shells: careShells, pearls: 0, bondXp: wantXp };
  const grants: Promise<unknown>[] = [];
  // The care toast tells these amounts, so the shell must not say them again. A Raft Up has no care toast.
  const quiet = input.refId !== RAFT_UP_REF;
  /** Report the expected amounts, corrected by the receipt if it arrives in time. */
  const count = (task: Promise<GrantReceipt>, nominalShells: number, done?: (r: GrantReceipt) => void): void => {
    grants.push(task.then((r) => {
      totals.shells += r.shells - nominalShells;
      done?.(r);
    }).catch((error: unknown) => report('a reward', error)));
  };
  if (wantShells || wantXp) {
    count(rewards.grant({ feature: KIT_ID, reason: REWARD_REASON.care, shells: wantShells, xp: wantXp, key: rewardKey(id), quiet }), careShells, (r) => {
      // Keep the sidecar honest for undo: the caps may have paid less than expected.
      if (r.shells !== careShells && db.get(care, id)) {
        void db.merge(care, id, { g: { s: r.shells } }).catch((error: unknown) => report('the reward note', error));
      }
    });
  }
  if (tierReached) {
    const tier = COVE.poolTierRewards[tierReached - 1];
    const shells = expect(tier.shells);
    totals.shells += shells;
    totals.pearls += tier.pearls;
    totals.bondXp += tier.xp;
    count(payTier(W, tierReached, quiet), shells);
  }
  if (step) {
    if (step.outcome === 'completed') {
      totals.pearls += 1;
      totals.bondXp += step.sameDay ? COVE.pearlPairXpSameDay : COVE.pearlPairXp;
    } else if (step.outcome === 'spare') totals.shells += expect(COVE.spareHalfShells);
    void settlePearl(D, step.outcome, quiet);
  }

  let stageUp: CareResult['stageUp'];
  if (firstOfDay) {
    try {
      const growing = setGrowth(me.id, tideDaysOf(me.id));
      growing.catch((error: unknown) => report('growth', error)); // also when nobody waits for it any more
      const grown = noNetwork() ? null : await within(growing, 800, null);
      if (grown?.stageChanged) stageUp = grown.stage;
    } catch {
      // reported above; the reconciler tries again
    }
  }
  if (item?.schedule.kind === 'once') await noteOnce(item, D);
  if (extra.confirms) void notify.clear(`${KIT_ID}:sbs:${extra.confirms}`).catch((error: unknown) => report('clearing a nudge', error));
  if (share === 'full' && !item?.archivedAt) void postCare(entry, label ?? CARE_KIND_COPY[kind].label).catch((error: unknown) => report('the feed line', error));

  if (!noNetwork()) await within(Promise.all(grants), COVE.rewardWaitMs, null);
  void settle();

  return {
    entry,
    warmthGained: warmth,
    warmthNow: have + add,
    overflow,
    shells: totals.shells,
    pearls: totals.pearls,
    bondXp: totals.bondXp,
    firstOfDay,
    pearlHalf: outcomeShown(step?.outcome),
    tidePool: { drops: nToday < COVE.dropsPerDay ? 1 : 0, level: poolAfter.level, ...(tierReached ? { tierReached } : {}) },
    ...(stageUp && STAGES.some((s) => s.id === stageUp) ? { stageUp } : {}),
    ripplesDone: [],
    gentle: gentle && warmth > COVE.warmthRepeat,
    undoUntil: input.refId === RAFT_UP_REF ? t : t + COVE.undoMs,
  };
}

const outcomeShown = (o: PearlOutcome | undefined): CareResult['pearlHalf'] => (o === 'set' || o === 'completed' ? o : 'none');

/** A 'once' item remembers its day, so it stays done when its entry is months away and not loaded. */
async function noteOnce(item: CareItem, d: LocalDay | null): Promise<void> {
  await db.merge(COLL.items, item.id, { doneOn: d });
}

async function postCare(entry: CareEntry, label: string): Promise<void> {
  const mine = mineOf(entry.by);
  if (mine.feedOptIn?.[categoryOf(entry.kind)] !== true) return;
  const sent = mine.feedPosts?.day === entry.day ? mine.feedPosts.n : 0;
  if (sent >= COVE.feedPerDay) return;
  await patchMine({ feedPosts: { day: entry.day, n: sent + 1 } });
  await activity.post({ feature: entry.source, text: fill(TODAY.feedTended, { label }), key: rewardKey(entry.id) });
}

/** Take an entry's line out of the feed, if it ever had one. */
function unpost(entry: CareDoc): void {
  void activity.remove(rewardKey(entry.id)).catch((error: unknown) => report('removing the feed line', error));
}

/**
 * Report "I looked after myself". The one source of Warmth, tide days, Pearl halves and Tide Pool drops.
 * Optimistic: works offline. Rejects with CoveError 'invalid' or 'done-for-today' (a care item at its target).
 */
export const logCare = (input: LogCareInput): Promise<CareResult> => logCareWith(input);

/** My entry with this id, from this or last month. */
function findMine(entryId: string, me: MemberId): CareDoc | undefined {
  const month = monthOf(day.today());
  return [month, addMonths(month, -1)].flatMap(careOf).find((e) => e.id === entryId && e.by === me);
}

/** Take back one of my entries within 10 minutes. False when it is too late, not mine, or already gone. */
export async function undoCare(entryId: string): Promise<boolean> {
  await ensureCove();
  const { me } = crew();
  const entry = findMine(entryId, me.id);
  if (!entry || entry.refId === RAFT_UP_REF || now() - entry.at >= COVE.undoMs) return false;

  const mark = markOf(entry.day, me.id);
  const stored = memberOf(me.id).warmth;
  const back = Math.min(entry.g.w, clampWarmth(stored));
  const week = weekOf(entry.day);
  const sparkle = Math.min(entry.g.o, weekDoc(week)?.sparkle ?? 0);
  const ops: BatchOp[] = [{ op: 'del', coll: COLL.care(monthOf(entry.day)), id: entry.id }];
  if (mark && mark.n >= 1) ops.push({ op: 'inc', coll: COLL.days, id: markId(entry.day, me.id), field: 'n', by: -1 });
  if (back > 0) ops.push({ op: 'inc', coll: COLL.members, id: me.id, field: 'warmth', by: -back });
  if (sparkle > 0) ops.push({ op: 'inc', coll: COLL.weeks, id: week, field: 'sparkle', by: -sparkle });
  const item = entry.refId ? items().find((i) => i.id === entry.refId) : undefined;
  if (item?.schedule.kind === 'once' && item.doneOn) ops.push({ op: 'merge', coll: COLL.items, id: item.id, patch: { doneOn: null } });
  await db.batch(ops);

  // Best effort by design: never more than is still in the purse, and it needs a connection.
  void rewards.revoke(rewardKey(entry.g.k ?? entry.id)).catch((error: unknown) => report('returning Shells', error));
  if (entry.share === 'full') unpost(entry);
  if (entry.together && !entry.confirms) void notify.clear(`${KIT_ID}:sbs:${entry.id}`).catch((error: unknown) => report('clearing a nudge', error));
  void withdrawPearl(entry.day).catch((error: unknown) => report('taking the Pearl half back', error));
  return true;
}

/**
 * Change who can see one of my entries. Opening a private entry needs the server (OfflineError); making a shown
 * one private removes it from my partner's phone and gives it a new id.
 */
export async function setCareShare(entryId: string, level: ShareLevel, label?: string): Promise<void> {
  if (!isShareLevel(level)) throw new CoveError('invalid');
  await ensureCove();
  const { me } = crew();
  const entry = findMine(entryId, me.id);
  if (!entry) throw new CoveError('not-yours');
  const coll = COLL.care(monthOf(entry.day));
  const words = clip(label) ?? entry.label;
  if (entry.share === 'full' && level !== 'full') unpost(entry); // its feed line carries the label
  if (entry.share === level) {
    if (level !== 'sky' && words !== entry.label) await db.merge(coll, entryId, { label: words ?? null });
    return;
  }
  if (level === 'me') {
    const id = newId();
    await db.batch([
      { op: 'del', coll, id: entryId },
      { op: 'set', coll, id, data: { ...entry, id, share: 'me', g: { ...entry.g, k: entry.g.k ?? entryId }, ...(words ? { label: words } : {}) } as unknown as Json, opts: { private: true } },
    ]);
    return;
  }
  const patch = { share: level, label: level === 'full' ? (words ?? null) : null };
  if (entry.share === 'me') {
    // Strip the label first: the moment the document is revealed its content reaches the other phone.
    if (level === 'sky') await db.merge(coll, entryId, { label: null });
    try {
      await db.reveal(coll, entryId);
    } catch (error) {
      if (level === 'sky' && entry.label) await db.merge(coll, entryId, { label: entry.label });
      throw error;
    }
  }
  await db.merge(coll, entryId, patch);
}

// ---- hooks ---------------------------------------------------------------------------------------------------

/** My entries today, oldest first. */
export function useCareToday(): CareEntry[] {
  useEngine();
  const today = useDayKey();
  const [list] = useLists([COLL.care(monthOf(today))]);
  const meId = useSession().me?.id;
  return useMemo(() => entriesIn(list).filter((e) => e.by === meId && e.day === today).map(publicEntry).sort(byTime), [list, meId, today]);
}
const byTime = (a: { at: ServerTime; id: string }, b: { at: ServerTime; id: string }): number => a.at - b.at || (a.id < b.id ? -1 : 1);

/** My entries and the ones my partner shows me, from one local day to another (inclusive), oldest first. */
export function useCareRange(from: LocalDay, to: LocalDay): CareEntry[] {
  useEngine();
  const names = useMemo(() => monthsBetween(from, to).map(COLL.care), [from, to]);
  const lists = useLists(names);
  const meId = useSession().me?.id;
  return useMemo(
    () => lists.flatMap((l) => entriesIn(l)).filter((e) => e.day >= from && e.day <= to && (e.by === meId || e.share === 'full')).map(publicEntry).sort(byTime),
    [lists, from, to, meId],
  );
}

/** Wordless glints: my partner's 'sky' entries of a day. Nothing but who and when leaves the engine. */
export function useGlints(on?: LocalDay): { by: MemberId; at: ServerTime }[] {
  useEngine();
  const today = useDayKey();
  const d = on ?? today;
  const [list] = useLists([COLL.care(monthOf(d))]);
  const meId = useSession().me?.id;
  return useMemo(
    () => entriesIn(list).filter((e) => e.day === d && e.by !== meId && e.share === 'sky').sort(byTime).map((e) => ({ by: e.by, at: e.at })),
    [list, d, meId],
  );
}

/** Make sure the months between two days are readable from the cache. */
export const loadCare = (from: LocalDay, to: LocalDay): Promise<unknown> => Promise.all(monthsBetween(from, to).map((m) => cached(COLL.care(m))));
