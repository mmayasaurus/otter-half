// Small pieces several screens share: the paws of whoever is keen, moods, the flying cover, cardboard glasses.
import type { ReactElement } from 'react';
import { PawPrint } from 'lucide-react';
import { haptics, prefersReducedMotion, sfx } from '@/core/fx';
import { Chip, cx } from '@/core/ui';
import { ThreadButton, useThreadCount, whoName } from '@/kits/us-common-kit';
import { KINDS, MOODS } from '../copy';
import { setKeen } from '../actions';
import { moodsOf } from '../logic/items';
import { itemRef } from '../refs';
import { useShelf, type Shelf } from '../shelf';
import type { Item } from '../types';

export const partnerName = (s: Pick<Shelf, 'partner'>): string => s.partner?.name ?? 'your partner';
/** Mine to change: ours, or on my own pile. */
export const isMine = (item: Item, s: Pick<Shelf, 'me'>): boolean => item.who === 'both' || item.who === s.me.id;
export const pileOf = (item: Item, s: Pick<Shelf, 'me' | 'partner'>): string => whoName(item.who, s.me, s.partner);

/** "Film · from the baker" */
export const lineOf = (item: Item): string => `${KINDS[item.kind].label}${item.from ? ` · from ${item.from}` : ''}`;

export function KeenPaws({ item }: { item: Item }): ReactElement | null {
  const { me, partner } = useShelf();
  const keen = [me, ...(partner ? [partner] : [])].filter((m) => item.keen?.[m.id] !== undefined);
  if (keen.length === 0) return null;
  return (
    <span role="img" aria-label={`Keen: ${keen.map((m) => (m.id === me.id ? 'you' : m.name)).join(' and ')}`} className="inline-flex shrink-0 items-center">
      {keen.map((m) => <PawPrint key={m.id} className="sh-paw size-4 rotate-12" style={{ color: `color-mix(in oklab, ${m.color} 82%, var(--oh-ink))` }} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />)}
    </span>
  );
}

/** My paw on it, on and off. */
export function KeenToggle({ item, wide }: { item: Item; wide?: boolean }): ReactElement {
  const shelf = useShelf();
  const on = item.keen?.[shelf.me.id] !== undefined;
  const flip = (): void => {
    sfx.play('tap');
    haptics.tap();
    setKeen(shelf, item, !on);
  };
  return (
    <button type="button" aria-pressed={on} aria-label={`Keen on ${item.title}`} onClick={flip}
      className={cx('inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-pill font-bold', wide ? 'border-2 border-line bg-surface px-4 text-ink' : 'text-ink-3')}>
      <span key={String(on)} className={cx('grid place-items-center', on && 'sh-paw')} style={on ? { color: `color-mix(in oklab, ${shelf.me.color} 82%, var(--oh-ink))` } : undefined}>
        <PawPrint className="size-6" fill={on ? 'currentColor' : 'none'} strokeWidth={2} aria-hidden="true" />
      </span>
      {wide && 'Keen'}
    </button>
  );
}

export function MoodChips({ item, className }: { item: Item; className?: string }): ReactElement | null {
  const moods = moodsOf(item);
  if (moods.length === 0) return null;
  return <div className={cx('flex flex-wrap gap-1.5', className)}>{moods.map((m) => <Chip key={m} size="sm" icon={MOODS[m].emoji}>{MOODS[m].label}</Chip>)}</div>;
}

/** The comments of a row, only once there are any. */
export function RowThread({ item }: { item: Item }): ReactElement | null {
  const ref = itemRef(item);
  return useThreadCount(ref) > 0 ? <span className="-my-3 inline-flex"><ThreadButton target={ref} compact /></span> : null;
}

/** A cover leaves the sheet and lands on the board behind it. */
export function flyToBoard(from: Element | null): void {
  const art = from?.querySelector('svg');
  const slot = document.querySelector('[data-landing]');
  if (!art || !slot || prefersReducedMotion() || typeof art.animate !== 'function') return;
  const [a, b] = [art.getBoundingClientRect(), slot.getBoundingClientRect()];
  const ghost = document.createElement('div');
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, { position: 'fixed', left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, zIndex: 'var(--oh-z-toast)', pointerEvents: 'none', transformOrigin: '0 0' });
  ghost.append(art.cloneNode(true));
  document.body.append(ghost);
  const [x, y] = [b.left - a.left, b.top - a.top];
  const fly = ghost.animate([
    { transform: 'none' },
    { transform: `translate(${x * 0.35 - 14}px, ${y * 0.55}px) scale(1.1) rotate(-14deg)`, offset: 0.45 },
    { transform: `translate(${x}px, ${y}px) scale(${b.width / a.width})` },
  ], { duration: 520, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' });
  fly.onfinish = () => ghost.remove();
  fly.oncancel = () => ghost.remove();
}

/** For whoever is on their own at the front of the queue: cardboard, one arm slightly bent. */
export function Glasses({ size }: { size: number }): ReactElement {
  return (
    <svg viewBox="0 0 60 24" width={size} height={(size * 24) / 60} aria-hidden="true" className="absolute left-1/2 top-[36%] -translate-x-1/2 -rotate-3">
      <path d="M3 5 H57 V17 Q57 20 54 20 H38 Q35 20 34 16 Q33 11 30 11 Q27 11 26 16 Q25 20 22 20 H6 Q3 20 3 17 Z" fill="var(--oh-surface)" stroke="var(--oh-ink)" strokeWidth="1.5" />
      <rect x="7" y="8" width="16" height="9" rx="1.5" fill="var(--oh-accent)" opacity="0.85" /><rect x="37" y="8" width="16" height="9" rx="1.5" fill="var(--oh-cove)" opacity="0.85" />
    </svg>
  );
}
