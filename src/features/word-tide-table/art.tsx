// Small drawings, all in code and theme colours: the three bites, the tide gauge, the seal and the how-to pictures.
import type { ReactElement, ReactNode } from 'react';
import { ArrowRight, PawPrint, Undo2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx, OtterAvatar } from '@/core/ui';
import { LetterTile, MarkGlyph } from '@/kits/word-play-kit';
import { DropGlyphs, Stone } from './Paths';
import { TIDES } from './content';
import type { HowToArt as HowToArtKey } from './content';
import type { Bite } from './types';

/** A strand of kelp round a keyhole. */
function KelpLock(): ReactElement {
  return (
    <>
      <path d="M14 58 C6 46 20 40 13 28 C8 19 17 14 14 5" className="stroke-good" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M13 28 C5 27 2 21 4 16 C11 17 14 22 13 28 Z M14 43 C21 42 25 36 23 31 C16 32 13 37 14 43 Z M14 14 C20 14 24 9 23 4 C17 5 14 9 14 14 Z" className="fill-good" />
      <rect x="25" y="24" width="33" height="31" rx="11" className="fill-shell-soft stroke-shell" strokeWidth="3" />
      <path d="M32 25 V18 a9.5 9.5 0 0 1 19 0 V25" className="stroke-shell" strokeWidth="3.6" fill="none" strokeLinecap="round" />
      <circle cx="41.5" cy="36.5" r="4.4" className="fill-ink" />
      <path d="M39.6 38 L37.8 47 H45.2 L43.4 38 Z" className="fill-ink" />
    </>
  );
}

/** A loose overhand knot. */
function RopeKnot(): ReactElement {
  const rope = 'M4 44 C16 44 20 40 27 33 C35 25 46 20 50 28 C54 37 42 44 32 40 C20 35 14 22 24 15 C33 9 42 18 38 29 C35 38 42 46 60 44';
  return (
    <>
      <path d={rope} className="stroke-shell" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d={rope} className="stroke-surface" strokeWidth="2.2" strokeLinecap="round" fill="none" strokeDasharray="1 6.4" opacity="0.85" />
      <path d="M34 34 C36 31 38 28 38 25" className="stroke-shell" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M4 38 V50 M60 38 V50" className="stroke-ink-3" strokeWidth="3" strokeLinecap="round" />
    </>
  );
}

/** Three stones across a stream. */
function StreamStones(): ReactElement {
  return (
    <>
      <path d="M2 20 q7 -5 14 0 t14 0 t14 0 t14 0 M2 54 q7 -5 14 0 t14 0 t14 0 t14 0" className="stroke-cove" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.55" />
      <g className="fill-surface-2 stroke-ink-3" strokeWidth="2.6">
        <path d="M4 42 C4 34 12 32 18 34 C24 36 24 46 17 48 C10 50 4 48 4 42 Z" />
        <path d="M23 31 C23 23 31 21 37 24 C43 27 42 36 35 37 C28 39 23 37 23 31 Z" />
        <path d="M41 43 C41 35 49 32 56 35 C62 38 61 47 54 49 C47 51 41 50 41 43 Z" />
      </g>
      <path d="M9 39 q3 -3 7 -2 M28 28 q3 -3 7 -1 M46 40 q4 -3 8 -1" className="stroke-surface" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </>
  );
}

const MOTIF: Record<Bite, () => ReactElement> = { code: KelpLock, tangle: RopeKnot, stones: StreamStones };
export function BiteMotif({ bite, size = 60 }: { bite: Bite; size?: number }): ReactElement {
  const Art = MOTIF[bite];
  return <svg viewBox="0 0 64 62" width={size} height={size} aria-hidden="true" className="shrink-0 overflow-visible"><Art /></svg>;
}

