// The little beaches on the rules pages: pictures, not games.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Board, rippleFlips, squareGrid, useBoardAnimator, type Mark, type Token } from '@/kits/table-board-kit';
import { useComfort } from '@/kits/table-core-kit';
import type { Picture } from './content';
import { TurnRings } from './parts';

const HEIGHT_PX = 176;
const MAX_CELL_PX = 48;
const PAUSE_MS = 900;

function Demo({ picture }: { picture: Picture }): ReactElement {
  const [comfort] = useComfort();
  const reduced = useReducedMotion();
  const [played, setPlayed] = useState(false);
  const moving = picture.plays === true && comfort.speed !== 'off' && !reduced;
  const anim = useBoardAnimator(comfort.speed, { until: played });

  const { g, before, after, spot, turns, extra } = useMemo(() => {
    const rows = picture.rows.length;
    const cols = picture.rows[0]!.length;
    const id = ([r, c]: [number, number]): number => r * cols + c;
    const pebble = (cell: number, side: 0 | 1): Token => ({ id: `c${cell}`, cell, side, kind: 'stone' });
    const tokens = [...picture.rows.join('')].flatMap((mark, cell) => (mark === 'D' ? [pebble(cell, 0)] : mark === 'L' ? [pebble(cell, 1)] : []));
    const target = picture.play ? id(picture.play) : null;
    const flipped = (picture.turns ?? []).map(id);
    const marks: Mark[] = [
      ...(picture.careful ?? []).map((c): Mark => ({ cell: id(c), kind: 'threat' })),
      ...(picture.dots ?? []).map((c): Mark => ({ cell: id(c), kind: 'legal' })),
    ];
    return {
      g: squareGrid(rows, cols), before: tokens, spot: target, turns: flipped, extra: marks,
      after: target === null ? tokens : [...tokens.map((t) => (flipped.includes(t.cell) ? pebble(t.cell, 0) : t)), pebble(target, 0)],
    };
  }, [picture]);

  useEffect(() => {
    if (!moving || spot === null) return;
    let gone = false;
    const timer = setTimeout(() => {
      const steps = [{ t: 'place' as const, token: `c${spot}`, cell: spot, side: 0 as const, kind: 'stone' }, ...rippleFlips(g, spot, turns, 0)];
      void anim.run(steps.map((s) => ({ ...s, sfx: false as const }))).then(() => {
        if (!gone) setPlayed(true);
      });
    }, PAUSE_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [moving, spot, g, turns, anim]);

  const waiting = spot !== null && !played;
  const marks: Mark[] = waiting
    ? [...extra, { cell: spot, kind: 'ghost', side: 0, token: { kind: 'stone' } }]
    : spot !== null ? [{ cell: spot, kind: 'last-to' }, ...turns.map((cell): Mark => ({ cell, kind: 'last-from' }))] : extra;
  const cell = Math.min(MAX_CELL_PX, HEIGHT_PX / picture.rows.length);
  return (
    <div style={{ width: cell * picture.rows[0]!.length }}>
      <Board
        geometry={g} tokens={played ? after : before} marks={marks} anim={anim} piece="stone" label={picture.label}
        underlay={waiting && !anim.busy ? <TurnRings g={g} cells={turns} /> : undefined}
      />
    </div>
  );
}

export const demoOf = (picture: Picture) => (): ReactElement => <Demo picture={picture} />;
