// The pictures of the rules sheet: the real dice and drawers, with fixed values and nothing to tap.
import type { ReactElement, ReactNode } from 'react';
import { DiceTray } from '@/kits/table-dice-kit';
import { cx } from '@/core/ui';
import { DEMO, boxName } from './content';
import type { DemoId } from './content';
import { BonusDrawer } from './Drawers';
import { Limpet, MiniDice, PatternMark, SeatMark } from './marks';
import { BOXES, FIVE, FOUR, HOUSE, LONG, SHORT, points } from './points';
import type { Box, Card } from './points';
import './yacht.css';

const Picture = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="flex h-[200px] w-[328px] max-w-full flex-col items-center justify-center gap-3">{children}</div>
);
const Caption = ({ children }: { children: ReactNode }): ReactElement => <p className="px-2 text-center text-sm leading-snug text-ink-2">{children}</p>;

function Front({ box, value }: { box: Box; value: number | null }): ReactElement {
  return (
    <span className={cx('flex h-[52px] flex-col justify-between rounded-[9px] px-1.5 pt-1 pb-0.5', value === null ? 'ty-drawer' : 'ty-drawer ty-in')}>
      <span className="flex justify-between text-[12px] leading-[13px] font-bold text-ink-2">{boxName(box)}<PatternMark box={box} /></span>
      <span className="flex h-[21px] items-end gap-1">
        {value === null ? <span className="ty-knob mb-1 ml-0.5 size-2.5 rounded-pill" /> : <span className="nums font-display text-[19px] leading-[21px] font-bold">{value}</span>}
        {value === 0 && <Limpet />}
      </span>
    </span>
  );
}

/** Worth comes from the real rules, so this page can never disagree with the table. */
const EXAMPLES: [Box, number[]][] = [
  [3, [4, 4, 4, 1, 6]], [FOUR as Box, [5, 5, 5, 5, 2]], [HOUSE as Box, [3, 3, 3, 6, 6]], [SHORT as Box, [2, 3, 4, 5, 5]], [LONG as Box, [1, 2, 3, 4, 5]], [FIVE as Box, [6, 6, 6, 6, 6]],
];
const PART: Card = BOXES.map((b) => [3, 6, 12, 12, 15][b] ?? null);
const PAIR = [9, 4];

const DEMOS: Record<DemoId, () => ReactElement> = {
  hold: () => (
    <Picture>
      <DiceTray dice={[6, 2, 6, 3, 6]} held={[true, false, true, false, true]} size={50} />
      <Caption>{DEMO.hold}</Caption>
    </Picture>
  ),
  drawers: () => (
    <Picture>
      <div className="ty-chest grid w-[300px] max-w-full grid-cols-3 gap-[5px] rounded-control p-[5px]">
        <Front box={5} value={18} /><Front box={LONG as Box} value={0} /><Front box={HOUSE as Box} value={null} />
      </div>
      <Caption>{DEMO.drawers}</Caption>
    </Picture>
  ),
  worth: () => (
    <Picture>
      <ul className="flex w-full flex-col gap-1.5 px-4">
        {EXAMPLES.map(([box, dice]) => (
          <li key={box} className="flex items-center gap-3">
            <MiniDice dice={dice} size={20} />
            <span className="flex-1 text-sm">{boxName(box)}</span>
            <span className="nums font-display font-bold">{points(dice, box)}</span>
          </li>
        ))}
      </ul>
    </Picture>
  ),
  bonus: () => (
    <Picture>
      <div className="ty-chest grid h-[66px] w-[230px] grid-cols-2 rounded-control p-[5px]"><BonusDrawer card={PART} /></div>
      <Caption>{DEMO.bonus}</Caption>
    </Picture>
  ),
  pace: () => (
    <Picture>
      <div className="flex w-[240px] flex-col gap-3">
        {PAIR.map((full, i) => (
          <span key={i} className="flex items-center gap-2 text-ink-2">
            <SeatMark seat={i === 0 ? 0 : 1} size={12} />
            <span className="ty-chest flex flex-1 gap-1 rounded-lg p-1.5">
              {Array.from({ length: 13 }, (_, n) => <span key={n} className={cx('h-5 flex-1 rounded-[3px]', n < full ? 'ty-drawer ty-in' : 'ty-drawer')} />)}
            </span>
          </span>
        ))}
      </div>
      <Caption>{DEMO.pace}</Caption>
    </Picture>
  ),
};

export const demoOf = (id: DemoId): (() => ReactElement) => DEMOS[id];
