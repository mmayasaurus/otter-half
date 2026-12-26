// An in-memory `@/core/days` for other kits' tests and demos: the same exports, no SDK, a clock you set yourself.
//
//   const days = createFakeDays({ today: '2026-03-10', tz: 'UTC' });
//   vi.mock('@/core/days', () => days.module);
//
// You are member 'me'; `days.partner` acts for the other phone. Components render nothing.
import { Fragment, createElement, useSyncExternalStore } from 'react';
import { RHYTHM } from './config';
import { addDays, dayKeyAt, dayRange, dayStartMs, diffDays, weekdayOf } from './daykey';
import { EMPTY_PAW_STATE, EMPTY_RAFT_STATE } from './docs';
import type { AwayDoc, DayDoc, PawState, TallyDoc } from './docs';
import { daysOfIsoWeek, isoWeekOf } from './isoweek';
import {
  ashoreLength, chartDays, clampAshoreDays, countBothDay, dayRecord, isBoth, isSharedLoopKind, markFor, nextMilestone, nextTideMark,
  tierFor, weekPoints,
} from './marks';
import { padView, resolvePress } from './paw';
import { tallyDay, tallyView } from './tallyview';
import type { TallyWho } from './tallyview';
import type { DayKey, MemberId, Pace, RhythmEvent, RhythmPorts, StampKind, TuckReason } from './types';

export type DaysModule = typeof import('./index');
export const FAKE_ME = 'me';
export const FAKE_PARTNER = 'partner';

export interface FakeDaysOptions {
  /** My label at the start. Default '2026-03-10'. */
  today?: DayKey;
  /** Both members' zone. Default 'UTC'. */
  tz?: string;
  /** false = the partner has not joined. */
  paired?: boolean;
  /** Is the Tide Goal unlocked? Default true. */
  tideOpen?: boolean;
}

