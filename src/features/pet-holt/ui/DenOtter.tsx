// An otter at home: sitting, writing, weaving or under a blanket; a tap gets a little sound and a line (spec 4.9).
import { memo, useEffect, useRef, useState } from 'react';
import { now } from '@/core/sdk';
import { Otter, OtterReaction } from '@/kits/pet-otter-kit';
import { BUBBLES, type BubbleMood } from '../content/lines';
import { pickBy } from '../logic/hash';
import type { OtterSpot } from '../logic/otters';
import { FLOOR_LINE } from '../logic/rooms';
import { Z_OTTER } from './Piece';
import { useOnScreen } from './useOnScreen';

const HEIGHT = 3;

export interface DenOtterProps {
  spot: OtterSpot;
  cell: number;
  cols: number;
  label: string;
  mine: boolean;
  quiet: boolean;
  still: boolean;
  /** somebody is arranging this room: watch, and leave the touches alone */
  watching?: boolean;
  cheer?: boolean;
  /** degrees the watcher leans toward the dragged piece */
  lean?: number;
}

/** An otter that only leans does not have to be drawn again. */
const StillOtter = memo(Otter);

export const DenOtter = memo(function DenOtter({ spot, cell, cols, label, mine, quiet, still, watching, cheer, lean = 0 }: DenOtterProps) {
  const [reacting, setReacting] = useState(false);
  const [line, setLine] = useState<string | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  useOnScreen(bubble, line);
  useEffect(() => {
    if (line === null) return;
    const timer = setTimeout(() => setLine(null), 3600);
    return () => clearTimeout(timer);
  }, [line]);

  const napping = spot.pose === 'nap-blanket';
  const size = HEIGHT * cell;
  // the drawing is square and three cells tall; the otter itself fills the middle two
  const x = (watching ? (spot.x + 1 < cols / 2 ? Math.max(0, spot.x - 1) : Math.min(cols - 2, spot.x + 1)) : spot.x) - 0.5;
  const top = FLOOR_LINE.otter * cell - size * 0.94;
  const mood: BubbleMood = watching ? 'watch' : spot.together ? 'together' : spot.pose === 'write' ? 'write' : spot.pose === 'weave' ? 'weave' : 'sit';
  const side = x + 1.5 > cols / 2 ? 'right' : 'left';

  const tap = () => {
    if (watching) return;
    if (!napping) setReacting(true);
    setLine(napping ? '' : pickBy(BUBBLES[mood], `${spot.memberId}|${now()}`));
  };

  return (
    <div className="holt-abs holt-slide" style={{ width: size, height: size, zIndex: Z_OTTER, transform: `translate3d(${x * cell}px, ${top}px, 0)`, pointerEvents: watching ? 'none' : undefined }}>
      <button type="button" className="holt-hit absolute inset-y-0 rounded-card" style={{ left: '17%', right: '17%' }} aria-label={label} onClick={(e) => { e.stopPropagation(); tap(); }} data-otter={spot.memberId} disabled={watching} />
      <div className="pointer-events-none absolute inset-0" style={{ transform: `rotate(${lean + (spot.together ? (spot.facing === 'right' ? 3 : -3) : 0)}deg)`, transformOrigin: '50% 90%' }}>
        {reacting && !still
          ? <OtterReaction memberId={spot.memberId} call={mine ? 'chirp' : 'coo'} size={size} silent={quiet} onDone={() => setReacting(false)} />
          : (
            <StillOtter
              memberId={spot.memberId} size={size} facing={spot.facing} animate={!still}
              pose={cheer ? 'cheer' : watching && !napping ? 'sit' : spot.pose} face={watching && !napping ? 'curious' : spot.face}
            />
          )}
      </div>
      {line !== null && (
        <div ref={bubble} className="holt-bubble pointer-events-none absolute z-10 flex w-max justify-center" style={{ bottom: '96%', [side]: 0, transformOrigin: `${side === 'left' ? '30%' : '70%'} 100%` }}>
          <span className="max-w-44 rounded-card border border-line bg-surface px-3 py-1.5 text-sm text-ink shadow-pop" role="status">
            {line === '' ? <span aria-label="Fast asleep" className="flex items-end gap-1.5 py-1">{[6, 8, 10].map((d) => <span key={d} className="rounded-full border-2 border-line-strong" style={{ width: d, height: d }} />)}</span> : line}
          </span>
        </div>
      )}
    </div>
  );
});
