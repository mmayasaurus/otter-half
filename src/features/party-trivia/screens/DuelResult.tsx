// Where a leg and a live duel both end: the rounds land one by one, then the title says how it went.
import { useEffect, useRef, useState } from 'react';
import { celebrate } from '@/core/fx';
import { useMe } from '@/core/sdk';
import { SummaryCard, partySfx, type OtterMood } from '@/kits/party-stage-kit';
import { DUEL_ROUNDS } from '../config';
import { useTallies, type Finish } from '../hooks/useFinish';
import { useStaged } from '../hooks/useStaged';
import type { DuelSummary, StepItem } from '../logic/types';
import { AskEachOther } from '../ui/AskEachOther';
import { Buoys } from '../ui/Buoys';
import { ResultList, resultRows } from '../ui/ResultList';
import { ScoreStrip } from '../ui/ScoreStrip';
import { useSeats } from '../ui/who';

/** "You 4 · Sam 3 · level 1", from my side. */
export function recordLine(tallies: { duelWins: Record<string, number>; duelLevel: number }, me: string, partner: { id: string; name: string }): string {
  return `you ${tallies.duelWins[me] ?? 0} · ${partner.name} ${tallies.duelWins[partner.id] ?? 0} · level ${tallies.duelLevel}`;
}

export function duelTitle(summary: DuelSummary, names: readonly [string, string]): string {
  const hi = Math.max(...summary.scores);
  const lo = Math.min(...summary.scores);
  if (summary.winner === 'draw') return `A dead heat at ${hi}.`;
  const name = names[summary.winner];
  if (summary.decidedBy === 'tiebreak') return `Level at ${hi}. The tide-breaker goes to ${name}.`;
  return name === 'you' ? `You take this tide, ${hi} to ${lo}.` : `${name} takes this tide, ${hi} to ${lo}.`;
}

export function DuelResult({ steps, summary, finish, primary, readOnly }: {
  steps: readonly StepItem[]; summary: DuelSummary; finish: Finish; primary: { label: string; onPress: () => void }; readOnly?: boolean;
}) {
  const me = useMe();
  const people = useSeats(summary.seats);
  const tallies = useTallies();
  const other = people[0].id === me.id ? people[1] : people[0];
  const instant = useRef(readOnly || finish.view?.finishedAt !== undefined).current;
  const shown = useStaged(summary.rows.length + 1, 400, instant);
  const [all, setAll] = useState(false);
  const settled = shown > summary.rows.length;
  const ended = useRef(instant);
  useEffect(() => {
    if (instant || !shown) return;
    if (!settled) partySfx.stamp();
    else if (!ended.current) {
      ended.current = true;
      celebrate('shells');
    }
  }, [shown, settled, instant]);

  const totals = summary.rows.slice(0, shown).reduce<[number, number]>((sum, row) => [sum[0] + (row.pts?.[0] ?? 0), sum[1] + (row.pts?.[1] ?? 0)], [0, 0]);
  const moods = ([0, 1] as const).map((seat): OtterMood => (!settled ? 'curious' : summary.winner === seat ? 'smug' : 'delighted')) as [OtterMood, OtterMood];
  const names = people.map((who) => (who.id === me.id ? 'you' : who.name)) as [string, string];
  const lines = [
    ...(tallies.duels ? [`Duels between you: ${recordLine(tallies, me.id, other)}`] : []),
    ...(finish.receipt?.shells ? ['Same Shells for both of you.'] : []),
  ];
  const rows = resultRows(steps, summary.rows, people, me.id)
    .map((row, i) => (summary.rows.length >= DUEL_ROUNDS && i === DUEL_ROUNDS - 1 ? { ...row, tag: 'double' } : row));
  const last = steps[DUEL_ROUNDS];
  return (
    <div data-result="duel" className="flex flex-col gap-4">
      <ScoreStrip people={people} scores={totals} moods={moods} />
      {settled ? (
        <div className="tt-rise flex flex-col gap-4">
          <SummaryCard
            title={duelTitle(summary, names)} lines={lines}
            {...(finish.receipt ? { rewards: { shells: finish.receipt.shells, pearls: finish.receipt.pearls } } : {})}
            primary={primary}
            secondary={{ label: all ? 'Fold them up' : 'See every question', onPress: () => setAll(!all) }}
          />
          {summary.tb ? <Buoys tb={summary.tb} people={people} me={me.id} /> : null}
          <AskEachOther steps={steps} rows={summary.rows} people={people} finish={finish} />
        </div>
      ) : null}
      <ResultList rows={rows} shown={shown} openAll={all} />
      {settled && all && last?.num ? <p className="px-2 text-sm leading-snug text-ink-2">{last.q} {last.explain}</p> : null}
    </div>
  );
}
