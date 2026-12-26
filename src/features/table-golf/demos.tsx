// The six small pictures of the rules pages (328 x 200 px). The moving ones loop; without motion they show their last frame.
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { HIDDEN } from '@/kits/table-core-kit';
import { PlayingCard, parseCards } from '@/kits/table-cards-kit';
import { Grid } from './Cards';
import { DEMO_LABELS, STRIP, stroke, type DemoId } from './content';
import { CELLS, cardStrokes, columnStrokes, gridStrokes, showing } from './rules';

/** Goes round `frames` times in a row, each frame `ms` long; the last one stays longer. */
function useFrames(frames: number, ms: number): number {
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (still) return;
    const timer = setTimeout(() => setAt((n) => (n + 1) % frames), at === frames - 1 ? ms * 2 : ms);
    return () => clearTimeout(timer);
  }, [at, frames, ms, still]);
  return still ? frames - 1 : at;
}

const Picture = ({ id, children, className }: { id: DemoId; children: ReactNode; className?: string }): ReactElement => (
  <div role="img" aria-label={DEMO_LABELS[id]} className="flex size-full items-center justify-center p-3" data-demo={id}>
    <div aria-hidden="true" className={cx('flex items-center justify-center', className)}>{children}</div>
  </div>
);
const Note = ({ children, strong }: { children: ReactNode; strong?: boolean }): ReactElement => (
  <span className={cx('nums text-sm leading-tight font-bold', strong ? 'text-primary' : 'text-ink-2')}>{children}</span>
);

const SIX = parseCards('5D 9S QH 6C KS 3H');
const upTo = (...cells: number[]): boolean[] => CELLS.map((c) => cells.includes(c));

function TurnUp(): ReactElement {
  const at = useFrames(3, 900);
  const up = [upTo(), upTo(0), upTo(0, 4)][at]!;
  return (
    <Picture id="turnUp" className="flex-col gap-2">
      <Grid zone="demo-up" who="" cards={SIX} up={up} width={52} flip />
      <Note>{STRIP.showing(showing(SIX, up), 0).split(' · ')[0]}</Note>
    </Picture>
  );
}

const BEFORE = parseCards('5D ?? QH ?? KS ??');
const DRAWN = parseCards('4C')[0]!;
function Turn(): ReactElement {
  const at = useFrames(4, 1000);
  const swapped = at >= 2;
  const cards = BEFORE.map((c, i) => (i === 2 && swapped ? DRAWN : c));
  return (
    <Picture id="turn" className="gap-6">
      <div className="flex flex-col items-center gap-3">
        <span className="relative block">
          <PlayingCard id={HIDDEN} size={46} />
          {at === 1 && <span className="absolute -top-2 left-1 rounded-md shadow-pop"><PlayingCard id={DRAWN} size={46} /></span>}
        </span>
        <PlayingCard key={swapped ? 'after' : 'before'} id={parseCards(swapped ? 'QH' : '9D')[0]!} size={46} />
      </div>
      <Grid
        zone="demo-turn" who="" cards={cards} up={cards.map((c) => c !== HIDDEN)} width={48} flip={false}
        look={(cell) => ({ picked: at === 1 && cell === 2, incoming: at === 1 && cell === 2 ? DRAWN : undefined, fresh: swapped && cell === 2 })}
      />
    </Picture>
  );
}

const Values = (): ReactElement => (
  <Picture id="values" className="max-w-[270px] flex-wrap gap-x-3 gap-y-2">
    {parseCards('KS 2H AC 7D TS JH QC').map((card) => (
      <span key={card} className="flex w-11 flex-col items-center gap-1">
        <PlayingCard id={card} size={44} />
        <Note strong={cardStrokes(card) <= 0}>{stroke(cardStrokes(card))}</Note>
      </span>
    ))}
  </Picture>
);

function Columns(): ReactElement {
  return (
    <Picture id="columns" className="gap-9">
      {(['QS QD', '2C 2H'] as const).map((text) => {
        const [a, b] = parseCards(text) as [number, number];
        return (
          <span key={text} className="flex flex-col items-center gap-2.5">
            <span className="flex flex-col gap-1.5 rounded-xl border-[3px] border-primary bg-primary-soft p-1">
              <PlayingCard id={a} size={48} />
              <PlayingCard id={b} size={48} />
            </span>
            <Note><s className="opacity-70">{stroke(cardStrokes(a) + cardStrokes(b))}</s> <span className="text-primary">{stroke(columnStrokes(a, b))}</span></Note>
          </span>
        );
      })}
    </Picture>
  );
}

const CLOSING = parseCards('5D KH 3S 5S 2C 6H');
function Last(): ReactElement {
  const at = useFrames(3, 1100);
  return (
    <Picture id="last" className="flex-col gap-3">
      <Grid zone="demo-last" who="" cards={CLOSING} up={at === 0 ? upTo(0, 1, 2, 3, 4) : upTo(...CELLS)} width={48} flip />
      <span className={cx('rounded-control bg-accent px-3 py-1 font-display text-sm font-bold text-accent-ink transition-opacity duration-300', at < 2 && 'opacity-0')}>{STRIP.lastMine}</span>
    </Picture>
  );
}

const HOLES: readonly [number, number][] = [[gridStrokes(CLOSING) - 2, 1], [11, 16], [2, 7]];
function Holes(): ReactElement {
  const sums = HOLES.reduce((t, h) => [t[0] + h[0], t[1] + h[1]] as [number, number], [0, 0] as [number, number]);
  return (
    <Picture id="holes">
      <table className="nums w-56 text-center">
        <thead><tr className="text-sm text-ink-2"><td /><th>You</th><th>Them</th></tr></thead>
        <tbody>
          {HOLES.map(([a, b], i) => (
            <tr key={i} className="border-t border-line">
              <th className="py-1 text-left text-sm font-semibold">Hole {i + 1}</th><td>{a}</td><td>{b}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-line-strong font-display text-xl font-bold"><th className="py-1 text-left text-sm">Fewest wins</th><td className="text-primary">{sums[0]}</td><td>{sums[1]}</td></tr>
        </tbody>
      </table>
    </Picture>
  );
}

export const demos: Record<DemoId, () => ReactElement> = { turnUp: TurnUp, turn: Turn, values: Values, columns: Columns, last: Last, holes: Holes };
