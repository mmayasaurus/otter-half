// Everything drawn for Driftwood, in code, from the app's own colours (spec 6.7). No words baked into any picture.
import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { getPref, setPref } from '@/core/prefs';
import { EmptyState, cx, type EmptyStateProps } from '@/core/ui';
import './driftwood.css';

const wood = { fill: 'color-mix(in oklab, var(--oh-shell-soft) 62%, var(--oh-surface-2))', edge: 'color-mix(in oklab, var(--oh-line-strong) 72%, transparent)' };

/** A bleached, slightly bowed board. It stretches; its knots do not. */
export function PlankArt(): ReactElement {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <svg className="absolute inset-0 size-full" viewBox="0 0 320 40" preserveAspectRatio="none">
        <path d="M5 8 Q3 4 9 4.500 Q90 1.200 165 2.600 Q250 4.400 312 2.800 Q318 3 316.500 9 L318 17 L314.500 24 L317 32 Q317.500 37 310 36.600 Q230 34.800 160 36.900 Q80 38.800 9 36.200 Q3.500 36 5 30 L2.500 22 L6 15 Z"
          fill={wood.fill} stroke={wood.edge} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
        <g fill="none" stroke={wood.edge} strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.55">
          <path d="M12 12 Q90 7.500 170 10 T310 10" />
          <path d="M10 28 Q70 32 150 29.500 T312 30" />
        </g>
      </svg>
      <Knot className="absolute left-2.5 top-1/2 -translate-y-1/2" />
      <Knot className="absolute right-3 top-1/2 -translate-y-1/2 rotate-45" />
    </span>
  );
}
function Knot({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} width="17" height="13" viewBox="0 0 17 13" fill="none" stroke={wood.edge} strokeWidth="1.3">
      <ellipse cx="8.500" cy="6.500" rx="7.300" ry="5" />
      <ellipse cx="8" cy="6.500" rx="4" ry="2.500" />
      <circle cx="7.500" cy="6.500" r="0.700" fill={wood.edge} />
    </svg>
  );
}

/** A piece of driftwood on the tideline, a photo propped against it, one paw print. */
export function TidelineArt({ size = 188 }: { size?: number }): ReactElement {
  const shore = useId();
  return (
    <svg width={size} height={(size * 130) / 200} viewBox="0 0 200 130" aria-hidden="true">
      <clipPath id={shore}><path d="M22 58 Q50 44 100 48 T178 50 Q200 62 197 88 Q194 122 150 126 Q100 132 50 127 Q6 124 3 92 Q2 70 22 58 Z" /></clipPath>
      <g clipPath={`url(#${shore})`}>
        <path d="M0 76 Q48 66 100 74 T200 70 V130 H0 Z" fill="var(--oh-shell-soft)" />
        <path d="M0 74 Q26 62 52 70 T104 69 T156 66 T200 62 V50 Q150 56 100 52 T0 56 Z" fill="var(--oh-cove-soft)" />
        <path d="M0 74 Q26 62 52 70 T104 69 T156 66 T200 62" fill="none" stroke="var(--oh-surface)" strokeWidth="4" strokeLinecap="round" />
        <path d="M8 60 Q18 55 28 60 T48 60 M150 55 Q160 50 170 55 T190 54" fill="none" stroke="var(--oh-cove)" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
      </g>
      <ellipse cx="102" cy="110" rx="70" ry="6" fill="var(--oh-ink)" opacity="0.08" />
      <path d="M30 104 Q24 92 38 90 L70 86 Q74 70 86 66 Q92 66 88 74 L84 85 L140 82 Q162 74 172 80 Q176 85 164 89 L176 96 Q176 103 166 101 L150 98 Q100 112 52 108 Q36 110 30 104 Z"
        fill={wood.fill} stroke={wood.edge} strokeWidth="2" strokeLinejoin="round" />
      <path d="M44 98 Q80 92 118 95 M58 103 Q92 102 122 100" fill="none" stroke={wood.edge} strokeWidth="1.500" strokeLinecap="round" opacity="0.7" />
      <ellipse cx="136" cy="91" rx="6" ry="3.600" fill="none" stroke={wood.edge} strokeWidth="1.500" />
      <g transform="translate(96 32) rotate(9)">
        <rect width="42" height="48" rx="3" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="1.500" />
        <rect x="4.500" y="4.500" width="33" height="30" rx="1.500" fill="var(--oh-together-soft)" />
        <circle cx="28" cy="13" r="4" fill="var(--oh-select)" />
        <path d="M4.500 34.500 V28 Q12 20 19 27 Q26 19 37.500 29 V34.500 Z" fill="var(--oh-together)" opacity="0.65" />
      </g>
      <g fill="var(--oh-ink)" opacity="0.28" transform="translate(36 118) rotate(-18)">
        <ellipse cx="0" cy="0" rx="5" ry="4" /><circle cx="-6" cy="-5" r="1.800" /><circle cx="-2" cy="-7" r="1.900" /><circle cx="2.600" cy="-7" r="1.900" /><circle cx="6.300" cy="-4.500" r="1.800" />
      </g>
    </svg>
  );
}

