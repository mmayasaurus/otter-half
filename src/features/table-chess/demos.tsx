// The six little boards of the rules pages. Two of them move; with reduced motion they show the move as a finished one.
import { useEffect, useMemo, useRef, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Board, ChessPiece, squareGrid, useBoardAnimator } from '@/kits/table-board-kit';
import type { BoardAnim, Mark, MarkKind, Token } from '@/kits/table-board-kit';
import { useComfort } from '@/kits/table-core-kit';
import { pieceArt, type Kind } from './pieces';

const SMALL = squareGrid(4, 8, { checkered: true });
const TONES: ['light', 'dark'] = ['light', 'dark'];
const LOOK_MS = 900;
const HOLD_MS = 1100;

/** 'K28 k6': letters as in a FEN, capitals are light; the number is the cell, row by row from the top left. */
const men = (text: string): Token[] =>
  text.split(' ').map((m) => {
    const letter = m[0]!;
    return { id: m, cell: Number(m.slice(1)), side: letter === letter.toUpperCase() ? 0 : 1, kind: letter.toUpperCase() as Kind };
  });
const marks = (kind: MarkKind, ...cells: number[]): Mark[] => cells.map((cell) => ({ cell, kind }));

function Demo({ label, pieces, marked = [], loop, lying }: { label: string; pieces: string; marked?: Mark[]; loop?: BoardAnim[]; lying?: number }): ReactElement {
  const [comfort] = useComfort();
  const reduced = useReducedMotion();
  const anim = useBoardAnimator(comfort.speed);
  const tokens = useMemo(() => men(pieces), [pieces]);
  const renderToken = useMemo(() => (lying === undefined ? undefined : pieceArt(TONES, { cell: lying, falling: false })), [lying]);
  const moves = loop !== undefined && comfort.speed !== 'off' && !reduced;
  const steps = useRef(loop);

  useEffect(() => {
    if (!moves) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const show = (): void => {
      void anim.run((steps.current ?? []).map((s) => ({ ...s, sfx: false as const })), { paw: null }).then(() => {
        if (live) timer = setTimeout(rest, HOLD_MS);
      });
    };
    const rest = (): void => {
      anim.release();
      timer = setTimeout(show, LOOK_MS);
    };
    timer = setTimeout(show, LOOK_MS);
    return () => {
      live = false;
      clearTimeout(timer);
      anim.release();
    };
  }, [anim, moves]);

  return (
    <div className="w-full">
      <Board geometry={SMALL} tokens={tokens} marks={marked} anim={anim} label={label} tones={TONES} renderToken={renderToken} />
    </div>
  );
}

const Mate = (): ReactElement => (
  <Demo label="A light rook on the back row traps the dark king behind its own pawns" pieces="k6 p13 p14 p15 R3 K28" lying={6} marked={[...marks('last-to', 3), ...marks('threat', 6)]} />
);
const Knight = (): ReactElement => (
  <Demo label="A light knight and the squares it can reach, jumping over pawns" pieces="N19 P18 P20 P27 p13" marked={[...marks('selected', 19), ...marks('legal', 2, 4, 9, 25, 29), ...marks('capture', 13)]} />
);
const Castling = (): ReactElement => (
  <Demo
    label="The king moves two squares and the rook hops over" pieces="K28 R31 P21 P22 P23 P19 P12" marked={marks('last-to', 30)}
    loop={[{ t: 'move', token: 'K28', to: 30 }, { t: 'move', token: 'R31', to: 29, with: true, delay: 80 }]}
  />
);
const Passing = (): ReactElement => (
  <Demo
    label="A pawn jumps two squares and is captured as if it had moved one" pieces="p3 P20 p1 p5 P30" marked={marks('last-to', 11)}
    loop={[{ t: 'move', token: 'p3', to: 19 }, { t: 'move', token: 'P20', to: 11, delay: 350 }, { t: 'remove', cell: 19, token: 'p3', with: true, delay: 180 }]}
  />
);
const Stalemate = (): ReactElement => (
  <Demo label="The dark king is not in check but every square around it is watched" pieces="k7 Q22 K27" marked={marks('miss', 6, 14, 15)} />
);

function Postcard(): ReactElement {
  const card = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    const slide = card.current?.animate?.(
      [{ transform: 'translateX(120%) rotate(9deg)', opacity: 0 }, { transform: 'translateX(-2%) rotate(-3.5deg)', opacity: 1, offset: 0.75 }, { transform: 'rotate(-2deg)' }],
      { duration: 700, delay: 250, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' },
    );
    return () => slide?.cancel();
  }, [reduced]);
  return (
    <div
      ref={card} role="img" aria-label="A postcard that says: He looked lonely back there"
      className="flex h-[136px] w-[232px] -rotate-2 overflow-hidden rounded-card border border-line-strong bg-surface shadow-card"
    >
      <p className="flex flex-1 items-center border-r border-dashed border-line-strong p-3 font-display text-base leading-snug">He looked lonely back there.</p>
      <div className="flex w-[84px] flex-col items-end gap-3 p-2.5">
        <span className="flex size-12 items-center justify-center rounded-[4px] border-2 border-dashed border-line-strong bg-accent-soft">
          <ChessPiece kind="N" tone="light" size={38} />
        </span>
        {[0, 1, 2].map((i) => <span key={i} className="h-0.5 w-full rounded-pill bg-line-strong" />)}
      </div>
    </div>
  );
}

/** In the order of `RULES_TEXT`. */
export const DEMOS: readonly (() => ReactElement)[] = [Mate, Knight, Castling, Passing, Stalemate, Postcard];
