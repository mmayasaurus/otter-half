// The bar that replaces the turn bar's status row while missed moves are shown, and a self-contained stepper for
// games that bring their own layout (spec 4.8).
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import type { Comfort, TableEvent } from '@/kits/table-core-kit';
import { useReducedMotion } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { dwellMs, watchdogMs } from './catchup';
import { CAPTIONS, fill } from './copy';
import { EARLIER_MS, POSTCARD_PAUSE_MS } from './playMachine';
import { MoverFace } from './small/SideFace';
import type { CatchUpStep, Mover } from './types';
import './shell.css';

const DOTS_MAX = 6;

export interface CatchUpBarProps {
  by: Mover | null;
  lines: string[];
  step: number;
  total: number;
  onSkip(): void;
}

export function CatchUpBar({ by, lines, step, total, onSkip }: CatchUpBarProps): ReactElement {
  const [first, second] = lines;
  const more = lines.length - 2;
  return (
    <div className="flex min-h-[72px] items-center gap-3 border-t border-line bg-tone-soft px-3 py-1.5" data-catchup={`${step + 1}/${total}`}>
      <MoverFace by={by} size={44} />
      <div className="min-w-0 flex-1">
        <div key={`${step}${first ?? ''}`} className="ts-fade">
          <p className="truncate font-semibold">{first ?? (by ? fill(CAPTIONS.preparing, { name: by.name }) : '')}</p>
          {second && <p className="truncate text-sm text-ink-2">{second}{more > 0 && ` · ${fill(CAPTIONS.more, { n: more })}`}</p>}
        </div>
        {total > 1 && (total <= DOTS_MAX ? (
          <div className="mt-1.5 flex gap-1.5" role="img" aria-label={`Move ${step + 1} of ${total}`}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={cx('h-1.5 rounded-pill', i === step ? 'w-4 bg-tone' : i < step ? 'w-1.5 bg-tone' : 'w-1.5 bg-line-strong')} />
            ))}
          </div>
        ) : (
          <p className="nums mt-0.5 text-xs font-semibold text-ink-2">{step + 1} / {total}</p>
        ))}
      </div>
      <Button variant="secondary" className="h-11 shrink-0" onClick={onSkip}>Skip</Button>
    </div>
  );
}

export function Postcard({ by, text, onDismiss }: { by: Mover | null; text: string; onDismiss?(): void }): ReactElement {
  return (
    <button
      type="button" onClick={onDismiss} data-postcard
      className="ts-post pointer-events-auto mx-auto flex max-w-[92%] items-center gap-2.5 rounded-control border border-line bg-surface px-3 py-2 text-left shadow-pop"
    >
      <MoverFace by={by} size={40} />
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-ink-2">{by?.name ?? ''}</span>
        <span className="block font-display text-base leading-snug break-words">{text}</span>
      </span>
      <span className="sr-only">, tap to put away</span>
    </button>
  );
}

export interface CatchUpProps {
  events: TableEvent[];
  lines: string[];
  note?: string;
  speed: Comfort['speed'];
  onDone(): void;
  children(playing: TableEvent[] | null, onPlayed: () => void): ReactNode;
  steps?: CatchUpStep[];
  onStep?(index: number): void;
  by?: Mover;
  earlier?: number;
}

/** Plays one run of missed moves by itself. `useTablePlay` does the same with the session's own positions. */
export function CatchUp(p: CatchUpProps): ReactElement {
  const steps = p.steps ?? [{ events: p.events, lines: p.lines, ...(p.note ? { note: p.note } : {}) }];
  const reduced = useReducedMotion();
  const total = steps.length;
  const earlier = p.earlier ?? 0;
  const [index, setIndex] = useState(earlier > 0 ? -1 : 0);
  const [landed, setLanded] = useState(false);
  const [resting, setResting] = useState(false);
  const started = useRef(0);
  const done = useRef(false);
  const latest = useRef(p);
  latest.current = p;
  const step = index >= 0 ? steps[index] : undefined;

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    latest.current.onDone();
  }, []);

  useEffect(() => {
    if (index < 0) {
      const timer = setTimeout(() => setIndex(0), EARLIER_MS);
      return () => clearTimeout(timer);
    }
    if (index >= total) {
      finish();
      return;
    }
    started.current = Date.now();
    latest.current.onStep?.(index);
    return undefined;
  }, [index, total, finish]);

  const events = step?.events.length ?? 0;
  const note = step?.note;
  useEffect(() => {
    if (index < 0 || index >= total) return;
    const age = Date.now() - started.current;
    const wait = resting ? POSTCARD_PAUSE_MS : landed ? dwellMs(total, p.speed, reduced) - age : watchdogMs(events, p.speed) - age;
    const timer = setTimeout(() => {
      if (note && !resting && index < total - 1) {
        setResting(true);
        return;
      }
      setResting(false);
      setLanded(false);
      setIndex(index + 1);
    }, Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [index, total, landed, resting, p.speed, reduced, events, note]);

  const onPlayed = useCallback(() => setLanded(true), []);
  const lines = index < 0 ? [earlier === 1 ? CAPTIONS.earlierOne : fill(CAPTIONS.earlier, { n: earlier })] : (step?.lines ?? steps[total - 1]?.lines ?? []);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative flex min-h-0 flex-1 flex-col">
        {p.children(resting || !step ? null : step.events, onPlayed)}
        {note && (resting || index === total - 1) && <div className="absolute inset-x-0 bottom-2"><Postcard by={p.by ?? null} text={note} /></div>}
      </div>
      <CatchUpBar by={p.by ?? null} lines={lines} step={Math.min(Math.max(0, index), total - 1)} total={total} onSkip={finish} />
    </div>
  );
}
