// The parcel and the chest, drawn in tokens so both themes keep their light.
import type { ReactElement, ReactNode } from 'react';
import { cx } from '@/core/ui';
import type { StashStatus } from '../types';

/** A gift on its way: a thought, a plain box, a ribbon, and the ribbon untied. */
export function Parcel({ status, size = 72 }: { status: StashStatus; size?: number }): ReactElement {
  const ink = { stroke: 'var(--oh-ink)', strokeOpacity: 0.55, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  return (
    <svg viewBox="0 0 80 72" width={size} height={size * 0.9} aria-hidden="true" data-parcel={status}>
      {status === 'idea' ? (
        <>
          <path d="M22 44c-10 0-14-14-4-18 0-12 16-16 22-7 8-7 22-1 20 9 9 3 7 16-3 16Z" fill="var(--oh-surface-2)" {...ink} />
          <circle cx="27" cy="54" r="4.500" fill="var(--oh-surface-2)" {...ink} /><circle cx="20" cy="64" r="2.500" fill="var(--oh-surface-2)" {...ink} />
          <path d="M33 38v-9h15v9Zm-2-13h19v5H31Zm9.500 0v13" fill="var(--oh-shell-soft)" {...ink} />
        </>
      ) : (
        <>
          <path d="M14 34h52l-3 30q0 3-3 3H20q-3 0-3-3Z" fill="var(--oh-pearl-soft)" {...ink} />
          <rect x="10" y="24" width="60" height="13" rx="3" fill="var(--oh-pearl)" {...ink} />
          {status !== 'got' && <path d="M35 24h10v43H35Z" fill="var(--oh-accent)" {...ink} />}
          {status === 'wrapped' && <g className="usw-second" style={{ transformOrigin: '40px 24px' }}><path d="M40 24C28 6 12 14 22 22q6 4 18 2Zm0 0c12-18 28-10 18-2q-6 4-18 2Z" fill="var(--oh-accent)" {...ink} /></g>}
          {status === 'given' && <path className="usw-second" style={{ transformOrigin: '40px 24px' }} d="M40 24q-10-4-18 4t-14 2M40 24q10-5 17 3t15 0" fill="none" {...ink} stroke="var(--oh-accent)" strokeOpacity={1} strokeWidth={5} />}
        </>
      )}
    </svg>
  );
}

export function Chest({ open, width = 220 }: { open: boolean; width?: number }): ReactElement {
  const edge = { stroke: 'var(--oh-ink)', strokeOpacity: 0.6, strokeWidth: 2.5, strokeLinejoin: 'round' } as const;
  const wood = 'color-mix(in oklab, var(--oh-accent) 45%, var(--oh-shell))';
  const dark = 'color-mix(in oklab, var(--oh-accent) 55%, var(--oh-ink))';
  return (
    <span className="relative inline-block" aria-hidden="true" data-chest={open ? 'open' : 'closed'}>
      <svg viewBox="0 0 220 170" width={width} height={(width * 170) / 220}>
        <ellipse cx="110" cy="158" rx="96" ry="9" fill="var(--oh-ink)" opacity="0.12" />
        {open ? (
          <>
            <g className="usw-lid">
              <path d="M34 66 46 20Q110-4 174 20l12 46Z" fill={dark} {...edge} />
              <path d="M44 62 54 27q56-19 112 0l10 35Z" fill="var(--oh-ink)" opacity="0.28" />
            </g>
            <ellipse cx="110" cy="74" rx="74" ry="26" fill="var(--oh-select)" opacity="0.7" />
            <ellipse cx="110" cy="72" rx="52" ry="15" fill="var(--oh-shell-soft)" opacity="0.9" />
          </>
        ) : (
          <path d="M26 82q0-52 84-52t84 52Z" fill={wood} {...edge} />
        )}
        {!open && <path d="M62 36q-10 14-10 46M158 36q10 14 10 46" fill="none" {...edge} strokeWidth={8} stroke={dark} strokeOpacity={1} />}
        <path d="M24 80h172l-7 70q-1 6-8 6H39q-7 0-8-6Z" fill={wood} {...edge} />
        <path d="M30 104h160M34 130h152" stroke={dark} strokeWidth="2.500" opacity="0.6" />
        <path d="M46 80l5 76M174 80l-5 76" stroke={dark} strokeWidth="9" />
        <path d="M94 72h32v22q0 14-16 14T94 94Z" fill="var(--oh-shell)" {...edge} />
        <circle cx="110" cy="89" r="4" fill="var(--oh-ink)" /><path d="M110 90v8" stroke="var(--oh-ink)" strokeWidth="3" strokeLinecap="round" />
        <path d="M20 152q8-12 16 0M186 153q9-14 15 0" fill="none" stroke="var(--oh-cove)" strokeWidth="5" strokeLinecap="round" />
      </svg>
      {open && (
        <>
          <Bubble className="usw-rise" left="40%" /><Bubble className="usw-rise" left="57%" delay="260ms" />
        </>
      )}
    </span>
  );
}
export const Bubble = ({ className, left, delay }: { className: string; left: string; delay?: string }): ReactElement => (
  <span className={cx('absolute top-1/3 size-4 rounded-full border-2 border-cove/70 bg-cove-soft/60 opacity-0', className)} style={{ left, animationDelay: delay }} />
);

/** Wrapped until it is opened: two flaps of paper over the card, tied with a tag (spec 8.9). */
export function Wrapping({ open, tag, children, action }: { open: boolean; tag: string; children: ReactNode; action: ReactNode }): ReactElement {
  return (
    <div className="relative min-h-72">
      {open ? children : null}
      {(['left', 'right'] as const).map((side) => (
        <span key={side} aria-hidden="true" data-side={side} data-open={open || undefined} className={cx('usw-flap usw-paper pointer-events-none absolute inset-y-0 z-10 w-1/2 border-2 border-line-strong/50 bg-accent-soft', side === 'left' ? 'left-0 origin-left rounded-l-card border-r-0' : 'right-0 origin-right rounded-r-card border-l-0')} />
      ))}
      {!open && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5">
          <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-5 -translate-x-1/2 bg-accent" />
          <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-5 -translate-y-1/2 bg-accent" />
          <p className="relative -rotate-3 rounded-control border-2 border-line-strong bg-surface px-5 py-2 font-display text-xl font-semibold text-ink shadow-pop">{tag}</p>
          <div className="relative">{action}</div>
        </div>
      )}
    </div>
  );
}
