// Small shared pieces: words for the rules, the frame of a yarn's screen, and the way out when there is nothing to show.
import { Children } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Badge, Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { TITLE } from '../config';
import type { Vis } from '../logic/types';

export const VIS_LABEL: Record<Vis, string> = { line: 'last line only', words: 'last five words', all: 'whole story' };
export const OFFLINE_START = 'No signal. Starting a yarn needs a connection. Your picks are kept.';
export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export function Facts({ children }: { children: ReactNode }) {
  return <ul className="flex flex-wrap justify-center gap-2">{Children.toArray(children).map((c, i) => <li key={i}><Badge tone="neutral">{c}</Badge></li>)}</ul>;
}

export function Gone({ title, body }: { title: string; body?: string }) {
  const nav = useNav();
  return (
    <Screen title={TITLE} back={() => nav.go('/', { replace: true })}>
      <EmptyState icon="🧶" title={title} body={body} action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the lobby</Button>} />
    </Screen>
  );
}

export function Unrolling({ label = 'Unrolling the yarn' }: { label?: string }) {
  return (
    <Screen title={TITLE}>
      <div role="status" aria-label={label} className="flex flex-col gap-4"><Skeleton variant="card" height={120} /><Skeleton variant="card" height={180} /></div>
    </Screen>
  );
}
