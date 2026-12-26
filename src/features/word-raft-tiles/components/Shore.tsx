// Every way a game can have no board to show, as one friendly page.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { copy } from '../data/copy';
import type { GamePhase } from '../hooks/useGame';
import { RaftArt } from './art';

export function Shore({ phase, onPutAway, busy = false }: { phase: Exclude<GamePhase, 'ready'>; onPutAway?: () => void; busy?: boolean }) {
  const nav = useNav();
  const { trouble } = copy;
  const back = <Button variant={phase === 'missing' || phase === 'abandoned' ? 'primary' : 'ghost'} onClick={() => nav.go('/')}>{trouble.back}</Button>;
  if (phase === 'loading') {
    return (
      <Screen title={copy.title} back={() => nav.go('/')}>
        <div className="flex flex-col gap-4" aria-busy="true" data-testid="loading"><Skeleton height={44} /><Skeleton height={340} /><Skeleton height={52} /></div>
      </Screen>
    );
  }
  const page: Record<Exclude<GamePhase, 'ready' | 'loading'>, { title: string; body?: string; action: ReactNode }> = {
    missing: { title: trouble.missing, body: trouble.missingBody, action: back },
    abandoned: { title: trouble.away, body: trouble.awayBody, action: back },
    unsupported: { title: trouble.unsupported, action: <><Button onClick={() => window.location.reload()}>{trouble.reload}</Button>{back}</> },
    tangled: { title: trouble.tangled, body: trouble.tangledBody, action: <><Button loading={busy} onClick={onPutAway}>{trouble.putAway}</Button>{back}</> },
  };
  const { title, body, action } = page[phase];
  return (
    <Screen title={copy.title} back={() => nav.go('/')}>
      <div className="rt-afloat flex justify-center pt-6"><RaftArt width={200} /></div>
      <EmptyState compact title={title} body={body} action={<div className="flex flex-col gap-2">{action}</div>} />
    </Screen>
  );
}