/** A barnacled sea chest with its lid ajar and bubbles getting out. */
export function ChestArt({ size = 150, open = false, className }: { size?: number; open?: boolean; className?: string }): ReactElement {
  return (
    <svg className={className} width={size} height={(size * 130) / 160} viewBox="0 0 160 130" aria-hidden="true">
      <ellipse cx="80" cy="121" rx="60" ry="6" fill="var(--oh-ink)" opacity="0.1" />
      <g fill="none" stroke="var(--oh-cove)" strokeWidth="2">
        <circle cx="62" cy="34" r="5" /><circle cx="80" cy="20" r="7.500" /><circle cx="101" cy="31" r="4" /><circle cx="92" cy="8" r="3" />
      </g>
      <path d="M34 66 H126 V78 H34 Z" fill="var(--oh-ink)" opacity="0.72" />
      <path d="M42 72 Q80 54 118 72 Z" fill="var(--oh-select)" opacity="0.9" />
      <g className="dw-lid" data-open={open ? 'true' : undefined}>
        <path d="M26 62 Q30 36 56 38 L112 42 Q134 45 134 66 L128 70 L30 66 Z" fill="var(--oh-play-soft)" stroke="var(--oh-play)" strokeWidth="2.500" strokeLinejoin="round" />
        <path d="M54 38.500 Q48 50 52 66 M106 42 Q112 54 108 68" fill="none" stroke="var(--oh-play)" strokeWidth="4" opacity="0.6" />
      </g>
      <path d="M28 76 H132 L127 116 Q126 120 121 120 H39 Q34 120 33 116 Z" fill="var(--oh-play-soft)" stroke="var(--oh-play)" strokeWidth="2.500" strokeLinejoin="round" />
      <path d="M52 77 L55 119 M108 77 L105 119" stroke="var(--oh-play)" strokeWidth="4" opacity="0.6" />
      <path d="M31 96 H129" stroke="var(--oh-play)" strokeWidth="1.500" opacity="0.5" />
      <rect x="71" y="72" width="18" height="20" rx="4" fill="var(--oh-shell-soft)" stroke="var(--oh-shell)" strokeWidth="2" />
      <circle cx="80" cy="80" r="2.600" fill="var(--oh-shell)" /><path d="M80 81 V87" stroke="var(--oh-shell)" strokeWidth="2.200" strokeLinecap="round" />
      <g fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="1.300">
        <path d="M37 117 L40 107 Q44 104 48 107 L51 117 Z" /><path d="M116 119 L118 111 Q121 108.500 124 111 L126 119 Z" />
        <ellipse cx="44" cy="107" rx="2.600" ry="1.300" fill="var(--oh-ink-3)" />
      </g>
    </svg>
  );
}

