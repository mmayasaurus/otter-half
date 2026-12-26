// The view of the gallery's table. There is no shell here to hand it one batch of events at a time, so it keeps the
// position on show itself, and swaps and releases together. A game under the shell uses the README's wiring instead.
import { useEffect, useRef, useState } from 'react';
import { Button, toast } from '@/core/ui';
import { Hand } from './Hand';
import { OpponentHand } from './OpponentHand';
import { Pile } from './Pile';
import { useCardAnimator } from './animator';
import { stepsBetween, type TableMove, type TableState } from './sandboxTable';
import { useCardStyle } from './style';
import type { Seat } from './types';
import { useHandOrder } from './useHandOrder';
import { useHandSelection } from './useHandSelection';

export function SandboxTable(p: {
  view: TableState;
  me: Seat;
  tableKey: string;
  otherName: string;
  thinking?: boolean;
  onMove(m: TableMove): void;
  onDeal(): void;
}) {
  const { speed } = useCardStyle();
  const other: Seat = p.me === 0 ? 1 : 0;
  const [shown, setShown] = useState(p.view);
  const shownRef = useRef(shown);
  const { run, release, skip, busy, layer } = useCardAnimator(speed);

  useEffect(() => {
    const before = shownRef.current;
    if (before === p.view) return;
    let live = true;
    const steps = stepsBetween(before, p.view, p.me);
    if (before.cur.seed !== p.view.cur.seed) {
      // A new deal starts from an empty table.
      const cleared: TableState = { ...p.view, hands: [[], []] };
      shownRef.current = cleared;
      setShown(cleared);
    }
    const start = setTimeout(() => {
      void run(steps, { quiet: p.view.turn === p.me && !p.view.drew }).then(() => {
        if (!live) return;
        shownRef.current = p.view;
        setShown(p.view);
        release();
      });
    }, 0);
    return () => {
      live = false;
      clearTimeout(start);
    };
  }, [p.view, p.me, run, release]);

  const mine = shown.turn === p.me && !busy;
  const order = useHandOrder(p.tableKey, shown.hands[p.me]);
  const canDiscard = mine && shown.drew;
  const sel = useHandSelection({
    cards: order.ordered,
    playable: canDiscard ? undefined : [],
    onPlay: (card) => p.onMove({ t: 'discard', card }),
    onIllegal: () => toast(shown.turn === p.me ? 'Draw first, then let one go.' : `It is ${p.otherName}'s turn. Arrange away.`),
  });
  const draw = (from: 'stock' | 'discard') => () => p.onMove({ t: 'draw', from });
  const canDraw = mine && !shown.drew;

  return (
    <div className="relative flex flex-col gap-3" onPointerDownCapture={() => busy && skip()}>
      <OpponentHand count={shown.hands[other].length} name={p.otherName} thinking={p.thinking ?? (!busy && shown.turn === other)} />
      <div className="flex items-start justify-center gap-7 pt-1">
        <Pile label="Stock" faceDown count={shown.stock.length} action="Draw" glow={canDraw} disabled={!canDraw} onTap={draw('stock')} />
        <Pile
          label="Discard"
          cards={shown.discard}
          count={shown.discard.length}
          action={canDiscard ? 'Let go' : 'Take'}
          glow={canDiscard && sel.lifted !== null}
          disabled={!mine || (shown.drew && sel.lifted === null)}
          onTap={() => (shown.drew && sel.lifted !== null ? sel.onPlay(sel.lifted) : draw('discard')())}
        />
      </div>
      <Hand
        cards={order.ordered}
        selected={sel.selected}
        onTap={sel.onTap}
        onPlay={sel.onPlay}
        onReorder={order.setOrder}
        sortButton
        sortMode={order.mode}
        onSort={order.sortBy}
        newest={order.newest}
        disabled={!canDiscard}
      />
      <p className="text-center text-sm text-ink-2" aria-live="polite">
        {shown.turn === p.me ? (shown.drew ? 'Your turn: let one card go.' : 'Your turn: draw from either pile.') : `${p.otherName} is up.`}
      </p>
      <div className="flex justify-center">
        <Button variant="secondary" size="sm" onClick={p.onDeal}>
          Deal again
        </Button>
      </div>
      {layer}
    </div>
  );
}
