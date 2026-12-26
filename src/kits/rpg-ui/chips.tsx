// Marks, speeds and signals: always a shape and a word, or the word as the accessible name.
import { useRef, useState, type JSX, type KeyboardEvent, type ReactNode } from 'react';
import { cx, Sheet } from '@/core/ui';
import { MarkIcon } from '@/kits/rpg-art';
import type { Signal } from '@/kits/rpg-engine';
import { COPY, MARK_INFO, SIGNAL_INFO, SIGNAL_ORDER, SPEED_INFO, say } from './copy';
import { cleanName } from './fmt';
import { HourglassGlyph, Keep, SIGNAL_GLYPH, SPEED_GLYPH, SparkGlyph } from './glyphs';
import { useMotionMode } from './motion';
import { whole } from './num';
import type { MarkChipProps, SignalBadgeProps, SignalPickerProps, SpeedTagProps } from './types';

type FaceProps = Omit<MarkChipProps, 'byName' | 'onPress'>;
/** The picture and the words, without a button: for use inside a card that is already one. */
export function MarkFace({ mark, turns, mine, cashableByMe, size = 'md' }: FaceProps): JSX.Element {
  const mode = useMotionMode();
  const count = turns === undefined ? undefined : whole(turns, 0, 99);
  const fading = count !== undefined && count <= 1 && mode === 'normal';
  return (
    <span className="rpgu-mark__pill" data-size={size}>
      {mine !== undefined && <span className="rpgu-mark__notch" data-side={mine ? 'mine' : 'theirs'} />}
      {cashableByMe && (
        <svg className={cx('rpgu-mark__sparkle', mode === 'normal' && 'rpgu-a-march')} aria-hidden="true">
          <rect x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)" rx={size === 'sm' ? 16 : 18} />
        </svg>
      )}
      <Keep><MarkIcon mark={mark} size={size === 'sm' ? 22 : 18} /></Keep>
      {size === 'md' && <span>{MARK_INFO[mark].label}</span>}
      {size === 'md' && count !== undefined && (
        <span className={cx('nums inline-flex items-center gap-0.5 text-ink-2', fading && 'rpgu-a-blink')}>{count}<HourglassGlyph size={11} /></span>
      )}
      {size === 'md' && cashableByMe && <span className="rpgu-tag" data-size="sm" data-tone="shell">{say(COPY.cash)}</span>}
      {size === 'sm' && count !== undefined && <span className={cx('rpgu-mark__count nums', fading && 'rpgu-a-blink')}>{count}</span>}
      {size === 'sm' && cashableByMe && <span className="rpgu-mark__star"><SparkGlyph size={14} /></span>}
    </span>
  );
}

export function MarkChip({ mark, turns, mine, cashableByMe, byName, size = 'md', onPress }: MarkChipProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const { label, blurb } = MARK_INFO[mark];
  const count = turns === undefined ? undefined : say(COPY.markTurns, { n: whole(turns, 0, 99) });
  const named = byName !== undefined && cleanName(byName) !== '';
  const setBy = (low: boolean): string | undefined => {
    if (mine === true) return say(low ? COPY.setByYouLow : COPY.setByYou);
    if (named) return say(low ? COPY.setByLow : COPY.setBy, { name: byName });
    return mine === false ? say(low ? COPY.setByPartnerLow : COPY.setByPartner) : undefined;
  };
  const name = [label, count, setBy(true), cashableByMe && say(COPY.canCash)].filter(Boolean).join(', ');
  return (
    <>
      <button type="button" className="rpgu-mark rpgu-press" aria-label={name} onClick={onPress ? () => onPress() : () => setOpen(true)}>
        <MarkFace mark={mark} turns={turns} mine={mine} cashableByMe={cashableByMe} size={size} />
      </button>
      {!onPress && (
        <Sheet open={open} onClose={() => setOpen(false)} title={label} tone="adventure">
          <div className="flex flex-col gap-3 pb-2">
            <div className="flex items-center gap-4">
              <span className="grid size-16 flex-none place-items-center rounded-card bg-surface-2"><MarkIcon mark={mark} size={44} /></span>
              <div className="min-w-0">
                <p className="font-display text-lg leading-snug">{blurb}</p>
                <p className="mt-0.5 text-sm font-semibold text-ink-2">{[setBy(false), count].filter(Boolean).join(' · ')}</p>
              </div>
            </div>
            <p className="text-ink-2">{say(COPY.markRule)}</p>
          </div>
        </Sheet>
      )}
    </>
  );
}

