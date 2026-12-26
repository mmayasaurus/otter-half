// Quantity and face. It only ever builds bids that beat the one on the table; everything else is answered in words.
import { useEffect, useRef, type KeyboardEvent, type ReactElement, type Ref } from 'react';
import { CircleHelp, Minus, Plus } from 'lucide-react';
import { sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { PipFace } from '@/kits/table-dice-kit';
import { TEXT, WHY, count, some } from '../content';
import { FACES, current, ladder, minQuantity, onTable, tooLow } from '../rules';
import type { BidMove, Face, LiarState } from '../rules';
import { Peek } from './Peek';

export type Chosen = { q: number; f: Face } | null;
const HOLD_MS = 420;
const REPEAT_MS = 140;
const STEP = 'grid size-12 shrink-0 touch-manipulation place-items-center rounded-control border border-line-strong bg-surface text-ink shadow-card transition-transform select-none active:scale-95 aria-disabled:border-line aria-disabled:text-ink-3 aria-disabled:shadow-none';

/** One tap is one step; a finger that stays down keeps stepping until there is nowhere to go. */
function Stepper({ label, icon: Icon, off, onStep }: { label: string; icon: typeof Plus; off: boolean; onStep(held: boolean): boolean }): ReactElement {
  const step = useRef(onStep);
  step.current = onStep;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const repeated = useRef(false);
  const stop = (): void => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const again = (): void => {
    repeated.current = true;
    if (step.current(true)) timer.current = setTimeout(again, REPEAT_MS);
  };
  return (
    <button
      type="button" className={STEP} aria-label={label} aria-disabled={off || undefined}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        stop();
        repeated.current = false;
        timer.current = setTimeout(again, HOLD_MS);
      }}
      onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        stop();
        if (!repeated.current) step.current(false);
        repeated.current = false;
      }}
    >
      <Icon size={22} aria-hidden="true" />
    </button>
  );
}

export function LadderPeek({ view, side = 'right' }: { view: LiarState; side?: 'left' | 'right' }): ReactElement {
  const next = ladder(current(view), view.wilds, onTable(view)).slice(0, 6);
  return (
    <Peek above side={side} label={TEXT.peek} title={TEXT.next} trigger={<CircleHelp size={22} aria-hidden="true" />} className="grid size-11 place-items-center rounded-pill text-ink-2">
      <ol className="flex flex-wrap gap-x-1.5 gap-y-1 text-sm" data-steps>
        {next.map((b, i) => <li key={i} className="whitespace-nowrap">{some(b.q, b.f)}{i < next.length - 1 ? ',' : ''}</li>)}
      </ol>
      <p className="mt-1.5 text-sm text-ink-2">{TEXT.nextNote(view.wilds)}</p>
    </Peek>
  );
}

export function BidPicker({ view, pick, onPick, onWhy, firstFace }: {
  view: LiarState; pick: Chosen; onPick(m: BidMove): void; onWhy(line: string): void; firstFace?: Ref<HTMLButtonElement>;
}): ReactElement {
  const cur = current(view);
  const T = onTable(view);
  const least = (f: Face): number | null => minQuantity(cur, f, view.wilds, T);
  const face = pick?.f ?? cur?.f ?? null;
  const low = face === null ? 1 : least(face);
  const shown = pick?.q ?? low ?? T;

  const choose = (q: number, f: Face): void => {
    sfx.play('tick', { volume: 0.3 });
    onPick({ t: 'bid', q, f });
  };
  /** False once there is nowhere further to go. */
  const step = (by: 1 | -1, held: boolean): boolean => {
    if (face === null) {
      if (!held) onWhy(WHY.pickFace);
      return false;
    }
    const q = pick ? pick.q + by : by === 1 && low !== null && low + 1 <= T ? low + 1 : low;
    if (low === null || q === null) {
      if (!held) onWhy(WHY.spent);
      return false;
    }
    if (q < 1 || q < low || q > T) {
      if (!held) onWhy(tooLow(view, Math.max(q, 0), face) ?? WHY.odd);
      return false;
    }
    choose(q, face);
    return true;
  };
  const keys = (e: KeyboardEvent): void => {
    const by = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    step(by, false);
  };

  return (
    <div className="w-full max-w-[24rem]" data-picker>
      <div className="flex items-center justify-center gap-2">
        <span className="size-11 shrink-0" aria-hidden="true" />
        <Stepper label={TEXT.fewer} icon={Minus} off={face !== null && low !== null && (pick ? pick.q <= low : false)} onStep={(held) => step(-1, held)} />
        <div
          role="spinbutton" tabIndex={0} aria-label={TEXT.quantity} aria-valuemin={low ?? undefined} aria-valuemax={T} aria-valuenow={shown}
          aria-valuetext={face === null ? count(shown) : some(shown, face)} onKeyDown={keys}
          className={cx('flex h-12 min-w-[7.5rem] items-center justify-center rounded-control px-1 font-display text-2xl font-bold whitespace-nowrap', !pick && 'text-ink-3')} data-chosen={pick ? '' : undefined}
        >
          <span key={shown} className="ld-roll">{count(shown)}</span>
          <span>{face === null ? '' : <>&nbsp;{face}{shown === 1 ? '' : 's'}</>}</span>
        </div>
        <Stepper label={TEXT.more} icon={Plus} off={shown >= T && face !== null} onStep={(held) => step(1, held)} />
        <LadderPeek view={view} />
      </div>
      <div role="group" aria-label={TEXT.faces} className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(3rem,1fr))] justify-items-center gap-2">
        {FACES.map((f, i) => {
          const q = least(f);
          const on = pick?.f === f;
          return (
            <button
              key={f} ref={i === 0 ? firstFace : undefined} type="button" aria-label={TEXT.face(f, q === null ? null : count(q))} aria-pressed={on} aria-disabled={q === null || undefined} data-face={f}
              className="group flex w-12 touch-manipulation flex-col items-center"
              onClick={() => (q === null ? onWhy(WHY.spent) : choose(Math.max(pick?.q ?? 0, q), f))}
            >
              <span className={cx(
                'grid size-12 place-items-center rounded-control border-2 transition-transform group-active:scale-95',
                on ? '-translate-y-0.5 border-primary bg-primary text-primary-ink shadow-card' : q === null ? 'border-line bg-surface-2 text-ink-3 opacity-60' : 'border-line-strong bg-surface text-ink shadow-card',
              )}>
                <PipFace value={f} size={34} decorative />
              </span>
              <span className={cx('mt-0.5 text-xs leading-none font-bold', on ? 'text-ink' : 'text-ink-2')} aria-hidden="true">{q === null ? '–' : `${q}+`}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
