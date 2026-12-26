// The pool's own drawings: kelp, a small rock pool, the how-to pictures. All in code, all in theme colours.
import type { OtterLook } from '@/core/sdk';
import { cx, OtterAvatar } from '@/core/ui';
import { HOW_TO } from '../data/copy';
import type { HowToStep } from '@/kits/word-play-kit';

const FROND = 'M0 130 C-10 100 12 84 2 58 C-6 38 10 24 4 0';

/** Kelp in front of the water. `parted` pulls it to both sides. */
export function Kelp({ parted = false, still = false }: { parted?: boolean; still?: boolean }) {
  const side = (left: boolean) => (
    <svg
      viewBox="-14 0 100 130" preserveAspectRatio="none" aria-hidden="true"
      className={cx('absolute inset-y-0 h-full w-1/2 stroke-good', left ? 'left-0' : 'right-0 -scale-x-100')}
    >
      {[0, 17, 34, 51, 68].map((x, i) => (
        <g key={x} transform={`translate(${x} 0)`} opacity={0.55 + 0.1 * (i % 4)}>
          <path d={FROND} fill="none" strokeWidth={7} strokeLinecap="round" />
          <path d="M3 96 q14 -10 16 -20 M2 60 q-12 -8 -14 -18 M4 30 q12 -6 14 -16" fill="none" strokeWidth={5} strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
  const move = still ? 'transition-opacity duration-150' : 'transition-[translate,opacity] duration-700 ease-glide';
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-card" aria-hidden="true">
      <div className={cx('absolute inset-0', move, parted && (still ? 'opacity-0' : '-translate-x-1/2 opacity-0'))}>{side(true)}</div>
      <div className={cx('absolute inset-0', move, parted && (still ? 'opacity-0' : 'translate-x-1/2 opacity-0'))}>{side(false)}</div>
    </div>
  );
}

export function PoolArt({ className }: { className?: string }) {
  const letters = [['T', 34, 34], ['I', 62, 28], ['D', 90, 36], ['E', 78, 58]] as const;
  return (
    <svg viewBox="0 0 124 88" className={cx('overflow-visible', className)} aria-hidden="true">
      <path d="M8 52 C4 26 32 8 64 10 C98 12 122 28 118 54 C114 76 88 84 60 82 C32 82 12 74 8 52 Z" className="fill-ink-3" opacity="0.45" />
      <path d="M16 50 C14 30 38 17 64 18 C92 20 110 32 108 52 C106 68 84 75 60 74 C36 74 18 68 16 50 Z" className="fill-cove-soft" />
      <path d="M34 34 L62 28 L90 36 L78 58" fill="none" className="stroke-primary" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
      {letters.map(([ch, x, y]) => (
        <g key={ch}>
          <circle cx={x} cy={y} r="10" className="fill-surface stroke-line-strong" strokeWidth="1.5" />
          <text x={x} y={y + 4.5} textAnchor="middle" className="fill-ink font-display text-[13px] font-bold">{ch}</text>
        </g>
      ))}
      <path d="M28 62 q8 -5 16 0 t16 0" fill="none" className="stroke-cove" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** The otters of the Raft leaning over the edge of the pool. */
export function PoolScene({ looks }: { looks: readonly OtterLook[] }) {
  return (
    <div className="mx-auto w-64" aria-hidden="true">
      <div className="flex justify-center gap-10">
        {looks.map((look, i) => <OtterAvatar key={i} look={look} size={84} mood={i === 0 ? 'happy' : 'excited'} />)}
      </div>
      <PoolArt className="relative -mt-4 w-full" />
    </div>
  );
}

/** What is at the bottom of a pool that has been emptied. */
export function SeaStar({ className }: { className?: string }) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 17 : 40;
    const a = (Math.PI * i) / 5 - Math.PI / 2;
    return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="A sea star at the bottom of the pool">
      <polygon points={points} className="fill-accent stroke-accent" strokeWidth="14" strokeLinejoin="round" />
      <g className="fill-surface"><circle cx="43" cy="47" r="3.4" /><circle cx="57" cy="47" r="3.4" /></g>
      <path d="M43 56 q7 6 14 0" fill="none" className="stroke-surface" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Dots({ path, letters }: { path: string; letters: string }) {
  return (
    <svg viewBox="0 0 72 48" className="h-12 w-18" aria-hidden="true">
      <path d={path} fill="none" className="stroke-primary" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
      {[...letters].map((ch, i) => (
        <g key={i}>
          <circle cx={12 + 24 * (i % 3)} cy={12 + 24 * Math.floor(i / 3)} r="9" className="fill-surface-2 stroke-line-strong" />
          <text x={12 + 24 * (i % 3)} y={16 + 24 * Math.floor(i / 3)} textAnchor="middle" className="fill-ink text-[11px] font-bold">{ch}</text>
        </g>
      ))}
    </svg>
  );
}

function Sign({ children }: { children: string }) {
  return <span className="font-display text-2xl leading-none font-bold text-primary" aria-hidden="true">{children}</span>;
}

const ART: readonly React.ReactNode[] = [
  <Dots key="0" path="M12 12 L36 12 L60 36" letters="SEAODA" />,
  <Dots key="1" path="M12 36 L36 12 L60 12" letters="TANPIR" />,
  <Sign key="2">3 → 1 · 8 → 13</Sign>,
  <Sign key="3">±0 · ×2</Sign>,
  <svg key="4" viewBox="0 0 72 40" className="h-10 w-18" aria-hidden="true">
    <path d="M6 30 H66" className="stroke-line-strong" strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" />
    <circle cx="26" cy="20" r="9" className="fill-cove-soft stroke-cove" strokeWidth="2" strokeDasharray="3 3" />
    <circle cx="50" cy="20" r="9" className="fill-primary-soft stroke-primary" strokeWidth="2" />
  </svg>,
  <svg key="5" viewBox="0 0 72 40" className="h-10 w-18" aria-hidden="true">
    <path d="M10 8 C10 34 62 34 62 8" fill="none" className="stroke-good" strokeWidth="4" strokeLinecap="round" />
    <path d="M20 12 L28 28 M36 10 V30 M52 12 L44 28 M14 18 H58" fill="none" className="stroke-good" strokeWidth="2" opacity="0.6" />
  </svg>,
];

export const HOW_TO_STEPS: HowToStep[] = HOW_TO.map((text, i) => ({ text, art: ART[i] }));
