// The only component that renders a glyph for reading, so labels and sizes are settled once.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { cx } from '@/core/ui';
import { partySfx } from '@/kits/party-stage-kit';
import { KEY } from '../config';
import { labelOf } from '../content/keyboard';

const STEP_S = 0.09;

export interface GlyphViewProps {
  glyph: readonly string[];
  /** released ones, on a line of their own behind a plus */
  spares?: readonly string[];
  /** still in the maker's pocket: only ever passed on the maker's phone */
  pocket?: readonly string[];
  /** pop in from left to right the first time */
  enter?: boolean;
  /** while the keyboard is up */
  small?: boolean;
  /** write the labels under it; undefined follows the setting */
  names?: boolean;
  onNames?(): void;
  /** who the spares come from */
  from?: string;
}

export function GlyphView({ glyph, spares = [], pocket = [], enter = false, small = false, names, onNames, from }: GlyphViewProps) {
  const [big] = useMySetting<boolean>(KEY.bigGlyphs, false);
  const [always] = useMySetting<boolean>(KEY.nameThem, false);
  const still = useReducedMotion();
  const many = glyph.length > 4;
  const size = small ? 32 : (many ? 40 : 48) + (big ? 8 : 0);
  const named = names ?? always;

  const [arrives] = useState(enter);
  useEffect(() => {
    if (!arrives || still) return;
    const timers = glyph.map((_, i) => setTimeout(() => sfx.play('pop', { pitch: 1 + i * 0.08, volume: 0.6 }), i * STEP_S * 1000));
    return () => timers.forEach(clearTimeout);
    // the entrance plays once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const known = useRef(spares.length);
  useEffect(() => {
    if (spares.length > known.current) {
      partySfx.pop();
      haptics.light();
    }
    known.current = spares.length;
  }, [spares.length]);

  const said = [...glyph, ...spares].map(labelOf).join(', ');
  return (
    <div className="flex w-full flex-col items-center gap-2" data-testid="glyph"
      onContextMenu={onNames ? (e) => { e.preventDefault(); onNames(); } : undefined}>
      <ul aria-label="The glyph" className="flex max-w-full flex-wrap justify-center gap-x-1 gap-y-1">
        {glyph.map((e, i) => <Piece key={i} emoji={e} size={size} delay={arrives ? i * STEP_S : null} still={still} />)}
      </ul>
      {(spares.length > 0 || pocket.length > 0) && (
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          {spares.length > 0 && (
            <>
              <span aria-hidden="true" className="font-display text-xl text-ink-2">+</span>
              <ul aria-label={from ? `Spares from ${from}` : 'Spares'} className="flex gap-1" data-testid="spares">
                {spares.map((e, i) => <Piece key={i} emoji={e} size={Math.min(size, 40)} delay={0} still={still} burst />)}
              </ul>
            </>
          )}
          {pocket.length > 0 && (
            <span className="flex items-center gap-1 rounded-pill border-2 border-dashed border-line-strong px-3 py-0.5 text-sm font-semibold text-ink-2" data-testid="pocket">
              <span className="flex text-2xl opacity-60" role="img" aria-label={pocket.map(labelOf).join(', ')}>{pocket.map((e, i) => <span key={i}>{e}</span>)}</span>
              still in your pocket
            </span>
          )}
        </div>
      )}
      {named && <p className="text-center text-sm font-semibold text-ink-2" data-testid="names">{said}</p>}
    </div>
  );
}

function Piece({ emoji, size, delay, still, burst = false }: { emoji: string; size: number; delay: number | null; still: boolean; burst?: boolean }) {
  const [wiggles, setWiggles] = useState(0);
  const from = delay === null ? false : still ? { opacity: 0 } : burst ? { opacity: 0, scale: 0.1, y: 14 } : { opacity: 0, scale: 0.3 };
  return (
    <motion.li initial={from} animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={still ? { duration: 0.12 } : { delay: delay ?? 0, type: 'spring', stiffness: 480, damping: burst ? 13 : 18 }}>
      <motion.button type="button" aria-label={labelOf(emoji)} key={wiggles}
        animate={wiggles && !still ? { rotate: [0, -14, 12, -7, 0] } : undefined} transition={{ duration: 0.4 }}
        onClick={() => { setWiggles((n) => n + 1); sfx.play('tap', { volume: 0.5 }); }}
        className={cx('grid min-h-11 min-w-11 place-items-center rounded-xl leading-none select-none', size < 44 ? 'p-0' : 'p-0.5')} style={{ fontSize: size }}>
        <span aria-hidden="true">{emoji}</span>
      </motion.button>
    </motion.li>
  );
}
