import { useRef, type JSX, type KeyboardEvent, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cx } from '@/core/ui';

export interface Tile<T extends string> {
  value: T;
  /** Spoken and, unless `quiet`, shown under the picture. */
  label: string;
  node: ReactNode;
}
interface TilesProps<T extends string> {
  /** Names the group, and each tile in front of its own label: "Ears: Tufted". */
  label: string;
  items: readonly Tile<T>[]; value: T | undefined; onPick(value: T): void;
  /** `strip` scrolls sideways, `wrap` uses more lines. */
  layout?: 'strip' | 'wrap';
  quiet?: boolean; className?: string;
}

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
/** Arrow keys, Home and End inside a radio group; the pick follows the focus, as in a native one. */
export function onRadioKeys(e: KeyboardEvent<HTMLElement>): void {
  // a group inside one of the cards looks after itself
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')].filter((r) => r.closest('[role="radiogroup"]') === e.currentTarget);
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  const by = STEP[e.key];
  const to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : by === undefined ? -1 : (at + by + all.length) % all.length;
  if (to < 0) return;
  e.preventDefault();
  all[to]!.focus();
  all[to]!.click();
}
/** Exactly one radio of a group is in the tab order: the chosen one, or the first. */
export const tabStop = (chosen: boolean, none: boolean, i: number): 0 | -1 => (chosen || (none && i === 0) ? 0 : -1);

export function Tick({ className }: { className?: string }): JSX.Element {
  return (
    <span aria-hidden className={cx('grid size-5 place-items-center rounded-full bg-primary text-primary-ink shadow-card', className)}>
      <Check size={13} strokeWidth={3.5} />
    </span>
  );
}

export function Tiles<T extends string>({ label, items, value, onPick, layout = 'strip', quiet, className }: TilesProps<T>): JSX.Element {
  const group = useRef<HTMLDivElement>(null);
  const none = !items.some((i) => i.value === value);
  return (
    <div
      ref={group} role="radiogroup" aria-label={label} onKeyDown={onRadioKeys}
      className={cx('flex gap-2', layout === 'strip' ? '-mx-4 snap-x scroll-px-4 overflow-x-auto px-4 py-1 [scrollbar-width:none]' : 'flex-wrap py-1', className)}
    >
      {items.map((it, i) => {
        const on = it.value === value;
        return (
          <button
            key={it.value} type="button" role="radio" aria-checked={on} aria-label={`${label}: ${it.label}`} tabIndex={tabStop(on, none, i)}
            onClick={() => onPick(it.value)}
            className={cx(
              'relative flex min-h-11 min-w-11 flex-none snap-start flex-col items-center justify-center gap-0.5 rounded-control border-2 p-1.5 text-xs font-bold transition-[border-color,background-color,scale] duration-150 active:scale-95',
              on ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink-2',
            )}
          >
            {it.node}
            {!quiet && <span aria-hidden className="max-w-20 leading-tight">{it.label}</span>}
            {on && <Tick className="absolute -top-1 -right-1" />}
          </button>
        );
      })}
    </div>
  );
}
