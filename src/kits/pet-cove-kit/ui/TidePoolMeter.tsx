// The Tide Pool: a rock basin that fills over the week. Three marks, no numbers, nothing about who did what
// unless both of us switched "show our colors" on.
import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { useSession } from '@/core/sdk';
import { Card, CurrencyIcon, cx } from '@/core/ui';
import { COVE } from '../constants';
import { POOL } from '../content/copy';
import { poolWords } from '../logic/peek';
import { poolFill } from '../logic/poolMath';
import { seeded } from '../logic/seed';
import { useTidePool } from '../pool';
import type { TidePoolMeterProps, TidePoolView } from '../types';
import { useNotices } from './parts';
import './cove.css';

const TOP = 26;
const BOTTOM = 146;
const yAt = (part: number): number => BOTTOM - part * (BOTTOM - TOP);
/** The inside of the basin and the rocks around it, in a 320 x 170 frame. */
const BASIN = 'M34 18C30 60 40 118 74 138 118 160 214 160 250 138 284 118 290 62 284 18Z';
const ROCK = 'M6 40C2 22 20 8 36 12 44 14 42 26 42 40 44 80 52 112 82 128 122 148 208 148 242 126 270 108 278 72 276 40 276 24 278 10 294 12 312 14 320 30 314 50 312 96 296 142 262 156 210 174 104 174 58 156 24 142 10 92 6 40Z';
const GLINTS = (() => {
  const rand = seeded('cove-sparkle');
  return Array.from({ length: 10 }, () => ({ x: 62 + rand() * 196, y: 14 + rand() * 84, r: 1.8 + rand() * 1.8, delay: rand() * 3.4 }));
})();

export function PoolArt({ view, className }: { view: Pick<TidePoolView, 'level' | 'tiers' | 'reached' | 'sparkle'>; className?: string }): ReactNode {
  const id = `ck${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const y = yAt(poolFill(view.level, view.tiers));
  const glints = GLINTS.slice(0, Math.ceil(view.sparkle * GLINTS.length));
  return (
    <svg className={cx('ck-fig w-full', className)} viewBox="0 0 320 172" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`${id}c`}><path d={BASIN} /></clipPath>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7FD0D6" /><stop offset="1" stopColor="#1F7F92" /></linearGradient>
      </defs>
      <path d={BASIN} style={{ fill: 'color-mix(in oklab, var(--oh-surface-2) 78%, var(--oh-line-strong))' }} />
      <path d="M52 44q10 8 24 6M96 34q12 6 30 3M150 58q14 5 30 1M208 40q14 5 28-1M80 84q16 6 34 2M176 92q16 5 32 0M130 116q14 4 30 1" fill="none" stroke="var(--oh-line-strong)" strokeWidth={2} strokeLinecap="round" opacity={0.35} />
      <g clipPath={`url(#${id}c)`}>
        <g className="ck-water" style={{ transform: `translateY(${y}px)` }}>
          <g className="ck-drift"><path d="M-30 5Q-10-3 10 5T50 5 90 5 130 5 170 5 210 5 250 5 290 5 330 5 360 5V190H-30Z" fill={`url(#${id}w)`} opacity={0.5} /></g>
          <path d="M-10 6Q20 0 50 6T110 6 170 6 230 6 290 6 340 6V190H-10Z" fill={`url(#${id}w)`} />
          <path d="M58 15q14 5 28 0M206 18q16 5 32 0M132 26q12 4 24 0" fill="none" stroke="#E4F7F4" strokeWidth={2.2} strokeLinecap="round" opacity={0.75} />
          {glints.map((g) => <circle key={g.x} className="ck-glint" cx={g.x} cy={g.y + 12} r={g.r} fill="#FFE9A8" style={{ animationDelay: `${g.delay}s` }} />)}
        </g>
      </g>
      <path d={ROCK} fill="var(--oh-surface-2)" stroke="var(--oh-line-strong)" strokeWidth={2.2} strokeLinejoin="round" />
      <g fill="none" stroke="var(--oh-line-strong)" strokeWidth={2} strokeLinecap="round" opacity={0.6}>
        <path d="M18 46q8-6 14-3M20 74q6-4 12-2M62 142q8 6 18 8M226 152q14-2 24-9M296 62q5 6 3 14" />
      </g>
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M34 150c-8-10-6-24-14-32M34 150c0-12 8-18 6-30M34 150c-12-4-14-12-24-14" fill="none" stroke="#5B8F5A" strokeWidth={4.5} />
        <path d="M282 146l5-9 6 8 9-3-3 9 7 6-9 2-3 9-6-7-9 2 3-9-6-6Z" fill="#E98A6B" stroke="#9A4430" strokeWidth={2} />
      </g>
      {COVE.poolMarkAt.map((part, i) => {
        const at = yAt(part);
        const done = view.reached > i;
        return (
          <g key={part}>
            <path d={`M252 ${at}h30`} stroke={done ? 'var(--oh-shell)' : 'var(--oh-line-strong)'} strokeWidth={done ? 4 : 2.6} strokeLinecap="round" />
            <circle cx={296} cy={at} r={11} fill={done ? (i === 2 ? 'var(--oh-pearl-soft)' : 'var(--oh-shell-soft)') : 'var(--oh-surface)'} stroke={done ? (i === 2 ? 'var(--oh-pearl)' : 'var(--oh-shell)') : 'var(--oh-line-strong)'} strokeWidth={2} />
            {done
              ? <path d={`M290.5 ${at + 0.5}l4 4 7.5-8.5`} fill="none" stroke={i === 2 ? 'var(--oh-pearl)' : 'var(--oh-shell)'} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
              : <circle cx={296} cy={at} r={2.6} fill="var(--oh-line-strong)" />}
          </g>
        );
      })}
    </svg>
  );
}

