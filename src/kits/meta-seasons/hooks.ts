// The React face of the store. Every hook is live and returns a value that keeps its identity until it changes.
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { rng } from '@/core/gamekit';
import {
  addYourDay, answerRaftDay, raftAnswers, removeYourDay, savePrep, saveSettings, switchPath, updateYourDay,
} from './actions';
import { monthKey, ymd } from './calendar/dates';
import { raftDayDate, raftDayNumberOn, raftDayQuestion, raftDaysSoFar } from './calendar/raftday';
import { isPreparer, prepDateFor, sortByNext, YOUR_DAYS_MAX } from './calendar/yourdays';
import { PREP_IDEAS } from './content/prep';
import { RAFT_DAY_QUESTIONS, RAFT_YEAR_QUESTIONS } from './content/questions';
import { type Core, nextOf, type Snap, yearFrom } from './core';
import { COLL, MARK, type PrepDoc, prepId } from './docs';
import { claimAll, claimStep } from './paths/claims';
import { shelfOf, stepsOnDay } from './paths/engine';
import { almanacCore, subscribeAlmanac } from './store';
import type {
  AlmanacEntry, AlmanacNow, AlmanacSettings, EarnedItem, PrepPrompt, RaftDayInfo, SeasonPathView, YourDaysView,
} from './types';

export function useSnap(): Snap {
  const read = () => almanacCore().snap();
  return useSyncExternalStore(subscribeAlmanac, read, read);
}

export function useAlmanac(): AlmanacNow {
  return useSnap().now;
}

/** Twelve months of entries from the first day of `fromMonth` ('YYYY-MM'); default: this month. */
export function useAlmanacYear(fromMonth?: string, months = 12): AlmanacEntry[] {
  const snap = useSnap();
  const month = fromMonth ?? monthKey(snap.today);
  return useMemo(() => {
    const { from, to } = yearFrom(month, months);
    return almanacCore().between(from, to);
    // the entries depend on the calendar's inputs only, not on every document
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, months, snap.inputs.hemisphere, snap.inputs.names, snap.inputs.pairedDay, snap.yourDays]);
}

export function useAlmanacSettings(): [
  AlmanacSettings, (patch: Partial<Pick<AlmanacSettings, 'hemisphere' | 'names'>>) => Promise<void>,
] {
  const { settings } = useSnap();
  const update = useCallback(
    (patch: Partial<Pick<AlmanacSettings, 'hemisphere' | 'names'>>) => saveSettings(almanacCore(), patch), [],
  );
  return [settings, update];
}

export function pathView(core: Core, s: Snap): SeasonPathView {
  const { paths, now, today } = s;
  const p = paths.progress[paths.active.id];
  return {
    active: paths.active,
    steps: p.steps,
    claimable: p.claimable,
    claim: (step, pathId) => claimStep(core, pathId ?? core.snap().paths.active.id, step),
    shelf: shelfOf(paths.active.id, now.season),
    switchTo: (pathId) => switchPath(core, pathId),
    open: paths.open,
    opensOn: paths.opensOn,
    progress: paths.progress,
    stepsToday: stepsOnDay(paths.recorded, today),
    explicit: paths.explicit,
    allWalked: paths.allWalked,
    claimAll: (pathId) => claimAll(core, pathId ?? core.snap().paths.active.id),
  };
}

export function useSeasonPath(): SeasonPathView {
  const snap = useSnap();
  return useMemo(() => pathView(almanacCore(), snap), [snap]);
}

export function useYourDays(): YourDaysView {
  const snap = useSnap();
  return useMemo(() => {
    const core = almanacCore();
    return {
      days: sortByNext(snap.yourDays, snap.today),
      canAdd: snap.yourDays.length < YOUR_DAYS_MAX,
      add: (d) => addYourDay(core, d),
      update: (id, patch) => updateYourDay(core, id, patch),
      remove: (id) => removeYourDay(core, id),
      next(id) {
        const s = core.snap();
        const d = s.yourDays.find((x) => x.id === id);
        return d ? nextOf(d, s.today) : { date: s.today, years: null };
      },
    };
  }, [snap]);
}

