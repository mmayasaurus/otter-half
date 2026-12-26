// Barnacle, the house otter: the head everyone knows from the host line, here with a body and somewhere to lean.
import type { JSX } from 'react';
import { cx } from '@/core/ui';
import { useMotion } from './common';

export type BarnaclePose = 'lean' | 'wave' | 'deal' | 'hush';

const LINE = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function Head({ hat, eyes }: { hat?: string; eyes?: string }) {
  return (
    <g>
      <circle cx="10.5" cy="23" r="4.2" className="fill-shell" />
      <circle cx="37.5" cy="23" r="4.2" className="fill-shell" />
      <circle cx="10.5" cy="23" r="2" className="fill-shell-soft" />
      <circle cx="37.5" cy="23" r="2" className="fill-shell-soft" />
      <path d="M24 46 C12.4 46 7 39.6 7 31.4 C7 22.8 14 17 24 17 C34 17 41 22.8 41 31.4 C41 39.6 35.6 46 24 46 Z" className="fill-shell" />
      <path d="M24 44 C17.6 44 14 41 14 37 C14 33.4 18 31 24 31 C30 31 34 33.4 34 37 C34 41 30.4 44 24 44 Z" className="fill-surface" />
      <g className={eyes}>
        <ellipse cx="17.2" cy="28.4" rx="1.9" ry="2.3" className="fill-ink" />
        <ellipse cx="30.8" cy="28.4" rx="1.9" ry="2.3" className="fill-ink" />
        <circle cx="17.9" cy="27.6" r="0.7" className="fill-surface" />
        <circle cx="31.5" cy="27.6" r="0.7" className="fill-surface" />
      </g>
      <path d="M20.8 33.4 C20.8 32 27.2 32 27.2 33.4 C27.2 35.2 25.4 36.4 24 36.4 C22.6 36.4 20.8 35.2 20.8 33.4 Z" className="fill-ink" />
      <path d="M24 36.4 V38.4 M24 38.4 C22.8 40.4 20.4 40.4 19.4 39 M24 38.4 C25.2 40.4 27.6 40.4 28.6 39" className="stroke-ink" strokeWidth="1.3" {...LINE} />
      <path d="M13.4 36 L8.4 35 M13.6 38.4 L9 39.6 M34.6 36 L39.6 35 M34.4 38.4 L39 39.6" className="stroke-ink-3" strokeWidth="1" {...LINE} />
      <g className={hat}>
        <path d="M12.6 20.6 C14.4 12.6 18.4 6.4 20.6 4.6 H27.4 C29.6 6.4 33.6 12.6 35.4 20.6 C30 17.6 18 17.6 12.6 20.6 Z"
          className="fill-surface-2 stroke-line-strong" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M20.6 4.6 C22 3.4 26 3.4 27.4 4.6 C26 6 22 6 20.6 4.6 Z" className="fill-ink-3" />
        <path d="M18.6 9 L16.6 18.4 M22.4 6 L21.4 17.4 M25.6 6 L26.6 17.4 M29.4 9 L31.4 18.4" className="stroke-line-strong" strokeWidth="1.1" {...LINE} />
      </g>
    </g>
  );
}

function Crate() {
  return (
    <g>
      <path d="M4 62 H60 L58 92 H6 Z" className="fill-shell-soft stroke-line-strong" strokeWidth="1.6" strokeLinejoin="round" />
      {/* a shade over the wood, so the crate stands off the sand it is standing on */}
      <path d="M4 62 H60 L58 92 H6 Z" className="fill-line-strong opacity-35" />
      <path d="M5 71.5 H59 M5.5 81.5 H58.5 M15 62 L16 92 M49 62 L48 92" className="stroke-line-strong" strokeWidth="1.3" {...LINE} />
      <path d="M27 75 q5 -5 10 0 q-5 5 -10 0 Z M37 75 l4 -2.6 v5.2 Z" className="fill-line-strong" />
    </g>
  );
}

const ARM = 'stroke-shell';

export function Barnacle({ pose, className, tip }: { pose: BarnaclePose; className?: string; tip?: boolean }): JSX.Element {
  const motion = useMotion();
  return (
    <svg viewBox="0 0 74 92" aria-hidden="true" focusable="false" data-pose={pose} className={cx('block overflow-visible', className)}>
      <g className={pose === 'lean' ? undefined : motion('sb-popup')}>
        <path d="M18 74 C15 58 20 46 32 46 C44 46 49 58 46 74 Z" className="fill-shell" />
        <path d="M24 74 C22 62 26 53 32 53 C38 53 42 62 40 74 Z" className="fill-surface" />
        <g transform="translate(8 4)"><Head hat={tip ? motion('sb-hat') : undefined} eyes={motion('sb-blink')} /></g>
        {pose === 'wave' && <path d="M45 57 C54 54 60 46 62 37" className={ARM} strokeWidth="7" {...LINE} />}
        {pose === 'hush' && <path d="M45 60 C53 58 47 50 37 47" className={ARM} strokeWidth="6" {...LINE} />}
      </g>
      <Crate />
      {/* arms that rest on the crate are drawn in front of it */}
      {pose === 'lean' && <path d="M20 57 C15 60 18 64.5 27 64 M44 57 C51 59 48 64.5 39 64" className={ARM} strokeWidth="6" {...LINE} />}
      {pose === 'wave' && <path d="M20 57 C15 60 18 64.5 27 64" className={ARM} strokeWidth="6" {...LINE} />}
      {pose === 'hush' && <path d="M20 57 C15 60 18 64.5 27 64" className={ARM} strokeWidth="6" {...LINE} />}
      {pose === 'deal' && (
        <g>
          <g transform="rotate(-16 24 58)"><rect x="17" y="49" width="13" height="18" rx="2.6" className="fill-surface stroke-line-strong" strokeWidth="1.4" /><circle cx="23.5" cy="58" r="3" className="fill-primary-soft stroke-primary" strokeWidth="1.2" /></g>
          <g transform="rotate(14 42 58)"><rect x="35" y="49" width="13" height="18" rx="2.6" className="fill-surface stroke-line-strong" strokeWidth="1.4" /><circle cx="41.5" cy="58" r="3" className="fill-accent-soft stroke-accent" strokeWidth="1.2" /></g>
          <path d="M19 58 C14 61 16 65 21 65 M45 58 C50 61 48 65 43 65" className={ARM} strokeWidth="6" {...LINE} />
        </g>
      )}
    </svg>
  );
}
