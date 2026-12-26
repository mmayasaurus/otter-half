// The pictures of the rules sheet: the real dice, basket and track, with fixed values and nothing to tap.
import type { ReactElement, ReactNode } from 'react';
import { DiceTray, PipFace } from '@/kits/table-dice-kit';
import { RaceTrack } from '@/kits/table-shell-kit';
import { BasketArt, fillLevel } from './Basket';
import { ACTIONS, DEMO, fmt } from './content';
import type { DemoId } from './content';
import { CLASSIC, scoreSet } from './rules';

const Box = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="flex h-[200px] w-[328px] max-w-full flex-col items-center justify-center gap-2">{children}</div>
);
const Caption = ({ children }: { children: ReactNode }): ReactElement => <p className="px-2 text-center text-sm leading-snug text-ink-2">{children}</p>;
const Haul = ({ points, was }: { points: number; was?: number }): ReactElement => (
  <div className="flex items-center gap-3">
    <BasketArt level={fillLevel(points)} size={52} />
    {was !== undefined && <span className="nums font-display text-2xl text-ink-3 line-through">{fmt(was)}</span>}
    <span className="nums font-display text-3xl font-bold">{fmt(points)}</span>
  </div>
);

const NO = [false, false, false, false, false, false];
const ALL = [true, true, true, true, true, true];

/** Values come from the one scorer, so this page can never disagree with the table. */
const worth = (dice: number[]): string => fmt(scoreSet(dice, CLASSIC)!.points);
const ROWS: { dice: number[]; label: string }[][] = [
  [
    { dice: [1], label: DEMO.each.one }, { dice: [5], label: DEMO.each.one },
    ...[1, 2, 3, 4, 5, 6].map((face) => ({ dice: [face, face, face], label: '' })),
  ],
  [
    { dice: [4, 4, 4, 4], label: DEMO.each.four }, { dice: [4, 4, 4, 4, 4], label: DEMO.each.five }, { dice: [4, 4, 4, 4, 4, 4], label: DEMO.each.six },
    { dice: [1, 2, 3, 4, 5, 6], label: DEMO.each.straight }, { dice: [2, 2, 3, 3, 6, 6], label: DEMO.each.pairs }, { dice: [2, 2, 2, 5, 5, 5], label: DEMO.each.triples },
  ],
];

function ScoringTable(): ReactElement {
  return (
    <div className="flex h-[200px] w-[328px] max-w-full items-center justify-between gap-3" role="group" aria-label={DEMO.scoring}>
      {ROWS.map((rows, i) => (
        <ul key={i} className={i === 0 ? 'flex w-[42%] flex-col gap-0.5' : 'flex flex-1 flex-col gap-1'}>
          {rows.map((row) => (
            <li key={row.dice.join('')} className={i === 0 ? 'flex h-[23px] items-center justify-between' : 'flex h-[31px] items-center justify-between'}>
              <span className="min-w-0">
                <span className="flex gap-0.5">
                  {row.dice.map((v, j) => (
                    <span key={j} className="rounded-[4px] border border-line-strong bg-surface text-ink"><PipFace value={v} size={15} decorative={j > 0 && v === row.dice[j - 1]} /></span>
                  ))}
                  {i === 0 && row.label && <span className="ml-1 text-xs text-ink-2">{row.label}</span>}
                </span>
                {i === 1 && <span className="block text-[11px] leading-[13px] text-ink-2">{row.label}</span>}
              </span>
              <span className="nums text-sm font-bold">{worth(row.dice)}</span>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

const DEMOS: Record<DemoId, () => ReactElement> = {
  basket: () => (
    <Box>
      <DiceTray dice={[1, 4, 5, 3, 6, 2]} held={[true, false, true, false, false, false]} heldLabel={ACTIONS.picked} size={42} />
      <Haul points={scoreSet([1, 5], CLASSIC)!.points} />
      <Caption>{DEMO.basket}</Caption>
    </Box>
  ),
  scoring: ScoringTable,
  wave: () => (
    <Box>
      <DiceTray dice={[1, 5, 3, 5, 6, 1]} locked={[true, true, false, true, false, true]} size={42} />
      <Haul was={450} points={0} />
      <Caption>{DEMO.wave}</Caption>
    </Box>
  ),
  hot: () => (
    <Box>
      <DiceTray dice={[2, 6, 3, 2, 3, 6]} held={ALL} heldLabel={ACTIONS.picked} size={42} />
      <Haul points={scoreSet([2, 6, 3, 2, 3, 6], CLASSIC)!.points} />
      <Caption>{`${DEMO.hot} ${ACTIONS.roll(6, true)}.`}</Caption>
    </Box>
  ),
  last: () => (
    <Box>
      <RaceTrack target={CLASSIC.target} scores={[4700, 5150]} marks={[CLASSIC.target / 2]} />
      <DiceTray dice={[4, 4, 4, 5, 5, 2]} held={NO} size={42} />
      <Caption>{DEMO.last}</Caption>
    </Box>
  ),
};

export const demoOf = (id: DemoId): (() => ReactElement) => DEMOS[id];
