// Low Tide, squeeze, Sheltering and the shared sky (spec 4.7, 4.8). No reason is ever asked for.
import { useMemo } from 'react';
import { now, useSession } from '@/core/sdk';
import { link } from '@/core/nav';
import { day, notify, useToday as useDayKey } from '@/core/services';
import { SQUEEZE_REF, logCareWith, publicEntry } from './care';
import { COLL, COVE, KIT_ID } from './constants';
import { LOW_TIDE, WISH_CHIPS, fill, wishLine } from './content/copy';
import { CoveError } from './errors';
import { useEngine, useLists, useMinute } from './hooks';
import { addDays, isLocalDay, weekOf } from './logic/dates';
import { restDaySet, withRest } from './logic/due';
import { clampWarmth } from './logic/warmthMath';
import { poolOf } from './pool';
import { crew, ensureCove, entriesOn, memberOf, mineOf, myOtterName, patchMember, patchMine, report } from './store';
import type { CareResult, LocalDay, LowTideOpts, LowTideView, MemberId, MemberState, SkyIcon, WishChip } from './types';
import { lowTideOn, shelteringNow } from './warmth';

const isWish = (v: unknown): v is WishChip => WISH_CHIPS.some((w) => w.id === v);
const SKIES: readonly SkyIcon[] = ['sparkling', 'still', 'choppy', 'foggy'];

function closed(m: MemberState, today: LocalDay): Record<string, unknown> {
  const lt = m.lowTide;
  if (!lt) return {};
  const to = lt.until && lt.until < today ? lt.until : today;
  const rests = lt.since <= to ? withRest(m.rests ?? [], { from: lt.since, to, ...(lt.visible ? { visible: true } : {}) }).slice(-COVE.restsKept) : m.rests;
  return { lowTide: { on: false, until: null, wish: null }, rests };
}

/** The reconciler's part: a Low Tide whose end date has passed is filed away. */
export async function closeLowTide(today: LocalDay): Promise<void> {
  const m = memberOf(crew().me.id);
  if (m.lowTide?.on && m.lowTide.until && today > m.lowTide.until) await patchMember(closed(m, today));
}

/** Start, change or end my Low Tide. Hidden from my partner unless `visibleToPartner` is true. */
export async function setLowTide(opts: LowTideOpts): Promise<void> {
  await ensureCove();
  const { me } = crew();
  const today = day.today();
  await closeLowTide(today);
  const m = memberOf(me.id);
  if (!opts.on) {
    if (m.lowTide?.on) await patchMember(closed(m, today));
    return;
  }
  if (opts.until !== undefined && (!isLocalDay(opts.until) || opts.until < today || opts.until > addDays(today, COVE.lowTideMaxDays))) {
    throw new CoveError('invalid', `A Low Tide ends between today and ${COVE.lowTideMaxDays} days from now`);
  }
  if (opts.wish !== undefined && !isWish(opts.wish)) throw new CoveError('invalid', 'Unknown wish');
  const wasOn = m.lowTide?.on === true;
  const since = wasOn && m.lowTide ? m.lowTide.since : today;
  const visible = opts.visibleToPartner === true;
  await patchMember({ lowTide: { on: true, since, until: opts.until ?? null, visible, wish: opts.wish ?? null } });
  if (visible && !(wasOn && m.lowTide?.visible)) {
    void notify.partner({
      feature: 'pet-cove', kind: 'info', title: fill(LOW_TIDE.notifyTitle, { name: myOtterName() }),
      body: wishLine(opts.wish) ?? LOW_TIDE.notifyBody, link: link('pet-cove'), key: `${KIT_ID}:lowtide:${me.id}:${since}`,
    }).catch((error: unknown) => report('telling my partner', error));
  }
}

export function lowTideView(m: MemberState, today: LocalDay, mine: boolean): LowTideView {
  const lt = m.lowTide;
  if (!lt || !lowTideOn(m, today) || (!mine && !lt.visible)) return { on: false, visibleToPartner: false };
  return { on: true, visibleToPartner: lt.visible === true, ...(lt.until ? { until: lt.until } : {}), ...(isWish(lt.wish) ? { wish: lt.wish } : {}) };
}

/** Mine by default. A partner's hidden Low Tide reads as off. */
export function useLowTide(memberId?: MemberId): LowTideView {
  useEngine();
  const today = useDayKey();
  const lists = useLists([COLL.members]);
  const meId = useSession().me?.id;
  const id = memberId ?? meId;
  return useMemo(() => (id ? lowTideView(memberOf(id), today, id === meId) : { on: false, visibleToPartner: false }), [id, meId, today, lists]);
}

