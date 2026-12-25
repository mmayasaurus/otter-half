// Between the two of you: what you knew out of six. Facts only, no ranking.
import { useEffect, useRef } from 'react';
import { celebrate } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Meter, SummaryCard, partySfx } from '@/kits/party-stage-kit';
import { DAILY_N } from '../config';
import type { Finish } from '../hooks/useFinish';
import { useStaged } from '../hooks/useStaged';
import type { DailySummary, StepItem } from '../logic/types';
import { AskEachOther } from '../ui/AskEachOther';
import { ShellDot } from '../ui/glyphs';
import { ResultList, resultRows } from '../ui/ResultList';
import { useSeats } from '../ui/who';

export function DailyResult({ steps, summary, finish, onClimb, readOnly }: {
  steps: readonly StepItem[]; summary: DailySummary; finish: Finish; onClimb?: () => void; readOnly?: boolean;
}) {
  const me = useMe();
  const nav = useNav();
  const people = useSeats(summary.seats);
  const instant = useRef(readOnly || finish.view?.finishedAt !== undefined).current;
  const flipped = useStaged(DAILY_N, 260, instant);
  const known = summary.rows.map((row, i) => row.x === steps[i]?.a || row.y === steps[i]?.a);
  const partied = useRef(instant);
  useEffect(() => {
    if (instant || !flipped) return;
    if (known[flipped - 1]) partySfx.pop();
    if (flipped === DAILY_N && !partied.current && summary.known === DAILY_N) {
      partied.current = true;
      celebrate('pearls');
    }
    // One pearl per step of the count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flipped]);

  const only = (n: number, seat: 0 | 1): string[] => (n ? [`Only ${people[seat].id === me.id ? 'you' : people[seat].name} knew ${n}.`] : []);
  const lines = [
    ...(summary.both ? [`Both knew ${summary.both}.`] : []),
    ...(people[0].id === me.id ? [...only(summary.onlyX, 0), ...only(summary.onlyY, 1)] : [...only(summary.onlyY, 1), ...only(summary.onlyX, 0)]),
    ...(summary.neither ? [`${summary.neither} got past you both.`] : []),
  ];
  const rows = resultRows(steps, summary.rows, people, me.id).map((row, i) => {
    const { x, y } = summary.rows[i]!;
    const twin = x !== null && x === y && x !== row.step.a;
    return twin ? { ...row, note: `You both went for "${row.step.opts[x]}". A Twin Tide, of sorts.` } : row;
  });
  return (
    <div data-result="daily" className="flex flex-col gap-4">
      <div className="flex justify-between px-1" role="img" aria-label={`${summary.known} of ${DAILY_N} pearls`}>
        {known.map((ok, i) => <ShellDot key={i} state={i < flipped ? (ok ? 'pearl' : 'done') : 'todo'} />)}
      </div>
      <SummaryCard
        title={`Between you, you knew ${summary.known} of ${DAILY_N}.`}
        lines={lines}
        {...(finish.receipt ? { rewards: { shells: finish.receipt.shells, pearls: finish.receipt.pearls } } : {})}
        primary={{ label: 'Back to the tides', onPress: () => nav.go('/') }}
        {...(onClimb && !readOnly ? { secondary: { label: 'Start a climb', onPress: onClimb } } : {})}
      >
        <Meter value={summary.known} of={DAILY_N} label="between you" />
      </SummaryCard>
      <AskEachOther steps={steps} rows={summary.rows} people={people} finish={finish} />
      <ResultList rows={rows} />
    </div>
  );
}
