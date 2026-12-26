// What a withdrawn page, a mistyped address and somebody else's private page all look like (spec 3.6).
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';

export function Nothing({ title = 'Nothing here right now', body = 'Pages that are shown to you turn up in Left for you.' }: { title?: string; body?: string }): ReactNode {
  const nav = useNav();
  const home = (): void => nav.go('/', { replace: true });
  return <Screen title="Reed Notes" back={home}><EmptyState icon="🌾" title={title} body={body} action={<Button variant="secondary" onClick={home}>Back</Button>} /></Screen>;
}
export const Waiting = ({ title = 'Reed Notes' }: { title?: string }): ReactNode => (
  <Screen title={title}><div className="grid gap-4" aria-busy="true"><Skeleton className="h-28 rounded-card" /><Skeleton className="h-16 rounded-card" /></div></Screen>
);
