// After the last swap has settled: three facts, the rope, and the same Shells for both (spec 3.3).
import { Card } from '@/core/ui';
import { KelpRope, useKelpTug } from '@/kits/arcade-kit';
import { result } from '../content';
import { roundOf, type DuelState, type SeatNo } from '../rules/duel';

function Rope({ knot }: { knot: 'mine' | 'theirs' | undefined }) {
  return <KelpRope week={useKelpTug()} compact animateKnot={knot} />;
}

export function ResultCard({ state, mySeat, practice, moved, knot }: {
  state: DuelState;
  mySeat: SeatNo;
  practice: boolean;
  /** This board counts for the rope (it was played to the end). */
  moved: boolean;
  /** Only when the finish has just played on this screen. */
  knot: 'mine' | 'theirs' | undefined;
}) {
  const other: SeatNo = mySeat === 0 ? 1 : 0;
  const facts: Array<[string, number]> = [
    [result.rounds, roundOf(state)], [result.washedMine, state.gifted[other]], [result.best, state.bestSwap[mySeat]],
  ];
  return (
    <Card padded="sm" className="flex flex-col gap-2" data-testid="tot-result">
      <dl className="grid grid-cols-3 divide-x divide-line text-center">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end px-1">
            <dt className="text-xs leading-tight text-ink-2">{label}</dt>
            <dd className="font-display text-2xl font-semibold leading-tight nums">{value}</dd>
          </div>
        ))}
      </dl>
      {moved && !practice && <Rope knot={knot} />}
      {(practice || moved) && <p className="text-center text-sm text-ink-2">{practice ? result.practice : result.shells}</p>}
    </Card>
  );
}
