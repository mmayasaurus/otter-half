// The small states several screens share: a skeleton, a quiz that rests, one that drifted off, one from a newer app.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { DISCLAIMER, TITLE } from '../types';

export function Loading({ title = TITLE }: { title?: string }) {
  return (
    <Screen title={title} back={useHome()}>
      <div className="flex flex-col gap-4" aria-busy="true"><Skeleton variant="card" height="9rem" /><Skeleton variant="card" height="4rem" /><Skeleton variant="card" height="4rem" /></div>
    </Screen>
  );
}

export function useHome(): () => void {
  const nav = useNav();
  return () => nav.go('/', { replace: true });
}

export function Notice(p: { icon?: string; title: string; body?: string; action?: ReactNode; screen?: string }) {
  const home = useHome();
  return (
    <Screen title={p.screen ?? TITLE} back={home}>
      <EmptyState icon={p.icon ?? '🛟'} title={p.title} body={p.body} action={p.action ?? <Button onClick={home}>Back to the shelf</Button>} />
    </Screen>
  );
}

export const Drifted = () => <Notice icon="🌊" title="That one has drifted off." />;
export const Broken = ({ retry }: { retry: () => void }) => <Notice icon="🌊" title="That quiz didn't wash up. Try again?" action={<Button onClick={retry}>Try again</Button>} />;
export const TooNew = () => <Notice title="This quiz needs the newest tide. Refresh to get it." action={<Button onClick={() => window.location.reload()}>Refresh</Button>} />;

export const Disclaimer = () => <p className="text-center text-[0.875rem] leading-snug text-ink-2">{DISCLAIMER}</p>;