/** Wax with a wave pressed into it, in the member's colour. */
export function WaxSeal({ color, size = 64 }: { color: string; size?: number }): ReactElement {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path d="M32 3 C39 2 42 8 48 10 C55 12 60 18 59 25 C58 31 63 36 59 43 C55 50 48 50 43 55 C38 61 30 62 24 58 C18 55 11 56 7 49 C3 42 6 37 4 30 C2 22 8 17 13 12 C18 7 24 4 32 3 Z" fill={color} />
      <circle cx="32" cy="32" r="18" fill="none" className="stroke-surface" strokeOpacity="0.6" strokeWidth="2.4" />
      <path d="M19 32 q4.5 -6 9 0 t9 0 t8 -1 M22 40 q4 -5 8 0 t8 0" className="stroke-surface" strokeOpacity="0.95" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

const GAUGE_MARKS = TIDES.map((t) => t.min).filter((n) => n > 0);

/** Both days in one gauge, 0 to 18: water rises to `drops`. */
export function TideGauge({ drops, children }: { drops: number; children?: ReactNode }): ReactElement {
  const still = useReducedMotion();
  const level = `${(drops / 18) * 100}%`;
  return (
    <div role="img" aria-label={`${drops} of 18 drops`} className="relative h-28 w-full overflow-hidden rounded-control border-2 border-line-strong bg-surface-2">
      <motion.div
        className="absolute inset-x-0 bottom-0 bg-cove"
        initial={still ? false : { height: 0 }} animate={{ height: level }} transition={{ duration: still ? 0 : 1.3, ease: [0.3, 0, 0.2, 1] }}
      >
        {drops > 0 && (
          <svg viewBox="0 0 240 12" preserveAspectRatio="none" className="absolute inset-x-0 -top-2 h-2.5 w-full text-cove" aria-hidden="true">
            <path d="M0 12 V7 q15 -9 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V12 Z" fill="currentColor" />
          </svg>
        )}
      </motion.div>
      {GAUGE_MARKS.map((n) => (
        <span key={n} aria-hidden="true" className={cx('absolute left-0 h-0.5 w-3', n <= drops ? 'bg-cove-ink/70' : 'bg-line-strong')} style={{ bottom: `${(n / 18) * 100}%` }} />
      ))}
      <div className="absolute inset-0 flex items-end justify-center pb-1">{children}</div>
    </div>
  );
}

// ---- how-to pictures -------------------------------------------------------------------------------------------

const Row = ({ children }: { children: ReactNode }): ReactElement => <div className="flex items-center gap-2">{children}</div>;
const tile = (letter: string, i: number, extra: Partial<Parameters<typeof LetterTile>[0]> = {}) => (
  <LetterTile key={i} letter={letter} size="sm" index={i} {...extra} />
);

const ART: Record<HowToArtKey, () => ReactElement> = {
  three: () => <Row><BiteMotif bite="code" size={50} /><BiteMotif bite="tangle" size={50} /><BiteMotif bite="stones" size={50} /></Row>,
  drops: () => <DropGlyphs drops={2} size={34} />,
  sealed: () => (
    <Row>
      <OtterAvatar look={null} size={52} animated={false} />
      <WaxSeal color="var(--oh-accent)" size={44} />
      <OtterAvatar look={null} size={52} mood="happy" animated={false} />
    </Row>
  ),
  tides: () => (
    <Row>
      {[4, 10, 15, 26, 38, 50].map((h, i) => (
        <span key={i} className="flex h-14 w-6 items-end overflow-hidden rounded-md border-2 border-line-strong bg-surface-2">
          <span className="w-full bg-cove" style={{ height: h }} />
        </span>
      ))}
    </Row>
  ),
  'code-type': () => <Row>{[...'sail'].map((ch, i) => tile(ch, i))}{tile('', 4)}</Row>,
  'code-marks': () => (
    <Row>
      {tile('k', 0, { mark: 'anchored' })}{tile('e', 1, { mark: 'adrift' })}{tile('l', 2, { mark: 'gone' })}
    </Row>
  ),
  'code-rows': () => (
    <div className="flex flex-col gap-1">
      {(['gone adrift gone gone', 'anchored gone adrift gone', 'anchored anchored anchored anchored'] as const).map((row) => (
        <div key={row} className="flex gap-1">
          {row.split(' ').map((m, i) => <MarkGlyph key={i} mark={m as 'gone' | 'adrift' | 'anchored'} />)}
        </div>
      ))}
    </div>
  ),
  'tangle-tap': () => <Row>{tile('o', 0)}{tile('r', 1, { state: 'picked' })}{tile('e', 2)}<ArrowRight className="size-5 text-ink-3" />{tile('r', 3)}{tile('', 4)}{tile('', 5)}</Row>,
  'tangle-nudge': () => <Row>{tile('r', 0, { state: 'locked' })}{tile('', 1)}{tile('', 2)}<PawPrint className="size-6 text-tone" /></Row>,
  'tangle-clock': () => <Row><span className="nums font-display text-3xl font-bold">3:00</span><span className="h-3 w-24 rounded-pill bg-cove" /></Row>,
  'stones-change': () => <Row><Stone size="sm" word="salt" index={0} /><ArrowRight className="size-5 text-ink-3" /><Stone size="sm" word="malt" from="salt" index={1} /></Row>,
  'stones-lift': () => <Row><Stone size="sm" word="malt" from="salt" index={1} /><Undo2 className="size-6 text-ink-2" /></Row>,
  'stones-otter': () => <Row><OtterAvatar look={null} size={52} mood="happy" animated={false} /><Stone size="sm" word="mast" from="malt" paw index={2} /></Row>,
};
export function HowToArt({ art }: { art: HowToArtKey }): ReactElement {
  const Art = ART[art];
  return <div className="flex min-h-14 items-center"><Art /></div>;
}
