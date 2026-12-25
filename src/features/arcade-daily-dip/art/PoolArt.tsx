// The day's tide pool: a ring of rocks, water that drifts, a little weed. The clams sit on top of it.
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';

const WATER = 'color-mix(in srgb, var(--oh-cove) 34%, var(--oh-cove-soft))';
const DEEP = 'color-mix(in srgb, var(--oh-cove) 58%, var(--oh-cove-soft))';
const ROCK = 'color-mix(in srgb, var(--oh-ink-3) 46%, var(--oh-surface-2))';
const ROCK_DARK = 'color-mix(in srgb, var(--oh-ink-3) 74%, var(--oh-surface-2))';

function ripple(y: number): string {
  let d = `M-10 ${y}`;
  for (let x = 0; x < 13; x++) d += ' q10 -5 20 0 t20 0';
  return d;
}

export function PoolArt({ still, children }: { still?: boolean; children?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-card">
      <svg viewBox="0 0 340 190" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
        <rect width="340" height="190" fill="color-mix(in srgb, var(--oh-shell-soft) 55%, var(--oh-surface-2))" />
        <path d="M20 96 C14 44 66 14 172 15 C282 14 330 46 322 98 C330 150 276 180 170 179 C62 181 12 150 20 96 Z" fill={DEEP} />
        <path d="M31 98 C27 54 76 27 172 28 C270 27 316 56 311 99 C316 142 264 167 170 167 C74 168 28 142 31 98 Z" fill={WATER} />
        <clipPath id="dip-pool-water">
          <path d="M31 98 C27 54 76 27 172 28 C270 27 316 56 311 99 C316 142 264 167 170 167 C74 168 28 142 31 98 Z" />
        </clipPath>
        <g clipPath="url(#dip-pool-water)" fill="none" stroke="var(--oh-surface)" strokeLinecap="round">
          <g className={cx(!still && 'dip-shimmer')} strokeWidth="2.4" opacity="0.4">
            <path d={ripple(52)} /><path d={ripple(104)} /><path d={ripple(154)} />
          </g>
          <g className={cx(!still && 'dip-shimmer-slow')} strokeWidth="1.6" opacity="0.3">
            <path d={ripple(76)} /><path d={ripple(130)} />
          </g>
        </g>
        <g stroke={ROCK_DARK} strokeWidth="2" fill={ROCK} strokeLinejoin="round">
          <path d="M-6 70 C2 42 30 40 42 56 C50 70 34 90 14 92 C2 94 -8 84 -6 70 Z" />
          <path d="M34 34 C40 10 74 4 86 18 C94 30 78 44 58 46 C44 48 32 44 34 34 Z" />
          <path d="M262 18 C274 4 304 12 312 30 C314 42 294 48 278 42 C264 38 256 28 262 18 Z" />
          <path d="M304 64 C318 48 346 56 348 78 C348 96 326 100 312 90 C302 84 298 74 304 64 Z" />
          <path d="M300 138 C316 124 344 132 346 154 C346 172 318 178 304 166 C294 158 292 146 300 138 Z" />
          <path d="M-4 142 C8 122 38 128 46 146 C50 162 32 176 12 174 C-2 172 -10 156 -4 142 Z" />
        </g>
        <g fill="none" stroke="var(--oh-surface)" strokeWidth="2.6" strokeLinecap="round" opacity="0.5">
          <path d="M4 62 C10 53 20 51 28 54" /><path d="M46 25 C54 16 64 14 72 17" /><path d="M276 17 C284 14 292 17 297 22" />
          <path d="M318 64 C324 60 332 61 337 66" /><path d="M8 142 C15 136 24 136 30 140" /><path d="M312 142 C318 138 326 138 331 142" />
        </g>
        <g fill="none" stroke="var(--oh-good)" strokeWidth="4.5" strokeLinecap="round" opacity="0.75">
          <path d="M160 178 C154 168 164 162 158 152" /><path d="M171 180 C168 170 177 166 174 156" /><path d="M182 178 C186 170 178 166 184 158" />
        </g>
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}
