// "Story so far": everything read on the way here. Looking back never moves anybody's place.
import type { JSX } from 'react';
import { Sheet } from '@/core/ui';
import { nodeOf, stopKind } from '../logic/walk';
import { fill, passedOn } from '../logic/text';
import { forkLine } from '../logic/book';
import { otherSeat } from '../logic/resolve';
import { READER, tell } from '../strings';
import type { ReaderModel } from '../hooks/model';
import type { TextSize } from '../types';
import { MyHalf } from './SplitPanel';
import { PageText } from './PageText';

export function SoFar({ model, size, open, onClose }: { model: ReaderModel; size: TextSize; open: boolean; onClose: () => void }): JSX.Element {
  const { tale, walk, names, seat, other } = model;
  const pages = walk.path.slice(0, model.page).map((id, p) => ({ node: nodeOf(tale, id), stop: walk.stops.find((s) => s.page === p) }));
  return (
    <Sheet open={open} onClose={onClose} title={READER.soFar} size="full">
      {pages.length === 0 ? <p className="py-6 text-center text-ink-2">{READER.soFarEmpty}</p> : (
        <ol className="flex flex-col gap-6 pb-4">
          {pages.map(({ node, stop }) => {
            const line = stop ? forkLine(node, stop) : null;
            const pair = stop ? model.pairs[stop.slot] : undefined;
            const split = stopKind(node) === 'split' && pair;
            const theirs = split ? passedOn(node, otherSeat(seat), pair[otherSeat(seat)]) : null;
            const mine = split ? passedOn(node, seat, pair[seat]) : null;
            return (
              <li key={node.id} className="flex flex-col gap-3">
                <PageText paragraphs={node.text.map((t) => fill(t, names))} size={size} />
                {split ? (
                  <>
                    <MyHalf model={{ ...model, node }} size={size} tearing={false} />
                    <p className="text-center text-[0.9375rem] font-bold text-ink-2">{mine === null ? tell.mine : `“${fill(mine, names)}”`}</p>
                    <p className="text-center text-[0.9375rem] font-bold text-ink-2">
                      {`${other.name}: ${theirs === null ? tell.theirs : `“${fill(theirs, names)}”`}`}
                    </p>
                  </>
                ) : null}
                {line ? <p className="text-center font-display text-[1rem] font-semibold italic text-tone">{fill(line, names)}</p> : null}
              </li>
            );
          })}
        </ol>
      )}
    </Sheet>
  );
}
