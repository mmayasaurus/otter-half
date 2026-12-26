// The strip under the board: the three opening stones, then the two sides to pick from, then who plays which stone.
import { useLayoutEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { cx } from '@/core/ui';
import { Stone } from '@/kits/table-board-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { KEY, SPOKEN, fill } from './content';
import { OPENING_STONES, ownerOf, phaseOf, toneName, toneNext, type GomokuState, type Tone } from './rules';

const STONE_PX = 22;
const SLIDE_PX = 44;
const TONES = [1, 2] as const;
const HALF = 'flex min-h-11 min-w-0 flex-1 basis-34 items-center gap-1.5 px-2 text-left';

export interface StoneKeyProps {
  view: GomokuState;
  me: Seat;
  names: [string, string];
  /** Who owns dark once the choice that is being played has landed. */
  dark: Seat | null;
  /** The names are just finding their stones: ms for the way, 0 for no motion. */
  slideMs: number;
  /** The match ended or was called off: nobody goes next. */
  resting: boolean;
  /** I may pick a side now. */
  canPick: boolean;
  /** The side I have lined up, the one my partner is looking at, and the Tide's advice. */
  mine: Tone | null;
  theirs: Tone | null;
  hint: Tone | null;
  onTake(tone: Tone): void;
  /** Reports the height, which grows with the text size. */
  onHeight(px: number): void;
}

/** The opening as three little stones: placed, next, still to come. */
function OpeningRow({ placed }: { placed: number }): ReactElement {
  return (
    <span className="flex shrink-0 gap-0.5" aria-hidden="true" data-opening={placed}>
      {Array.from({ length: OPENING_STONES }, (_, i) => (
        <span key={i} className={cx('rounded-pill', i === placed && 'ring-2 ring-accent', i > placed && 'opacity-35')}>
          <Stone tone={toneName(i % 2 ? 2 : 1)} size={STONE_PX} />
        </span>
      ))}
    </span>
  );
}

export function StoneKey(p: StoneKeyProps): ReactElement {
  const { view, me, names, onHeight } = p;
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = (): void => {
      if (el.offsetHeight > 0) onHeight(el.offsetHeight);
    };
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [onHeight]);

  const settled = p.dark === null ? view : { ...view, dark: p.dark };
  const phase = phaseOf(settled);
  const chooser = otherSeat(view.opener);
  const next = toneNext(view);
  let label: string;
  let halves: ReactNode;

  if (phase === 'play') {
    const spoken = (tone: 1 | 2): string => (ownerOf(settled, tone) === me ? SPOKEN.you : names[ownerOf(settled, tone)!]);
    label = fill(SPOKEN.key, { D: spoken(1), L: spoken(2) });
    halves = TONES.map((tone) => {
      const owner = ownerOf(settled, tone)!;
      const goes = !p.resting && tone === next;
      return (
        <div key={tone} data-key={toneName(tone)} data-next={goes || undefined} className={cx(HALF, 'border-b-2', goes ? 'border-accent' : 'border-transparent')}>
          <Stone tone={toneName(tone)} size={STONE_PX} />
          <motion.span
            className="min-w-0 truncate text-sm font-bold text-ink" initial={p.slideMs ? { x: tone === 1 ? SLIDE_PX : -SLIDE_PX, opacity: 0.3 } : false}
            animate={{ x: 0, opacity: 1 }} transition={{ duration: p.slideMs / 1000, ease: 'easeOut' }}
          >
            {owner === me ? KEY.you : names[owner]}
          </motion.span>
        </div>
      );
    });
  } else if (phase === 'opening' && !p.resting) {
    label = SPOKEN.opening;
    halves = (
      <>
        <div className={HALF}>
          <OpeningRow placed={view.log.length} />
          <span className="text-xs font-bold text-ink">{fill(KEY.next, { T: toneName(next) })}</span>
        </div>
        <div className={cx(HALF, 'text-xs leading-4 font-semibold text-ink-2')}>
          <span>{me === chooser ? KEY.youPick : fill(KEY.theyPick, { N: names[chooser] })}</span>
        </div>
      </>
    );
  } else if (me === chooser && !p.resting) {
    label = SPOKEN.choice;
    halves = TONES.map((point) => {
      const tone = toneName(point);
      const picked = p.mine === tone;
      const title = fill(KEY.take, { T: tone });
      const then = tone === 'light' ? KEY.youNext : fill(KEY.theyNext, { N: names[view.opener] });
      return (
        <button
          key={tone} type="button" data-take={tone} aria-label={`${title}, ${then}`} aria-pressed={picked} aria-disabled={!p.canPick || undefined} onClick={() => p.onTake(tone)}
          className={cx(
            HALF, 'rounded-control border-2 transition-colors active:bg-surface-2', picked ? 'border-primary bg-primary-soft' : p.hint === tone ? 'border-dashed border-primary bg-surface' : 'border-line-strong bg-surface',
          )}
        >
          <Stone tone={tone} size={STONE_PX} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm leading-4 font-bold text-ink">{title}</span>
            <span className="block text-xs leading-4 text-ink-2">{then}</span>
          </span>
          {picked && (
            <motion.span initial={p.slideMs ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.14 }} className="shrink-0 text-xs font-bold text-primary">
              {KEY.you}
            </motion.span>
          )}
        </button>
      );
    });
  } else {
    label = SPOKEN.choice;
    halves = TONES.map((point) => (
      <div key={point} data-looking={p.theirs === toneName(point) || undefined} className={cx(HALF, 'rounded-control', p.theirs === toneName(point) && 'bg-surface-2')}>
        <Stone tone={toneName(point)} size={STONE_PX} />
        <span className="text-sm font-bold text-ink-2">{KEY.unknown}</span>
      </div>
    ));
  }

  const buttons = phase === 'choice' && me === chooser && !p.resting;
  return (
    <div
      ref={box} role="group" aria-label={label} data-stone-key={phase}
      className={cx('mt-2 flex w-full max-w-md flex-wrap', buttons ? 'gap-2' : 'overflow-hidden rounded-control border border-line bg-surface')}
    >
      {halves}
    </div>
  );
}