/** Days a member rested and chose to show (all of mine, whether shown or not), for the last 120 days. */
export function useVisibleRestDays(memberId: MemberId): ReadonlySet<LocalDay> {
  useEngine();
  const today = useDayKey();
  const lists = useLists([COLL.members]);
  const mine = useSession().me?.id === memberId;
  return useMemo(() => {
    const m = memberOf(memberId);
    const shown = mine ? m : { rests: m.rests?.filter((r) => r.visible), lowTide: m.lowTide?.visible ? m.lowTide : undefined };
    return restDaySet(shown, addDays(today, -COVE.rhythmLookbackDays), today);
  }, [memberId, mine, today, lists]);
}

let squeezing: Promise<CareResult> | null = null;
/** One-tap minimum presence while resting or sheltering. Once a day; a second call returns the first entry. */
export function squeeze(): Promise<CareResult> {
  squeezing ??= squeezeOnce().finally(() => { squeezing = null; });
  return squeezing;
}
async function squeezeOnce(): Promise<CareResult> {
  await ensureCove();
  const { me } = crew();
  const t = now();
  const today = day.key(t);
  if (!lowTideOn(memberOf(me.id), today) && !shelteringNow(me.id, t)) throw new CoveError('not-resting');
  const before = entriesOn(today).find((e) => e.by === me.id && e.refId === SQUEEZE_REF);
  if (!before) return logCareWith({ kind: 'rest', source: KIT_ID, refId: SQUEEZE_REF, share: 'me' });
  return {
    entry: publicEntry(before), warmthGained: 0, warmthNow: clampWarmth(memberOf(me.id).warmth), overflow: 0,
    shells: 0, pearls: 0, bondXp: 0, firstOfDay: false, pearlHalf: 'none',
    tidePool: { drops: 0, level: poolOf(weekOf(today), today).level }, ripplesDone: [], gentle: false, undoUntil: before.at + COVE.undoMs,
  };
}

// ---- Sheltering and sky: both end by themselves at my local midnight --------------------------------------------

/** Self-declared, until midnight. Unless `share` is true the partner's phone holds nothing about it. */
export async function setSheltering(on: boolean, opts: { share?: boolean; wish?: WishChip } = {}): Promise<void> {
  if (opts.wish !== undefined && !isWish(opts.wish)) throw new CoveError('invalid', 'Unknown wish');
  await ensureCove();
  const { me } = crew();
  if (!on) {
    if (memberOf(me.id).shelter) await patchMember({ shelter: null });
    if (mineOf(me.id).shelter) await patchMine({ shelter: null });
    return;
  }
  const t = now();
  const shelter = { until: day.endOf(t), wish: opts.wish ?? null };
  if (opts.share) {
    await patchMember({ shelter });
    if (mineOf(me.id).shelter) await patchMine({ shelter: null });
    void notify.partner({
      feature: 'pet-cove', kind: 'info', title: fill(LOW_TIDE.shelterTitle, { name: me.name }),
      body: wishLine(opts.wish) ?? LOW_TIDE.shelterBody, link: link('pet-cove'), key: `${KIT_ID}:shelter:${me.id}:${day.key(t)}`,
    }).catch((error: unknown) => report('telling my partner', error));
  } else {
    await patchMine({ shelter });
    if (memberOf(me.id).shelter) await patchMember({ shelter: null });
  }
}

/** Mine: `{ on, wish }`. My partner's: only while shared and current, otherwise null. */
export function useSheltering(memberId?: MemberId): { on: boolean; wish?: WishChip } | null {
  useEngine();
  const minute = useMinute();
  const lists = useLists([COLL.members, COLL.mine]);
  const meId = useSession().me?.id;
  const id = memberId ?? meId;
  return useMemo(() => {
    if (!id) return null;
    const at = now();
    const current = [memberOf(id).shelter, id === meId ? mineOf(id).shelter : undefined].find((s) => s !== undefined && s.until > at);
    if (!current) return id === meId ? { on: false } : null;
    return { on: true, ...(isWish(current.wish) ? { wish: current.wish } : {}) };
  }, [id, meId, minute, lists]);
}

/** A little sky over my otter until midnight, for both of us to see. null takes it down. */
export async function setSky(icon: SkyIcon | null): Promise<void> {
  if (icon !== null && !SKIES.includes(icon)) throw new CoveError('invalid', 'Unknown sky');
  await ensureCove();
  if (icon) await patchMember({ sky: { icon, until: day.endOf(now()) } });
  else if (memberOf(crew().me.id).sky) await patchMember({ sky: null });
}
export function skyOf(id: MemberId, at: number): SkyIcon | undefined {
  const s = memberOf(id).sky;
  return s && s.until > at && SKIES.includes(s.icon) ? s.icon : undefined;
}
export function useSky(memberId: MemberId): SkyIcon | undefined {
  useEngine();
  const minute = useMinute();
  const lists = useLists([COLL.members]);
  return useMemo(() => skyOf(memberId, now()), [memberId, minute, lists]);
}