/** The paper corner that holds the first picture in place. */
export function PhotoCorner({ className }: { className?: string }): ReactElement {
  return (
    <svg className={className} width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <path d="M0 0 H27 Q14 7 9 12 Q5 17 0 28 Z" fill="var(--oh-shell-soft)" />
      <path d="M27 0 Q14 7 9 12 Q5 17 0 28" fill="none" stroke="var(--oh-shell)" strokeWidth="1.200" opacity="0.55" />
      <path d="M4 4 H15 M4 4 V15" stroke="var(--oh-shell)" strokeWidth="1" opacity="0.4" strokeDasharray="2 2.500" />
    </svg>
  );
}

/** A milestone's ribbon. It unrolls the first time this phone sees it. */
export function Ribbon({ id, children }: { id: string; children: ReactNode }): ReactElement {
  const ref = useRef<HTMLSpanElement>(null);
  const still = useReducedMotion();
  const [state, setState] = useState<'rolled' | 'unrolling' | 'flat'>(() => (still || seenRibbons().includes(id) ? 'flat' : 'rolled'));
  useEffect(() => {
    const el = ref.current;
    if (state !== 'rolled' || !el) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setState('unrolling');
      // The newest 200 are plenty: older ones have long scrolled by.
      setPref(RIBBONS, [...seenRibbons().filter((x) => x !== id), id].slice(-200));
    }, { threshold: 0.6 });
    watch.observe(el);
    return () => watch.disconnect();
  }, [state, id]);
  return (
    <span ref={ref} className="dw-ribbon" data-state={state}>
      <svg aria-hidden="true" className="dw-ribbon__tail" viewBox="0 0 22 34" preserveAspectRatio="none"><path d="M22 6 H1 L9 20 L1 34 H22 Z" fill="var(--oh-pearl)" opacity="0.45" /></svg>
      <span className="relative z-1 min-w-0 rounded-control bg-pearl-soft px-4 py-2 text-center font-display text-base font-semibold leading-snug text-ink">{children}</span>
      <svg aria-hidden="true" className="dw-ribbon__tail -scale-x-100" viewBox="0 0 22 34" preserveAspectRatio="none"><path d="M22 6 H1 L9 20 L1 34 H22 Z" fill="var(--oh-pearl)" opacity="0.45" /></svg>
    </span>
  );
}
const RIBBONS = 'us-memories.ribbons';
const seenRibbons = (): string[] => getPref<string[]>(RIBBONS, []);

/** The low wave that carries a new card off the form. */
export function SweepWave({ className }: { className?: string }): ReactElement {
  return (
    <span aria-hidden="true" className={cx('dw-sweep', className)}>
      <svg viewBox="0 0 400 120" preserveAspectRatio="none" className="h-20 w-full">
        <path d="M0 60 Q50 14 100 46 T200 44 T300 40 T400 52 V120 H0 Z" fill="var(--oh-cove)" opacity="0.35" />
        <path d="M0 78 Q50 40 100 68 T200 66 T300 62 T400 72 V120 H0 Z" fill="var(--oh-cove-soft)" />
        <path d="M0 78 Q50 40 100 68 T200 66 T300 62 T400 72" fill="none" stroke="var(--oh-surface)" strokeWidth="5" />
      </svg>
      <span className="block flex-1 bg-cove-soft" />
    </span>
  );
}

export function FoamLine(): ReactElement {
  return (
    <svg aria-hidden="true" className="h-2.5 w-full" viewBox="0 0 360 10" preserveAspectRatio="none">
      <path d="M0 6 Q15 1 30 5 T60 5 T90 5 T120 5 T150 5 T180 5 T210 5 T240 5 T270 5 T300 5 T330 5 T360 5" fill="none" stroke="var(--oh-cove)" strokeWidth="2" strokeLinecap="round" opacity="0.35" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** An empty state with a real picture above it: the kit's own icon slot is the size of an emoji. */
export function EmptyScene({ art, className, ...rest }: Omit<EmptyStateProps, 'icon'> & { art: ReactNode }): ReactElement {
  return (
    <div className={cx('flex flex-col items-center pt-6', className)}>
      <div className="-mb-5" aria-hidden="true">{art}</div>
      <EmptyState {...rest} />
    </div>
  );
}
