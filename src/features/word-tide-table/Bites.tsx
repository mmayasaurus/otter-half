// Which bite is played, in which mode, and where it leads: scored, replay or practice.
import { useCallback, useState, type ReactElement } from 'react';
import { go, link } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { useDictionary } from '@/kits/word-kit';
import { useRaftDay } from '@/kits/word-duo-kit';
import type { BiteRoom, Mode, WayOn } from './BiteFrame';
import { CodeBite } from './CodeBite';
import { BITE_NAME, LINES } from './content';
import { toHub } from './hub';
import { useDayOutcome } from './outcome';
import { Redirect } from './Reveal';
import { biteState, BITES, dayShort, MODULE, nextBite, practiceKey, weekdayName } from './rules';
import { StonesBite } from './StonesBite';
import { usePracticeNumber, usePracticeTable, useProgress, useStoredBites, useTable, type UpdateBite } from './store';
import { TangleBite } from './TangleBite';
import type { Bite, BiteProgress, OpenTable } from './types';

const to = (sub: string): void => go(link(MODULE, sub), { replace: true });

interface RoomProps {
  bite: Bite;
  mode: Mode;
  when: string;
  tableKey: string;
  table: OpenTable | null;
  /** The table could not be had. */
  failed?: { line: string; retry?: () => void };
  runs: BiteProgress;
  update: UpdateBite;
  onBack: () => void;
  onward: readonly WayOn[];
}

function Room({ bite, table, failed, runs, update, ...rest }: RoomProps): ReactElement {
  const words = useDictionary('core');
  const problem = words.status === 'error' ? { line: LINES.dictFailed, retry: words.retry } : failed;
  if (!table || !words.dict) {
    return (
      <Screen title={BITE_NAME[bite]} subtitle={rest.when} back={rest.onBack}>
        {problem ? (
          <EmptyState icon="🌊" title={problem.line} action={problem.retry && <Button onClick={problem.retry}>Try again</Button>} />
        ) : (
          <div role="status" className="flex flex-col gap-3">
            <Skeleton variant="card" height={300} />
            <p className="text-center text-ink-2">{words.dict ? 'Setting the table.' : LINES.loadingDict}</p>
          </div>
        )}
      </Screen>
    );
  }
  const room = <B extends Bite>(b: B): BiteRoom<B> => ({ ...rest, table, dict: words.dict!, run: runs[b], update: (change) => update(b, change) });
  if (bite === 'code') return <CodeBite key="code" room={room('code')} />;
  if (bite === 'tangle') return <TangleBite key="tangle" room={room('tangle')} />;
  return <StonesBite key="stones" room={room('stones')} />;
}

export function ScoredBite({ dayKey, bite }: { dayKey: string; bite: Bite }): ReactElement {
  const { dayKey: today, ready } = useRaftDay();
  const partner = usePartner();
  const handle = useTable(dayKey, { create: dayKey === today, dayReady: ready });
  const { progress, loading } = useProgress(dayKey);
  const outcome = useDayOutcome(dayKey, handle.table);
  const update = useStoredBites(dayKey);
  const { round } = outcome.handle;
  const past = dayKey < today;
  const home = past ? `/shore/${dayKey}` : '/';

  if (dayKey > today) return <Redirect to="/" />;
  if (loading || round.loading) return <Screen title={BITE_NAME[bite]}><Skeleton variant="card" height={300} /></Screen>;
  // After the rollover only a bite that was already under way may be finished, and only until the round closes.
  if (past && (round.closed || biteState(progress, bite) === 'new')) return <Redirect to={home} />;

  const next = nextBite(progress);
  const goOn: WayOn =
    outcome.both && partner && !progress?.revealSeenAt
      ? { label: 'Open the reveal', onPress: () => to(`/reveal/${dayKey}`) }
      : next && next !== bite && !past
        ? { label: `Next: ${BITE_NAME[next]}`, onPress: () => to(`/bite/${dayKey}/${next}`) }
        : { label: 'Back to the table', onPress: () => toHub(home) };
  const failed =
    handle.status === 'offline' ? { line: LINES.tableOffline, retry: handle.retry }
    : handle.status === 'newer' ? { line: LINES.tableNewer }
    : handle.status === 'missing' ? { line: LINES.noTable }
    : handle.status === 'error' ? { line: LINES.tableFailed, retry: handle.retry }
    : undefined;
  return (
    <Room
      bite={bite} mode="scored" when={weekdayName(dayKey)} tableKey={dayKey} table={handle.table} failed={failed}
      runs={progress ?? {}} update={update} onBack={() => toHub(home)} onward={[goOn]}
    />
  );
}

/** Replay and practice keep their runs here and nowhere else: leaving or reloading starts over. */
function useLooseBites(): [BiteProgress, UpdateBite] {
  const [runs, setRuns] = useState<BiteProgress>({});
  const update = useCallback<UpdateBite>((bite, change) => setRuns((all) => ({ ...all, [bite]: change(all[bite]) })), []);
  return [runs, update];
}
const following = (bite: Bite): Bite | undefined => BITES[BITES.indexOf(bite) + 1];

export function ReplayBite({ dayKey, bite }: { dayKey: string; bite: Bite }): ReactElement {
  const { dayKey: today } = useRaftDay();
  const { status, table } = useTable(dayKey, { create: false, dayReady: true });
  const { progress, loading } = useProgress(dayKey);
  const [runs, update] = useLooseBites();
  // Today's table opens for replay once it has been played for real.
  if (dayKey > today || (dayKey === today && !loading && nextBite(progress) !== null)) return <Redirect to="/" />;
  const next = following(bite);
  const done: WayOn = { label: 'Done', onPress: () => toHub(`/shore/${dayKey}`) };
  return (
    <Room
      bite={bite} mode="replay" when={`Replay · ${dayShort(dayKey).slice(4)}`} tableKey={dayKey} table={table} runs={runs} update={update}
      failed={status === 'newer' ? { line: LINES.tableNewer } : status === 'missing' ? { line: LINES.noTable } : undefined}
      onBack={done.onPress} onward={next ? [{ label: 'Next bite', onPress: () => to(`/replay/${dayKey}/${next}`) }, done] : [done]}
    />
  );
}

export function PracticeBite({ n, bite }: { n: number; bite: Bite }): ReactElement {
  const { dict } = useDictionary('core');
  const { table, failed, retry } = usePracticeTable(n, dict);
  const [mine, setMine] = usePracticeNumber();
  const [runs, update] = useLooseBites();
  const next = following(bite);
  /** The last bite uses the trio up; the next practice is a fresh one. */
  const leave = (way: () => void) => (): void => {
    if (!next && mine <= n) void setMine(n + 1);
    way();
  };
  const done: WayOn = { label: 'Done', onPress: leave(() => toHub('/')) };
  return (
    <Room
      bite={bite} mode="practice" when="Practice" tableKey={practiceKey(n)} table={table} runs={runs} update={update}
      failed={failed ? { line: LINES.tableFailed, retry } : undefined} onBack={() => toHub('/')}
      onward={next ? [{ label: 'Next bite', onPress: () => to(`/practice/${n}/${next}`) }, done] : [{ label: 'New practice tide', onPress: leave(() => to(`/practice/${n + 1}/code`)) }, done]}
    />
  );
}
