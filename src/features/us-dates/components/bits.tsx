// Small shared pieces: chips that scroll in their own row, the offline line, thread pill, loading shapes.
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { CloudOff } from 'lucide-react';
import { Chip, EmptyState, Button, Screen, Skeleton } from '@/core/ui';
import { ThreadButton, useThreadCount, type UsRef } from '@/kits/us-common-kit';
import { OFFLINE } from '../copy';
import { useDates } from '../context';

/** Filter chips in one row that scrolls by itself, never the page. */
export function FilterChips<T extends string>({ label, options, on, onToggle }: {
  label: string;
  options: readonly { value: T; label: string }[];
  on: readonly T[];
  onToggle(value: T): void;
}): ReactElement {
  return (
    <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 scrollbar-none">
      {options.map((o) => (
        <span key={o.value} className="shrink-0"><Chip selected={on.includes(o.value)} onClick={() => onToggle(o.value)}>{o.label}</Chip></span>
      ))}
    </div>
  );
}
export const toggled = <T,>(list: readonly T[], value: T): T[] => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export function OfflineLine(): ReactElement | null {
  const { online } = useDates();
  if (online) return null;
  return (
    <p role="status" className="mb-3 flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2 text-sm text-ink-2">
      <CloudOff size={16} aria-hidden="true" className="shrink-0" />{OFFLINE}
    </p>
  );
}

/** The thread pill, only once somebody has said something. */
export function ThreadIfAny({ target }: { target: UsRef }): ReactElement | null {
  return useThreadCount(target) > 0 ? <ThreadButton target={target} compact /> : null;
}

/** Says a line to screen readers. It is filled in a moment after it appears: a region that arrives full stays silent. */
export function Announce({ children }: { children: string }): ReactElement {
  const [said, setSaid] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSaid(children), 120);
    return () => clearTimeout(timer);
  }, [children]);
  return <p className="sr-only" role="status" aria-live="polite">{said}</p>;
}

/** Blocks in the shape of what is coming. */
export function LoadingScreen({ title, shape = 'rows' }: { title: string; shape?: 'rows' | 'card' | 'doors' | 'grid' }): ReactElement {
  const blocks: Record<typeof shape, ReactNode> = {
    rows: Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={64} />),
    card: <><Skeleton height={400} /><Skeleton height={48} /></>,
    doors: <><div className="grid grid-cols-3 gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} height={132} />)}</div><Skeleton height={64} /><Skeleton height={64} /><Skeleton height={110} /></>,
    grid: <div className="grid grid-cols-3 gap-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} variant="circle" height={96} width={96} />)}</div>,
  };
  return <Screen title={title}><div className="flex flex-col gap-3" aria-busy="true">{blocks[shape]}</div></Screen>;
}

/** The deck could not be fetched: a first visit without a connection. */
export function DeckMissing({ retry }: { retry(): void }): ReactElement {
  return (
    <Screen title="Dates">
      <EmptyState icon="🌊" title="The deck is still at sea" body="It comes along the first time you have a connection, and stays."
        action={<Button onClick={retry}>Try again</Button>} />
    </Screen>
  );
}

/** What was last here, so a sheet keeps its content while it slides away. */
export function useLast<T>(value: T | null): T | null {
  const last = useRef(value);
  useEffect(() => {
    if (value !== null) last.current = value;
  }, [value]);
  return value ?? last.current;
}