export function createFakeDays(opts: FakeDaysOptions = {}) {
  const tz = opts.tz ?? 'UTC';
  const paired = opts.paired ?? true;
  const members: readonly MemberId[] = paired ? [FAKE_ME, FAKE_PARTNER] : [FAKE_ME];
  const partnerId = paired ? FAKE_PARTNER : null;
  const firstDay = opts.today ?? '2026-03-10';
  let nowMs = dayStartMs(firstDay, tz) + 8 * 3_600_000; // noon
  let tideOpen = opts.tideOpen ?? true;

  const docs = new Map<DayKey, DayDoc>();
  const away = new Map<MemberId, AwayDoc>();
  const tallies = new Map<string, TallyDoc>();
  let raft = EMPTY_RAFT_STATE;
  let paw: PawState = EMPTY_PAW_STATE;
  let pace: Pace = 'regular';
  let lastStamp: DayKey | null = null;
  let ports: RhythmPorts = {};
  const events: RhythmEvent[] = [];
  const handlers = new Map<string, Set<(e: RhythmEvent) => void>>();
  const listeners = new Set<() => void>();
  let version = 0;

  const changed = (): void => {
    version += 1;
    [...listeners].forEach((fn) => fn());
  };
  const emit = (e: RhythmEvent): void => {
    events.push(e);
    handlers.get(e.type)?.forEach((fn) => fn(e));
  };
  const today = (): DayKey => dayKeyAt(nowMs, tz);
  const docOf = (day: DayKey): DayDoc | undefined => docs.get(day);
  const patch = (day: DayKey, change: (d: DayDoc) => DayDoc): void => {
    docs.set(day, change(docs.get(day) ?? { day }));
    if (isBoth(docs.get(day), members)) {
      const before = raft;
      raft = countBothDay(raft, day, nowMs);
      if (raft !== before) {
        emit({ type: 'both-in', day, togetherDays: raft.togetherDays });
        const n = raft.togetherDays;
        if (raft.milestones[String(n)] && !before.milestones[String(n)]) emit({ type: 'milestone', n, day });
      }
    }
    changed();
  };
  const stamp = (id: MemberId, day: DayKey, together: boolean): void =>
    patch(day, (d) => ({ ...d, stamps: { ...d.stamps, [id]: true }, ...(together ? { game: true as const } : {}) }));
  const press = (id: MemberId): void => {
    const day = today();
    const result = resolvePress(paw, { by: id, day, at: nowMs });
    if (result.outcome === 'already') return;
    paw = result.state;
    if (result.outcome === 'joined' && result.pairId) {
      patch(day, (d) => ({ ...d, pawHold: { at: nowMs, live: result.live } }));
      emit({ type: 'paw-complete', pairId: result.pairId, live: result.live });
    }
    changed();
  };
  const awayNow = (id: MemberId): AwayDoc | null => {
    const doc = away.get(id);
    return doc && doc.from <= today() && today() <= doc.until ? doc : null;
  };
  const goAshore = (id: MemberId, days: number | null): void => {
    const now = today();
    const before = awayNow(id);
    if (days === null && !before) return;
    const until = days === null ? addDays(now, -1) : addDays(now, clampAshoreDays(days) - 1);
    away.set(id, { from: days === null ? before!.from : now, until, untilMs: dayStartMs(addDays(until, 1), tz), setAt: nowMs });
    const last = before && before.until > until ? before.until : until;
    for (const day of dayRange(days === null ? addDays(now, 1) : now, last)) {
      patch(day, (d) => ({ ...d, ashore: { ...d.ashore, [id]: day <= until } }));
    }
    emit({ type: 'ashore', memberId: id, ashore: days !== null, ...(days === null ? {} : { until }) });
    changed();
  };
  const tuck = (id: MemberId): void => patch(today(), (d) => ({ ...d, tucked: { ...d.tucked, [id]: true } }));
  const tucked = (id: MemberId | null): boolean => id !== null && docOf(today())?.tucked?.[id] === true;
  const bump = async (scope: string, who: TallyWho = 'raft', n = 1): Promise<void> => {
    const by = Math.floor(n);
    if (!(by >= 1)) return;
    const key = `${scope}/${who}`;
    const cur = tallies.get(key);
    const mine = { ...cur?.days?.[FAKE_ME] };
    for (const [month, set] of Object.entries(tallyDay(today()))) mine[month] = { ...mine[month], ...set };
    tallies.set(key, { total: (cur?.total ?? 0) + by, days: { ...cur?.days, [FAKE_ME]: mine } });
    changed();
  };
  const useVersion = (): number =>
    useSyncExternalStore((cb) => (listeners.add(cb), () => void listeners.delete(cb)), () => version, () => version);
  const live = <A extends unknown[], R>(read: (...args: A) => R) => (...args: A): R => {
    useVersion();
    return read(...args);
  };
  const records = (from: DayKey, to: DayKey) => dayRange(from, to).map((day) => dayRecord(day, docOf(day), members));
  const marks = (days: readonly DayKey[]) => days.map((day) => markFor(docOf(day), members));
  const setAshore = async (days: number | null): Promise<void> => goAshore(FAKE_ME, days);
  const nothing = () => createElement(Fragment);

  const module: DaysModule = {
    addDays, dayKeyAt, diffDays, weekdayOf, daysOfIsoWeek, isoWeekOf,
    localDay: (_id, atMs) => dayKeyAt(atMs ?? nowMs, tz),
    useLocalDay: live(today),
    async stampDay(_kind: StampKind, _moduleId: string, o) {
      const day = today();
      const first = docOf(day)?.stamps?.[FAKE_ME] !== true;
      lastStamp = day;
      stamp(FAKE_ME, day, o?.together === true);
      emit({ type: 'stamp', day, first });
    },
    fetchDayRecords: async (from, to) => records(from, to),
    marksFor: marks,
    myDaysSinceLastStamp: () => (lastStamp === null ? null : diffDays(today(), lastStamp)),
    useDayRecords: live(records),
    useMarksFor: live(marks),
    useTideChart: live(() => ({
      days: chartDays(today(), docOf, members, null), togetherDays: raft.togetherDays,
      nextMilestone: nextMilestone(raft.togetherDays), loading: false,
    })),
    useTogetherDays: live(() => raft.togetherDays),
    useAshore: live((id: MemberId = FAKE_ME) => {
      const set = id === FAKE_ME ? setAshore : async () => {};
      const doc = awayNow(id);
      return doc ? { ashore: true, from: doc.from, until: doc.until, backOn: addDays(doc.until, 1), length: ashoreLength(doc.until, today()), set } : { ashore: false, set };
    }),
    usePace: live((): [Pace, (p: Pace) => void] => [pace, (p) => {
      pace = p;
      changed();
    }]),
    usePawHold: live(() => {
      const v = padView(paw, {
        me: FAKE_ME, partner: partnerId, today: today(), pendingDays: [], lastMetDay: paw.last ? dayKeyAt(paw.last.at, tz) : null,
      });
      return {
        mine: v.mine, theirs: v.theirs, complete: v.complete, state: v.state, canPress: v.canPress, metToday: v.metToday, holds: v.holds,
        live: false, partnerHolding: false, pending: false, press: async () => press(FAKE_ME),
      };
    }),
    useTideGoal: live((week?: string) => {
      const id = week ?? isoWeekOf(today());
      const points = weekPoints(id, docOf, members);
      const days = daysOfIsoWeek(id);
      return {
        week: id, points, tiers: RHYTHM.tide.tiers, reached: tierFor(points), open: tideOpen, next: nextTideMark(points),
        range: { from: days[0]!, to: days[6]! },
      };
    }),
    useTuckedIn: live(() => {
      const [mine, theirs] = [tucked(FAKE_ME), tucked(partnerId)];
      return {
        tuckedIn: mine, partnerTuckedIn: theirs, bothTuckedIn: mine && theirs,
        async tuckIn(why: TuckReason = 'manual') {
          if (tucked(FAKE_ME)) return;
          tuck(FAKE_ME);
          emit({ type: 'tucked', day: today(), why });
        },
      };
    }),
    isAshore: (id) => awayNow(id) !== null,
    sharedLoopsPaused: () => members.some((id) => awayNow(id) !== null),
    shouldHoldAppNotice: (kind) => isSharedLoopKind(kind) && members.some((id) => awayNow(id) !== null),
    paceCounts: (p) => ({ ...(RHYTHM.pace[p] ?? RHYTHM.pace.regular) }),
    useTally: live((scope: string, who: TallyWho = 'raft') => ({
      ...tallyView(tallies.get(`${scope}/${who}`), who, FAKE_ME, members, today(), (day, id) => docOf(day)?.ashore?.[id] === true),
      bump: (n?: number) => bump(scope, who, n),
    })),
    bumpTally: bump,
    onRhythm(type, cb) {
      const set = handlers.get(type) ?? new Set();
      handlers.set(type, set);
      const fn = cb as (e: RhythmEvent) => void;
      set.add(fn);
      return () => void set.delete(fn);
    },
    configureRhythm(next) {
      ports = { ...ports, ...next };
    },
    TideChart: nothing, TogetherDays: nothing, PawHoldPad: nothing, TideGoalCard: nothing, AshoreBadge: nothing, AshoreSheet: nothing,
    PacePicker: nothing, TuckInButton: nothing, RhythmHost: nothing,
  };

  return {
    /** Pass this to vi.mock. */
    module,
    /** Everything emitted so far, oldest first. */
    events,
    ports: (): RhythmPorts => ports,
    now: (): number => nowMs,
    /** Move the clock. Crossing 04:00 emits `rollover`. */
    setNow(ms: number): void {
      const before = today();
      nowMs = ms;
      if (today() !== before) emit({ type: 'rollover', day: today() });
      changed();
    },
    /** Move to noon of a label. */
    setToday(day: DayKey): void {
      this.setNow(dayStartMs(day, tz) + 8 * 3_600_000);
    },
    setTideOpen(open: boolean): void {
      tideOpen = open;
      changed();
    },
    /** Fill past days: 'both' stamps them for both, 'one' for me only. */
    seed(days: readonly DayKey[], mark: 'both' | 'one'): void {
      for (const day of days) (mark === 'both' ? members : [FAKE_ME]).forEach((id) => stamp(id, day, false));
    },
    /** The other phone. */
    partner: {
      stamp: (o?: { together?: boolean }): void => stamp(FAKE_PARTNER, today(), o?.together === true),
      press: (): void => press(FAKE_PARTNER),
      setAshore: (days: number | null): void => goAshore(FAKE_PARTNER, days),
      tuckIn: (): void => tuck(FAKE_PARTNER),
    },
  };
}
