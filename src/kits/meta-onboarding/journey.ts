// useJourney: the seven crates and the planks, live.
import { useCallback, useMemo } from 'react';
import { CRATES } from './content/crates';
import { COLL, type CrateOpenDoc } from './docs';
import { useCrew, useJourneyDoc, useMine, usePlanksDocs } from './hooks';
import { deriveCrates, journeyDayOf } from './logic/journey';
import { isBuilt, visiblePlanks } from './logic/planks';
import { openAllCrates, openCrate } from './ops/journey';
import { useEnv } from './ports';
import type { Journey, RewardReceipt } from './types';

const EMPTY: ReadonlySet<string> = new Set();

/** Also returns the receipts of opening, which the public signature keeps to itself. */
export function useJourneyInternal(): Omit<Journey, 'open' | 'openAll'> & {
  loading: boolean;
  open(id: string): Promise<RewardReceipt>;
  openAll(): Promise<RewardReceipt>;
} {
  const env = useEnv();
  const crew = useCrew();
  const today = env.days.useToday();
  const features = env.hooks.useFeatureIds();
  const opens = env.docs.use<CrateOpenDoc>(COLL.crates);
  const { journey, loading: j } = useJourneyDoc();
  const { mine, loading: m } = useMine();
  const planks = usePlanksDocs(crew?.raft);

  const view = useMemo(() => {
    if (!crew) return { crates: [], planks: [], journeyDay: 0, todayDone: false, allOpened: false, raftBuilt: false };
    const { raft } = crew;
    const aboard = new Set(raft.members.map((x) => x.id));
    const opened = new Map(CRATES.map((c) => [
      c.id, opens.docs.filter((d) => d.data.crateId === c.id && aboard.has(d.data.memberId)).map((d) => d.data.memberId),
    ]));
    const journeyDay = journeyDayOf(env.days.dayOf(journey?.startedAt ?? raft.createdAt), today, env.days.diff);
    const crates = deriveCrates({ journeyDay, today, me: raft.me, opened, lastSpotlightDay: mine.lastSpotlightDay, features: features ?? EMPTY });
    const paired = raft.members.length > 1;
    const shown = visiblePlanks(planks.mine, planks.theirs, paired);
    return {
      crates, planks: shown, journeyDay,
      todayDone: mine.lastSpotlightDay === today,
      allOpened: crates.every((c) => c.openedBy.includes(raft.me)),
      raftBuilt: isBuilt(shown, paired),
      ...(journey?.pairedAt ? { pairedAt: journey.pairedAt } : null),
    };
  }, [crew, env, today, features, opens.docs, journey, mine.lastSpotlightDay, planks.mine, planks.theirs]);

  const open = useCallback((id: string) => openCrate(env, id), [env]);
  const openAll = useCallback(() => openAllCrates(env), [env]);
  const loading = opens.loading || j || m || planks.loading;
  return useMemo(() => ({ ...view, loading, open, openAll }), [view, loading, open, openAll]);
}

export function useJourney(): Journey {
  const { open, openAll, loading: _loading, ...view } = useJourneyInternal();
  return {
    ...view,
    open: useCallback(async (id: string) => void (await open(id)), [open]),
    openAll: useCallback(async () => void (await openAll()), [openAll]),
  };
}
