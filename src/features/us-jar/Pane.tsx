// One pane of the mosaic, cut and coloured the same on both phones (spec 4.8).
import { useMemo, type KeyboardEvent, type MouseEvent, type ReactElement } from 'react';
import { CARE_CURRENTS, type ThanksView } from '@/kits/us-common-kit';
import './jar.css';
import { glassFill, toneOf } from './glass';
import { cellShape, centroid, CHIP_SCALE, facetOf, fillOrder, nearestCell, scaleTo, viewBoxOf, type Cell, type PaneTemplate, type Point } from './mosaic';

const at = (pts: readonly Point[]): string => pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
const TOUCH_PX = 28;

export interface PaneProps {
  template: PaneTemplate;
  pieces: readonly ThanksView[];
  kept?: ReadonlySet<string>;
  marks?: boolean;
  /** Pieces to sparkle once. */
  isNew?(t: ThanksView): boolean;
  /** Makes the tiles buttons. */
  onPick?(t: ThanksView): void;
  labelOf?(t: ThanksView): string;
  label: string;
}

export function Pane({ template, pieces, kept, marks, isNew, onPick, labelOf, label }: PaneProps): ReactElement {
  const box = viewBoxOf(template);
  const cells = fillOrder(template);

  const pick = (e: MouseEvent<SVGSVGElement>): void => {
    if (!onPick) return;
    const r = e.currentTarget.getBoundingClientRect();
    const unit = box.w / r.width;
    const i = nearestCell(template, pieces.length, [box.x + (e.clientX - r.left) * unit, box.y + (e.clientY - r.top) * unit], TOUCH_PX * unit);
    if (i >= 0) onPick(pieces[i]);
  };

  return (
    <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} className="block h-auto w-full touch-manipulation" role={onPick ? 'group' : 'img'} aria-label={label} onClick={onPick ? pick : undefined}>
      <g fill="none" stroke="var(--oh-line-strong)" strokeOpacity="0.55" strokeWidth="1.3" strokeDasharray="5 4" strokeLinejoin="round">
        {cells.slice(pieces.length).map((c) => <polygon key={c.join()} vectorEffect="non-scaling-stroke" points={at(cellShape(template, c))} />)}
      </g>
      {pieces.map((t, i) => (
        <Tile key={t.id} t={t} template={template} cell={cells[i]} kept={kept?.has(t.id) ?? false} mark={marks ?? false} sparkle={isNew?.(t) ?? false} label={onPick ? labelOf?.(t) : undefined} onPick={onPick} />
      ))}
    </svg>
  );
}

function Tile({ t, template, cell, kept, mark, sparkle, label, onPick }: { t: ThanksView; template: PaneTemplate; cell: Cell; kept: boolean; mark: boolean; sparkle: boolean; label?: string; onPick?(t: ThanksView): void }): ReactElement {
  const { shape, middle } = useMemo(() => {
    const whole = cellShape(template, cell);
    const c = centroid(whole);
    return { shape: t.kind === 'stamp' ? scaleTo(whole, c, CHIP_SCALE) : whole, middle: c };
  }, [template, cell, t.kind]);
  const fill = glassFill(toneOf(t));
  const points = at(shape);
  const keys = (e: KeyboardEvent): void => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onPick?.(t);
  };
  return (
    <g className={onPick ? 'usj-tile' : undefined} data-piece={t.id} data-kept={kept || undefined} {...(onPick ? { role: 'button', tabIndex: 0, 'aria-label': kept ? `${label}, kept` : label, onKeyDown: keys } : {})}>
      <g className={sparkle ? 'usj-sparkle' : undefined}>
        <polygon points={points} style={{ fill, stroke: fill }} strokeWidth="0.8" strokeLinejoin="round" />
        <polygon points={at(facetOf(shape))} fill="#fff" fillOpacity="0.3" />
        {kept ? <polygon points={points} fill="none" stroke="var(--oh-shell)" strokeWidth="0.9" strokeLinejoin="round" /> : null}
        {mark && t.current ? <text x={middle[0]} y={middle[1]} fontSize="4.5" textAnchor="middle" dominantBaseline="central" aria-hidden="true">{CARE_CURRENTS[t.current].emoji}</text> : null}
      </g>
      {onPick ? <polygon className="usj-focus" points={points} strokeLinejoin="round" /> : null}
    </g>
  );
}
