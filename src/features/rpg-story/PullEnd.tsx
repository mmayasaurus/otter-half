// One end of the rope: what it is asked, and the pulling (spec 3.8, 4.9). Knows nothing about documents.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { BAR, LATCH_MS, TRIES_BEFORE_HINT, answerHolds, fill, holdingOption, slipLine } from './rules/pull';
import type { Ask } from './script';
import { STRINGS } from './strings';
import { t } from './parts';
import type { Id } from './types';

export interface PullEndProps {
  step: number; total: number; asks: Ask[]; used: readonly Id[];
  /** The clue of ask `i`: shown, or still at the other end. */
  clueOf(ask: Ask, i: number): string | null; partnerName: string;
  /** My partner has paws on the same heave right now. */
  both: boolean; busy: boolean;
  onPull(on: boolean): void; onBar(bar: number): void; onDone(picks: Id[]): void;
}

export function PullEnd({ step, total, asks, used, clueOf, partnerName, both, busy, onPull, onBar, onDone }: PullEndProps): JSX.Element {
  const [answers, setAnswers] = useState<Id[]>([]);
  const [slip, setSlip] = useState<{ line: string; tries: number } | null>(null);
  const [mode, setMode] = useState<'off' | 'held' | 'latched'>('off');
  const [full, setFull] = useState(false);
  const calm = useReducedMotion();
  const bar = useRef(0);
  const [shown, setShown] = useState(0);
  const down = useRef<{ at: number; was: 'off' | 'held' | 'latched' } | null>(null);
  const latest = useRef({ both, onPull, onBar, onDone, answers });
  latest.current = { both, onPull, onBar, onDone, answers };
  const pulling = mode !== 'off' && !full;

  useEffect(() => {
    if (!pulling) return undefined;
    let frame = 0;
    let last = performance.now();
    let third = Math.floor((bar.current / BAR) * 3);
    latest.current.onPull(true);
    const again = setInterval(() => latest.current.onPull(true), 1000);
    const tick = (): void => {
      const at = performance.now();
      bar.current = fill(bar.current, Math.min(250, at - last), latest.current.both);
      last = at;
      const now3 = Math.floor((bar.current / BAR) * 3);
      if (now3 > third) {
        third = now3;
        haptics.tap();
        sfx.tone(150 + now3 * 45, 0.12, { type: 'sawtooth', volume: 0.07 });
      }
      setShown(bar.current);
      latest.current.onBar(bar.current);
      if (bar.current >= BAR) {
        setMode('off');
        setFull(true);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(again);
      latest.current.onPull(false);
    };
  }, [pulling]);
  useEffect(() => { if (full) latest.current.onDone(latest.current.answers); }, [full]);

  const toggle = useCallback((): void => {
    if (full) latest.current.onDone(latest.current.answers); // the write did not get through: ask again
    else setMode((m) => (m === 'off' ? 'latched' : 'off'));
  }, [full]);
  const release = (cancelled: boolean): void => {
    const d = down.current;
    down.current = null;
    if (!d) return;
    if (cancelled) setMode('off');
    else if (performance.now() - d.at < LATCH_MS) setMode(d.was === 'off' ? 'latched' : 'off');
    else setMode((m) => (m === 'off' ? m : 'off'));
  };
  const asking = asks[answers.length];
  useEffect(() => {
    if (asking) return undefined;
    const key = (e: KeyboardEvent): void => {
      if (e.key.toLowerCase() !== 'p' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).matches('input, textarea')) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [asking, toggle]);

  if (asking) {
    const taken = [...used, ...answers];
    const clue = clueOf(asking, answers.length);
    const right = slip && slip.tries >= TRIES_BEFORE_HINT ? holdingOption(asking, taken) : undefined;
    return (
      <div className="story-rise flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card" key={answers.length} data-testid="ask">
        <p className="font-display text-lg leading-snug font-semibold">{asking.prompt}</p>
        {asking.clue && (clue
          ? <p className="rounded-card bg-pearl-soft px-3 py-2 leading-snug"><span className="block text-xs font-bold text-ink-2">{STRINGS.clueShown}</span>{clue}</p>
          : <p className="rounded-card bg-surface-2 px-3 py-2 text-sm leading-snug font-semibold text-ink-2">{t(STRINGS.askFor, { partner: partnerName })}</p>)}
        <div className="flex flex-col gap-2">
          {asking.options.map((o, i) => (
            <button
              key={o.id} type="button" data-choice={i + 1}
              className="flex min-h-12 w-full flex-col justify-center rounded-control bg-surface-2 px-4 py-2.5 text-left leading-snug font-bold active:scale-[0.98]"
              style={{ boxShadow: right === o.id ? 'inset 0 0 0 2.5px var(--oh-good)' : 'inset 0 0 0 1.5px var(--oh-line)' }}
              onClick={() => {
                if (answerHolds(asking, o.id, taken)) {
                  sfx.play('place');
                  haptics.light();
                  setSlip(null);
                  setAnswers((a) => [...a, o.id]);
                } else {
                  sfx.play('pop', { volume: 0.4 });
                  setSlip((s) => ({ line: slipLine(asking, o.id) ?? STRINGS.pullSlip, tries: (s?.tries ?? 0) + 1 }));
                }
              }}
            >{o.label}{right === o.id && <span className="text-xs font-semibold text-ink-2">{STRINGS.rightOne}</span>}</button>
          ))}
        </div>
        {slip && <p key={slip.tries} role="status" className="story-rise leading-snug text-ink-2">{slip.line}</p>}
      </div>
    );
  }

  const pct = (100 * shown) / BAR;
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button" aria-pressed={pulling} data-testid="pull" disabled={busy && full}
        className={cx('relative h-24 w-full touch-none overflow-hidden rounded-card font-display text-2xl font-semibold text-adventure-ink select-none', pulling && both && !calm && 'story-hum')}
        style={{ background: 'color-mix(in oklab, var(--oh-adventure) 72%, var(--oh-ink))', boxShadow: pulling ? 'inset 0 4px 10px rgb(0 0 0 / 0.25)' : 'var(--oh-shadow-card)' }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (full || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          down.current = { at: performance.now(), was: mode };
          if (mode === 'off') setMode('held');
          haptics.tap();
        }}
        onPointerUp={() => release(false)} onPointerCancel={() => release(true)}
        onClick={(e) => { if (e.detail === 0 || full) toggle(); }}
      >
        <span className="absolute inset-y-0 left-0" style={{ width: `${pct}%`, background: both && pulling ? 'var(--oh-pearl)' : 'var(--oh-adventure)' }} aria-hidden="true" />
        <span className="relative">{pulling ? STRINGS.pulling : STRINGS.pull}</span>
      </button>
      <p className="text-center text-sm font-semibold text-ink-2" role="status">
        {pulling && both ? STRINGS.bothPulling : mode === 'latched' ? STRINGS.latched : STRINGS.holdOr}
      </p>
      <p className="text-center text-xs font-bold text-ink-2">{t(STRINGS.step, { n: step + 1, max: total })}</p>
    </div>
  );
}