function useCollectionOnDemand(coll: string): void {
  const { people } = useSnap();
  const me = people.me?.id;
  useEffect(() => {
    if (me) almanacCore().need(coll).catch(() => undefined);
  }, [coll, me]);
}

export function prepPrompts(core: Core, s: Snap): PrepPrompt[] {
  const { me, partner } = s.people;
  if (!me) return [];
  return s.yourDays
    .flatMap((yourDay): PrepPrompt[] => {
      const date = prepDateFor(yourDay, s.today);
      if (!date || !isPreparer(yourDay, me.id)) return [];
      // a day that honours someone who isn't aboard has nobody to prepare for
      if (yourDay.honours && yourDay.honours !== 'both' && yourDay.honours !== partner?.id) return [];
      const doc = core.data.get<PrepDoc>(COLL.prep, prepId(me.id, yourDay.id, ymd(date).y))?.data;
      return [{
        yourDay, date, idea: rng(`${yourDay.id}:${date}`).pick(PREP_IDEAS[yourDay.kind]), note: doc?.note ?? '',
        dismissed: doc?.dismissed === true,
        setNote: (note) => savePrep(core, yourDay, { note }),
        dismiss: () => savePrep(core, yourDay, { dismissed: true }),
      }];
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.yourDay.label.localeCompare(b.yourDay.label)));
}

/** On the preparing phone only, nearest day first. Includes dismissed ones, flagged. */
export function usePrepPrompts(): PrepPrompt[] {
  useCollectionOnDemand(COLL.prep);
  const snap = useSnap();
  return useMemo(() => prepPrompts(almanacCore(), snap), [snap]);
}

export function raftDayInfo(core: Core, s: Snap, n: number): RaftDayInfo | null {
  const { pairedDay } = s.settings;
  if (!pairedDay || !Number.isInteger(n) || n < 1 || n > raftDaysSoFar(s.today, pairedDay)) return null;
  const a = raftAnswers(core, n);
  const q = raftDayQuestion(n, RAFT_DAY_QUESTIONS, RAFT_YEAR_QUESTIONS);
  return {
    n, date: raftDayDate(n, pairedDay), isToday: raftDayNumberOn(s.today, pairedDay) === n, isYear: n % 12 === 0,
    question: { id: q.id, text: q.text }, mine: a.mine, theirs: a.theirs,
    state: a.revealed ? 'revealed' : a.mine !== null ? 'mine-in' : a.theirs !== 'none' ? 'theirs-in' : 'open',
    pearlsPaid: s.marks.has(MARK.raftRevealed(n)),
    answer: (text) => answerRaftDay(core, n, text),
  };
}

/** Raft Day `n`; without `n` the latest one. Null before the first, and while solo. */
export function useRaftDay(n?: number): RaftDayInfo | null {
  useCollectionOnDemand(COLL.raftday);
  const snap = useSnap();
  return useMemo(() => {
    const { pairedDay } = snap.settings;
    return pairedDay ? raftDayInfo(almanacCore(), snap, n ?? raftDaysSoFar(snap.today, pairedDay)) : null;
  }, [snap, n]);
}

/** Every Raft Day so far, newest first. */
export function useRaftDays(): RaftDayInfo[] {
  useCollectionOnDemand(COLL.raftday);
  const snap = useSnap();
  return useMemo(() => {
    const { pairedDay } = snap.settings;
    const count = pairedDay ? raftDaysSoFar(snap.today, pairedDay) : 0;
    return Array.from({ length: count }, (_, i) => raftDayInfo(almanacCore(), snap, count - i)!);
  }, [snap]);
}

/** Everything the Almanac has given this Raft, oldest first. The pet domain's read contract. */
export function useEarnedItems(): EarnedItem[] {
  return useSnap().earned as EarnedItem[];
}
