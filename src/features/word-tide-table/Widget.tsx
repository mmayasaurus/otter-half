// The Home card (spec 3.11): one line about today. Reads my progress and the sealed round; never the dictionary.
import type { ReactElement } from 'react';
import { go, link } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { cx, Skeleton } from '@/core/ui';
import { raftDayClose, useRaftDay, useSealedRound } from '@/kits/word-duo-kit';
import { tideOf } from './content';
import { biteState, BITES, MODULE, tideFor } from './rules';
import { useProgress } from './store';
import type { DayResult } from './types';

export default function Widget(): ReactElement {
  const { dayKey } = useRaftDay();
  const partner = usePartner();
  const { progress, loading } = useProgress(dayKey);
  const { round } = useSealedRound<DayResult>(MODULE, dayKey, { closesAt: raftDayClose(dayKey), notify: false });
  if (loading || round.loading) return <Skeleton variant="text" />;

  const done = BITES.filter((bite) => biteState(progress, bite) === 'done').length;
  const both = Boolean(round.mine?.complete && round.theirs?.complete);
  const fresh = both && !progress?.revealSeenAt;
  let line = '3 bites waiting';
  if (fresh) line = 'Reveal ready';
  else if (both) line = tideOf(tideFor(round.mine!.total + round.theirs!.total)).name;
  else if (done === 3) line = partner ? `Sealed until ${partner.name} plays` : `${round.mine?.total ?? 0} of 9 drops today`;
  else if (done > 0) line = `${done} of 3 played`;
  return (
    <button type="button" className="flex min-h-11 w-full items-center gap-3 text-left" onClick={() => go(link(MODULE, '/'))}>
      <span aria-hidden="true" className="flex gap-1">
        {BITES.map((bite, i) => <span key={bite} className={cx('size-3 rounded-pill border-2 border-cove', i < done && 'bg-cove')} />)}
      </span>
      <span className={cx('min-w-0 grow font-semibold', fresh ? 'text-accent' : 'text-ink-2')}>{line}</span>
    </button>
  );
}
