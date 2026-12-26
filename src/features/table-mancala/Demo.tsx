// The four pictures of the rules sheet: the real board, with fixed counts and nothing to tap.
import type { ReactElement } from 'react';
import { Board } from '@/kits/table-board-kit';
import type { Mark } from '@/kits/table-board-kit';
import { Chip, MyBand, PITS, chipFor, heaps, landingMarks } from './board';
import type { DemoId } from './content';
import { CLASSIC, game, preview } from './rules';
import type { House, MancalaState } from './rules';

const start = game.setup(CLASSIC, { seed: 'demo', n: 0 }, { firstSeat: 0 });
const at = (pits: number[]): MancalaState => ({ ...start, pits });

interface Picture { state: MancalaState; house?: House; chip?: boolean; label: string }
const PICTURES: Record<DemoId, Picture> = {
  sow: { state: start, house: 2, label: 'Four pebbles sown from house 3, the last one landing in your store.' },
  // the same sowing, one move later: house 6 is the next one that ends at home
  again: { state: at([4, 4, 0, 5, 2, 5, 1, 4, 4, 4, 4, 4, 4, 0]), house: 4, chip: true, label: 'Two pebbles in house 5 end in your store. You go again.' },
  scoop: { state: at([4, 5, 5, 5, 0, 5, 1, 0, 6, 5, 5, 5, 5, 0]), house: 0, chip: true, label: 'Four pebbles from house 1 end in your empty house 5 and scoop 7.' },
  'last-row': { state: at([0, 0, 0, 0, 0, 0, 22, 0, 3, 0, 1, 2, 0, 20]), label: 'Your row is empty. The six pebbles left belong to the other row.' },
};

function Demo({ id }: { id: DemoId }): ReactElement {
  const { state, house, chip, label } = PICTURES[id];
  const p = house === undefined ? null : preview(state, house, 0);
  const marks: Mark[] = p ? landingMarks(p, 0) : [];
  const text = chip && p ? chipFor(p) : null;
  return (
    // the box is 328 by 200, so the board gives up a little width to fit its height
    <div className="mx-auto w-[300px] max-w-full" style={{ ['--table-view-h' as string]: '200px' }}>
      <Board geometry={PITS} tokens={heaps(state.pits)} marks={marks} underlay={<MyBand />} label={label} overlay={p && text && <Chip cell={p.to} flip={false}>{text}</Chip>} />
    </div>
  );
}

export const demoOf = (id: DemoId): (() => ReactElement) => () => <Demo id={id} />;
