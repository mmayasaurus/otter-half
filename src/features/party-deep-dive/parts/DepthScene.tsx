import { useReducedMotion } from '@/core/fx';
import { AvatarPair, cx } from '@/core/ui';
import '../dive.css';

/** The two of you afloat, and the water getting darker underneath. */
export function DepthScene({ caption = 'Go deeper only together. Always come up light.' }: { caption?: string | null }) {
  const still = useReducedMotion();
  return (
    <div className="relative isolate h-40 overflow-hidden rounded-card bg-surface-2 shadow-card">
      <span aria-hidden="true" className={cx('dd-rays', !still && 'dd-sway')} />
      <div aria-hidden="true" className={cx('absolute inset-x-0 top-5 z-10 flex justify-center', !still && 'dd-bob')}><AvatarPair size={60} /></div>
      <Wave className="top-14 text-primary-soft" still={still} />
      <Wave className="top-[5.25rem] text-play-soft" still={still} flip />
      <Wave className="top-28 text-primary" still={still} />
      {caption ? <p className="absolute inset-x-3 bottom-2 text-center text-sm font-bold leading-tight text-primary-ink">{caption}</p> : null}
    </div>
  );
}

function Wave({ className, flip = false, still }: { className: string; flip?: boolean; still: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 400 100" preserveAspectRatio="none" className={cx('absolute -left-[4%] h-24 w-[108%]', !still && 'dd-sway', className)}
      style={flip ? { animationDirection: 'alternate-reverse', animationDuration: '7s' } : undefined}>
      <path fill="currentColor" d={flip
        ? 'M0 10 Q40 0 80 9 T160 9 T240 9 T320 9 T400 9 V100 H0 Z'
        : 'M0 8 Q50 20 100 8 T200 8 T300 8 T400 8 V100 H0 Z'} />
    </svg>
  );
}