export interface PoolMeterViewProps extends TidePoolMeterProps {
  view: TidePoolView;
  colors?: { mine: string; theirs: string };
}
export function TidePoolMeterView({ view, compact = false, onPress, colors }: PoolMeterViewProps): ReactNode {
  const words = poolWords(view.level, view.tiers);
  const line = words.replace(`${POOL.label}: `, '');
  const said = line.charAt(0).toUpperCase() + line.slice(1);
  if (compact) {
    const inner = (
      <>
        <PoolArt view={view} className="!w-24 shrink-0" />
        <span className="min-w-0 text-left leading-snug"><span className="block text-sm font-bold text-ink">{POOL.label}</span><span className="block text-xs text-ink-2">{said}</span></span>
      </>
    );
    return onPress
      ? <button type="button" onClick={onPress} className="flex min-h-11 w-full items-center gap-3 rounded-control">{inner}</button>
      : <div role="img" aria-label={words} className="flex items-center gap-3">{inner}</div>;
  }
  const next = view.reached < 3 ? COVE.poolTierRewards[view.reached] : undefined;
  return (
    <Card onClick={onPress} className="w-full">
      <div role="img" aria-label={words}><PoolArt view={view} /></div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="min-w-0 text-left text-sm text-ink-2"><span className="block font-display text-lg font-semibold text-ink">{POOL.label}</span>{said}</p>
        {next && (
          <span className="flex shrink-0 items-center gap-1 rounded-pill bg-surface-2 px-2.5 py-1 text-sm font-bold text-ink">
            <CurrencyIcon kind={next.pearls ? 'pearls' : 'shells'} size={18} /><span className="nums">{next.pearls || next.shells}</span>
          </span>
        )}
      </div>
      {view.split && colors && (
        <p className="mt-2 flex gap-4 text-xs text-ink-2">
          {([[POOL.splitMine, view.split.mine, colors.mine], [POOL.splitTheirs, view.split.theirs, colors.theirs]] as const).map(([word, n, color]) => (
            <span key={word} className="inline-flex items-center gap-1.5"><span className="size-3 rounded-full border border-line-strong" style={{ background: color }} />{word} <span className="nums font-bold">{n}</span></span>
          ))}
        </p>
      )}
    </Card>
  );
}

export function TidePoolMeter(props: TidePoolMeterProps): ReactNode {
  const view = useTidePool();
  const { me, partner } = useSession();
  useNotices();
  const seen = useRef({ week: view.week, reached: view.reached });
  useEffect(() => {
    if (seen.current.week === view.week && view.reached > seen.current.reached) sfx.play('splash');
    seen.current = { week: view.week, reached: view.reached };
  }, [view.week, view.reached]);
  return <TidePoolMeterView {...props} view={view} colors={me && partner ? { mine: me.color, theirs: partner.color } : undefined} />;
}
