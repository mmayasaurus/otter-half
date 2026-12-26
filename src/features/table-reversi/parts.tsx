// The small things around the pebbles: the strip above the beach, the rings of a preview, the note about a skipped turn.
import { useEffect, type ReactElement } from 'react';
import { AnimatePresence, motion, useAnimate } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { Stone, cellCenter, useBoardLook, type Geometry, type Tone } from '@/kits/table-board-kit';

/** Broken rings around every pebble that would turn. Goes under the pebbles, so they stay easy to read. */
export function TurnRings({ g, cells }: { g: Geometry; cells: readonly number[] }): ReactElement {
  const { theme } = useBoardLook();
  return (
    <g fill="none" stroke={theme.mark} strokeWidth={5} strokeLinecap="round" data-turn-rings={cells.length}>
      {cells.map((cell) => {
        const [x, y] = cellCenter(g, cell);
        return <circle key={cell} cx={x} cy={y} r={46} strokeDasharray="17 12" />;
      })}
    </g>
  );
}

/** Whose beach it is, without a word or a number: dark fills in from the left, light from the right. */
function BalanceBar({ dark, light, spots, wave }: { dark: number; light: number; spots: number; wave: number }): ReactElement {
  const { style } = useBoardLook();
  const reduced = useReducedMotion();
  const [bar, animate] = useAnimate<HTMLDivElement>();
  useEffect(() => {
    if (wave > 0 && !reduced) void animate(bar.current, { scaleY: [1, 2, 1] }, { duration: 1.1, ease: 'easeInOut' });
  }, [wave, reduced, animate, bar]);
  const share = (n: number): string => `${(100 * n) / spots}%`;
  return (
    <div className="flex shrink-0 items-center gap-1.5 text-ink-2" aria-hidden="true" data-balance={`${dark}-${light}`}>
      <svg width={10} height={10} viewBox="0 0 10 10"><circle cx={5} cy={5} r={3.6} fill="none" stroke="currentColor" strokeWidth={1.8} /></svg>
      <div ref={bar} className="relative h-2 w-24 overflow-hidden rounded-pill bg-surface-2 outline outline-1 outline-line-strong">
        {/* the edges keep each share apart from the empty part of the bar, in both app themes */}
        <span
          className="absolute inset-y-0 left-0 border-r transition-[width] duration-500 ease-out"
          style={{ width: share(dark), backgroundColor: style.dark.body, borderColor: style.dark.edge, borderRightWidth: dark > 0 ? 1.5 : 0 }}
        />
        <span
          className="absolute inset-y-0 right-0 border-l transition-[width] duration-500 ease-out"
          style={{ width: share(light), backgroundColor: style.light.body, borderColor: style.light.edge, borderLeftWidth: light > 0 ? 1.5 : 0 }}
        />
      </div>
      <svg width={10} height={10} viewBox="0 0 10 10"><circle cx={5} cy={5} r={2.6} fill="currentColor" /></svg>
    </div>
  );
}

export function SideStrip({ tone, text, dark, light, spots, wave }: {
  tone: Tone; text: string; dark: number; light: number; spots: number;
  /** Counts the waves seen; each new one makes the bar swell once. */
  wave: number;
}): ReactElement {
  return (
    <div className="flex min-h-8 w-full items-center gap-2" data-strip>
      <Stone tone={tone} size={22} />
      <p className="min-w-0 flex-1 text-sm leading-4 font-semibold text-ink">{text}</p>
      <BalanceBar dark={dark} light={light} spots={spots} wave={wave} />
    </div>
  );
}

/** "Robin has nowhere to play. Sam again." The shell reads it aloud, so here it is only for the eyes. */
export function PassNote({ text }: { text: string | null }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <div className="flex size-full items-center justify-center p-4" aria-hidden="true">
      <AnimatePresence>
        {text !== null && (
          <motion.p
            key={text} data-pass-note initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.22, ease: 'easeOut' }}
            className="max-w-[92%] rounded-pill border border-line bg-surface-2 px-4 py-2.5 text-center text-sm leading-5 font-bold text-balance text-ink shadow-pop"
          >
            {text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
