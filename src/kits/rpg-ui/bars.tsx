// Poise, Tangle, Focus and the Tether. Values are always text as well; colour never carries the meaning alone.
import { useEffect, useId, useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import { cx } from '@/core/ui';
import { COPY, say } from './copy';
import { BiscuitGlyph, BowGlyph, DropGlyph } from './glyphs';
import { useMotionMode, type MotionMode } from './motion';
import { pct, whole } from './num';
import type { FocusPipsProps, PoiseBarProps, TangleBarProps, TetherMeterProps } from './types';

const GHOST_MS = 500;
interface Memory { value: number; ghost: number; dir: -1 | 0 | 1; n: number }
/** What the bar showed before: a lost segment lingers, a gain glows. The first mount remembers nothing. */
function useBarMemory(value: number, mode: MotionMode): Memory {
  const [m, set] = useState<Memory>({ value, ghost: value, dir: 0, n: 0 });
  let cur = m;
  if (m.value !== value) {
    const down = value < m.value;
    cur = { value, ghost: down ? Math.max(m.ghost, m.value) : value, dir: down ? -1 : 1, n: m.n + 1 };
    set(cur);
  }
  const { ghost, n } = cur;
  useEffect(() => {
    if (ghost <= value) return undefined;
    const timer = setTimeout(() => set((x) => ({ ...x, ghost: x.value })), GHOST_MS);
    return () => clearTimeout(timer);
  }, [ghost, value, n]);
  return mode === 'normal' ? cur : { ...cur, ghost: value, dir: 0 };
}

const width = (part: number, max: number): string => `${pct(part, max)}%`;

/** The lost piece. After a gain it steps aside, or it would arrive before the fill that is still growing. */
const Ghost = ({ seen, max }: { seen: Memory; max: number }): JSX.Element => (
  <span className={cx('rpgu-ghost', seen.dir < 0 && 'rpgu-a-shrink')} style={{ width: width(seen.ghost, max), visibility: seen.dir > 0 ? 'hidden' : undefined }} />
);
/** One soft light over a gain. A child of its own, so that the fill stays mounted and can grow. */
const Glow = ({ seen }: { seen: Memory }): JSX.Element | null => (seen.dir > 0 ? <span key={seen.n} className="rpgu-glow rpgu-a-glow" /> : null);

function BarRow({ size, meter, track, numbers }: { size: 'sm' | 'md'; meter: Record<string, string | number | undefined>; track: ReactNode; numbers: ReactNode }): JSX.Element {
  return (
    <span role="meter" {...meter} className={cx('flex w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5', size === 'sm' && 'min-h-2')}>
      {track}
      {numbers != null && numbers !== false && (
        <span className="nums inline-flex items-center gap-1 font-display text-xs leading-tight font-semibold text-ink" aria-hidden="true">{numbers}</span>
      )}
    </span>
  );
}

/** The bar in words; also part of a pressable HeroCard's name. */
export function poiseText({ value, max, cover, frazzled, label }: Pick<PoiseBarProps, 'value' | 'max' | 'cover' | 'frazzled' | 'label'>): string {
  const top = whole(max);
  const v = whole(value, 0, top);
  const shield = whole(cover ?? 0);
  return [
    label ? say(COPY.poise, { who: label, value: v, max: top }) : say(COPY.poiseBare, { value: v, max: top }),
    shield > 0 && say(COPY.cover, { n: shield }), (frazzled || v === 0) && say(COPY.frazzled),
  ].filter(Boolean).join(', ');
}

export function PoiseBar({ value, max, cover, frazzled, size = 'md', label, showNumbers }: PoiseBarProps): JSX.Element {
  const top = whole(max);
  const v = whole(value, 0, top);
  const shield = whole(cover ?? 0);
  const down = Boolean(frazzled) || v === 0;
  const mode = useMotionMode();
  const seen = useBarMemory(down ? 0 : v, mode);
  const low = !down && pct(v, top) <= 30;
  const shownCover = down ? 0 : Math.min(shield, top);
  const fill = pct(v, top);
  const coverPct = pct(shownCover, top);
  const text = poiseText({ value, max, cover, frazzled, label });
  const grow = seen.dir > 0 && 'rpgu-a-grow';
  const numbers = showNumbers ?? size === 'md';
  return (
    <BarRow
      size={size}
      meter={{ 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': top, 'aria-valuenow': v, 'aria-valuetext': text }}
      track={
        <span className="rpgu-track" data-size={size} data-empty={down || undefined}>
          {!down && <Ghost seen={seen} max={top} />}
          <span className={cx('rpgu-fill', low ? 'rpgu-fill--low' : 'rpgu-fill--poise', grow)} data-testid="poise-fill" style={{ width: down ? 0 : width(v, top) }}>
            <Glow seen={seen} />
          </span>
          {coverPct > 0 && <span className={cx('rpgu-hatch', grow)} style={{ width: `${coverPct}%`, left: `${Math.min(fill, 100 - coverPct)}%` }} />}
        </span>
      }
      numbers={down
        ? (numbers || size === 'sm') && <><BiscuitGlyph size={14} />{say(COPY.frazzled)}</>
        : numbers && <>{low && <DropGlyph size={12} />}<span>{`${v} / ${top}`}{shield > 0 && ` +${shield}`}</span></>}
    />
  );
}

export function TangleBar({ value, max, settled, size = 'md', label, showNumbers, preview }: TangleBarProps): JSX.Element {
  const top = whole(max);
  const v = whole(value, 0, top);
  const mode = useMotionMode();
  const seen = useBarMemory(v, mode);
  const numbers = showNumbers ?? size === 'md';
  if (settled) {
    return (
      <BarRow
        size={size} meter={{ 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': top, 'aria-valuenow': 0, 'aria-valuetext': label ? say(COPY.settledOf, { who: label }) : say(COPY.settled) }}
        track={
          <span className="relative flex min-w-14 flex-[1_1_6rem] items-center" style={{ minHeight: size === 'md' ? 18 : 14 }}>
            <span className="rpgu-rope-line w-full" />
            <span className="absolute inset-0 grid place-items-center"><BowGlyph size={size === 'md' ? 26 : 20} /></span>
          </span>
        }
        numbers={numbers && say(COPY.settled)}
      />
    );
  }
  const left = pct(v, top);
  const loops = left > 66 ? 3 : left > 33 ? 2 : 1;
  const most = preview ? whole(preview.max, 0, v) : 0;
  const least = preview ? whole(preview.min, 0, most) : 0;
  const hint = preview && most > 0
    ? least >= v ? say(COPY.settlesIt) : least === most ? say(COPY.about, { min: least }) : say(COPY.aboutRange, { min: least, max: most })
    : undefined;
  const text = [label ? say(COPY.tangle, { who: label, value: v, max: top }) : say(COPY.tangleBare, { value: v, max: top }), hint].filter(Boolean).join(', ');
  const cut = (n: number): { width: string; left: string } => ({ width: width(n, top), left: width(v - n, top) });
  return (
    <BarRow
      size={size} meter={{ 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': top, 'aria-valuenow': v, 'aria-valuetext': text }}
      track={
        <span className="rpgu-track" data-size={size}>
          <Ghost seen={seen} max={top} />
          <span className={cx('rpgu-fill rpgu-fill--rope', seen.dir > 0 && 'rpgu-a-grow')} style={{ width: width(v, top) }}>
            <span
              key={seen.dir < 0 ? seen.n : 'still'} className={cx('rpgu-loops', seen.dir < 0 && 'rpgu-a-unravel')} data-loops={loops}
              style={{ '--loop-w': `${24 / loops}px` } as CSSProperties}
            />
            <Glow seen={seen} />
          </span>
          {most > 0 && <span className="rpgu-hatch" data-testid="tangle-preview" style={{ ...cut(most), '--hatch': 'var(--oh-ink)' } as CSSProperties} />}
          {least > 0 && <span className="rpgu-hatch rpgu-hatch--dense" style={{ ...cut(least), '--hatch': 'var(--oh-ink)' } as CSSProperties} />}
        </span>
      }
      numbers={(numbers || hint) && <span>{numbers && `${v} / ${top}`}{numbers && hint && ' · '}{hint}</span>}
    />
  );
}

// ----- Focus -----------------------------------------------------------------------------------------------------------

type PipLook = 'full' | 'spend' | 'empty' | 'short' | 'gain';
const DROP = 'M8 1.3C9.5 4 13.3 6.5 13.3 10A5.3 5.3 0 0 1 2.7 10C2.7 6.5 6.5 4 8 1.3z';
function Pip({ look, px, hatchId }: { look: PipLook; px: number; hatchId: string }): JSX.Element {
  const line = look === 'short' ? 'var(--oh-warn)' : look === 'empty' ? 'var(--oh-line-strong)' : 'var(--oh-shell)';
  return (
    <svg width={px} height={px * 1.06} viewBox="0 0 16 17" aria-hidden="true" data-pip={look} style={{ flex: 'none', overflow: 'visible' }}>
      <path
        d={DROP} fill={look === 'full' ? 'var(--oh-shell)' : look === 'spend' ? `url(#${hatchId})` : 'var(--oh-surface)'}
        stroke={line} strokeWidth="1.8" strokeDasharray={look === 'short' ? '2.5 2' : undefined}
      />
      {look === 'full' && <path d="M5.6 9.5q.3 2.2 2 2.8" stroke="var(--oh-surface)" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity=".7" />}
      {look === 'spend' && <path d="M9.5 14.5h5" stroke="var(--oh-ink)" strokeWidth="2.2" strokeLinecap="round" />}
      {look === 'gain' && <path d="M8 7.3v5.4M5.3 10h5.4" stroke="var(--oh-shell)" strokeWidth="1.8" strokeLinecap="round" />}
    </svg>
  );
}

/** What a move costs, as full pips; dashed in the warning colour when there is not enough. */
export function CostPips({ cost, short }: { cost: number; short: boolean }): JSX.Element {
  return (
    <span role="img" aria-label={say(COPY.costs, { n: cost })} className="inline-flex items-center gap-1" data-short={short || undefined}>
      {Array.from({ length: cost }, (_, i) => <Pip key={i} look={short ? 'short' : 'full'} px={12} hatchId="" />)}
    </span>
  );
}

export const MAX_FOCUS = 3;
export function FocusPips({ value, preview = 0, max = MAX_FOCUS, size = 'md' }: FocusPipsProps): JSX.Element {
  const top = whole(max, 0, 20);
  const v = whole(value, 0, top);
  const cost = Number.isNaN(preview) ? 0 : Math.trunc(preview);
  const mode = useMotionMode();
  const seen = useBarMemory(v, mode);
  const hatchId = useId();
  const spend = Math.min(Math.max(cost, 0), v);
  const short = Math.max(cost - v, 0);
  const gain = Math.min(Math.max(-cost, 0), top - v);
  const look = (i: number): PipLook => (i < v ? (i >= v - spend ? 'spend' : 'full') : i < v + short ? 'short' : i < v + gain ? 'gain' : 'empty');
  const text = [
    say(COPY.focus, { value: v, max: top }),
    short > 0 ? say(COPY.needsMore, { n: short }) : cost > 0 ? say(COPY.focusUses, { n: cost }) : cost < 0 && say(COPY.focusGives, { n: -cost }),
  ].filter(Boolean).join(', ');
  const px = size === 'md' ? 16 : 12;
  return (
    <span role="img" aria-label={text} className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <span key={short > 0 ? `short-${short}` : 'ok'} className={cx('inline-flex items-center gap-1', short > 0 && mode === 'normal' && 'rpgu-a-wiggle')}>
        <svg width="0" height="0" className="absolute" aria-hidden="true">
          <pattern id={hatchId} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="3" height="3" fill="var(--oh-surface)" /><rect width="1.5" height="3" fill="var(--oh-shell)" />
          </pattern>
        </svg>
        {Array.from({ length: top }, (_, i) => {
          const fresh = seen.dir > 0 && i === v - 1;
          return <span key={fresh ? `p${seen.n}` : i} className={cx('inline-flex', fresh && 'rpgu-a-pop')}><Pip look={look(i)} px={px} hatchId={hatchId} /></span>;
        })}
      </span>
      {short > 0 && <span className="text-xs font-bold text-warn" aria-hidden="true">{say(COPY.needsMore, { n: short })}</span>}
    </span>
  );
}

// ----- Tether ----------------------------------------------------------------------------------------------------------

function TetherKnot({ tied, ready, px }: { tied: boolean; ready: boolean; px: number }): JSX.Element {
  return (
    <svg width={px} height={px} viewBox="0 0 20 20" aria-hidden="true" data-knot={tied ? 'tied' : 'loose'} style={{ position: 'relative', flex: 'none', overflow: 'visible' }}>
      {ready && <circle cx="10" cy="10" r="11.3" fill="var(--oh-pearl-soft)" stroke="var(--oh-pearl)" strokeWidth="1.7" />}
      {tied ? (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1.5 13.5C6 15.5 14.5 9 14 5.5 13.7 3 10.5 3 10 5.5 9.5 3 6.3 3 6 5.5 5.5 9 14 15.5 18.5 13.5" stroke="var(--oh-surface)" strokeWidth="6" />
          <path d="M1.5 13.5C6 15.5 14.5 9 14 5.5 13.7 3 10.5 3 10 5.5 9.5 3 6.3 3 6 5.5 5.5 9 14 15.5 18.5 13.5" stroke="var(--oh-pearl)" strokeWidth="3.3" />
        </g>
      ) : (
        <path d="M1 13.5c5 0 13 .5 13-5a4 4 0 0 0-8 0c0 5.5 8 5 13 5" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="1.7" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function TetherMeter({ value, pulse, max = 5, spliceCost = 3, compact }: TetherMeterProps): JSX.Element {
  const top = whole(max, 0, 20);
  const v = whole(value, 0, top);
  const ready = spliceCost > 0 && v >= spliceCost;
  const mode = useMotionMode();
  const [beat, setBeat] = useState({ on: Boolean(pulse), n: 0 });
  if (beat.on !== Boolean(pulse)) setBeat({ on: Boolean(pulse), n: beat.n + (pulse ? 1 : 0) });
  const lively = beat.n > 0 && mode === 'normal';
  const caption = [say(COPY.tether, { value: v, max: top }), ready && say(COPY.spliceReady)].filter(Boolean).join(' · ');
  const px = compact ? 14 : 20;
  return (
    <div role="meter" aria-valuemin={0} aria-valuemax={top} aria-valuenow={v} aria-valuetext={caption} aria-label={caption} className="inline-flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1">
      <span className={cx('relative inline-flex items-center px-1', compact ? 'gap-1.5 py-0.5' : 'gap-2.5 py-1.5')}>
        <svg className="absolute inset-x-0 top-1/2 h-2 w-full -translate-y-1/2" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 5q25 2 50 0t50 0" stroke="var(--oh-line-strong)" strokeWidth="2" fill="none" vectorEffect="non-scaling-stroke" />
          {lively && <path key={beat.n} className="rpgu-a-pulse-line" d="M0 5q25 2 50 0t50 0" stroke="var(--oh-pearl)" strokeWidth="4" strokeDasharray="20 200" fill="none" />}
        </svg>
        {Array.from({ length: top }, (_, i) => {
          const fresh = lively && i === v - 1;
          return (
            <span key={fresh ? `k${beat.n}` : i} className={cx('relative inline-flex', fresh && 'rpgu-a-pop')}>
              <TetherKnot tied={i < v} ready={ready && i < spliceCost} px={px} />
            </span>
          );
        })}
      </span>
      {!compact && (
        <span className="text-xs leading-tight font-bold text-ink-2" aria-hidden="true">
          {say(COPY.tether, { value: v, max: top })}{ready && <span className="text-pearl"> · {say(COPY.spliceReady)}</span>}
        </span>
      )}
    </div>
  );
}