export function SpeedTag({ speed, size = 'md' }: SpeedTagProps): JSX.Element {
  const Glyph = SPEED_GLYPH[speed];
  const { label, blurb } = SPEED_INFO[speed];
  return (
    <span className="rpgu-tag" data-size={size} title={blurb}>
      <Glyph size={size === 'sm' ? 11 : 13} />{label}<span className="oh-sr">. {blurb}</span>
    </span>
  );
}

const COLS = 3;
export function SignalPicker({ value, onPick, onClear, disabled }: SignalPickerProps): JSX.Element {
  const [focused, setFocused] = useState<Signal | null>(null);
  const cells = useRef(new Map<Signal, HTMLButtonElement>());
  const told = focused ?? value;
  const tap = (s: Signal): void => {
    if (disabled) return;
    if (s === value) onClear?.();
    else onPick(s);
  };
  const move = (e: KeyboardEvent, i: number): void => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLS, ArrowUp: -COLS }[e.key];
    if (!step || disabled) return;
    e.preventDefault();
    cells.current.get(SIGNAL_ORDER[(i + step + SIGNAL_ORDER.length) % SIGNAL_ORDER.length])?.focus();
  };
  return (
    <div className={cx('flex flex-col gap-2', disabled && 'opacity-55')}>
      <div role="radiogroup" aria-label={say(COPY.signalGroup)} aria-disabled={disabled || undefined} className="grid grid-cols-3 gap-2">
        {SIGNAL_ORDER.map((s, i) => {
          const Glyph = SIGNAL_GLYPH[s];
          return (
            <button
              key={s} type="button" role="radio" aria-checked={s === value} aria-disabled={disabled || undefined}
              ref={(el) => { if (el) cells.current.set(s, el); }}
              tabIndex={s === (focused ?? value ?? SIGNAL_ORDER[0]) ? 0 : -1}
              className="rpgu-signal rpgu-press" onClick={() => tap(s)} onKeyDown={(e) => move(e, i)}
              onFocus={() => setFocused(s)} onBlur={() => setFocused(null)}
            >
              <Glyph size={24} />{SIGNAL_INFO[s].label}
            </button>
          );
        })}
      </div>
      <p className="min-h-5 text-center text-sm leading-snug text-ink-2">{told ? SIGNAL_INFO[told].blurb : say(COPY.signalHint)}</p>
    </div>
  );
}

export function SignalBadge({ signal, fromName }: SignalBadgeProps): JSX.Element {
  const Glyph = SIGNAL_GLYPH[signal];
  const { label } = SIGNAL_INFO[signal];
  return (
    <span className="rpgu-tag" data-tone="partner" style={{ padding: '0.25rem 0.625rem', fontSize: '0.8125rem' }}>
      <Glyph size={16} /><span className="min-w-0 wrap-anywhere">{fromName === undefined ? label : say(COPY.signaled, { from: fromName, label })}</span>
    </span>
  );
}

/** Rarity as one to four notches; always next to its word or inside a labelled row. */
export function Notches({ n }: { n: number }): JSX.Element {
  return <span className="rpgu-notches" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} data-on={i < n || undefined} />)}</span>;
}
/** `wrap`: the words may break inside the tag, for one that holds a name. */
export function Tag({ tone, wrap, children }: { tone?: 'me' | 'partner' | 'both' | 'shell'; wrap?: boolean; children: ReactNode }): JSX.Element {
  return <span className={cx('rpgu-tag', wrap ? 'wrap-anywhere' : 'flex-none')} data-size="sm" data-tone={tone}>{children}</span>;
}
