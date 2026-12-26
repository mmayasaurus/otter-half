// /s/:id: one address for the whole life of a round.
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { useSession } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import type { FactsSession as Round } from '../logic/types';
import { FactsSession } from './FactsSession';

export function SessionScreen({ id }: { id: string }): JSX.Element {
  const nav = useNav();
  const { status, session } = useSession(id);
  const home = (): void => nav.go('/', { replace: true });
  if (status === 'loading') return <Screen title="Fishy Facts" back={home}><Skeleton variant="card" height="10rem" /><Skeleton variant="card" height="6rem" className="mt-4" /></Screen>;
  if (!session || session.status === 'archived' || session.moduleId !== MODULE_ID || session.mode !== 'facts') {
    return (
      <Screen title="Fishy Facts" back={home}>
        <EmptyState icon="🎣" title="This one drifted off." body="It was taken back, or it floated for too long." action={<Button onClick={home}>Back to Something Fishy</Button>} />
      </Screen>
    );
  }
  return <FactsSession key={id} session={session as Round} />;
}
