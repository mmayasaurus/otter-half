// /s/:id: one address for the whole life of a session.
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { useSession } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import type { BuoySession, EchoSession } from '../logic/types';
import { BuoySessionView } from './BuoySessionView';
import { EchoSessionView } from './EchoSessionView';

export function SessionScreen({ id }: { id: string }) {
  const nav = useNav();
  const { status, session } = useSession(id);
  const home = (): void => nav.go('/', { replace: true });
  if (status === 'loading') return <Screen title="Same Wave" back={home}><Skeleton variant="card" height="6rem" /><Skeleton variant="card" height="10rem" className="mt-4" /></Screen>;
  if (!session || session.status === 'archived' || session.moduleId !== MODULE_ID) {
    return (
      <Screen title="Same Wave" back={home}>
        <EmptyState icon="🌊" title="This one drifted off." body="It was taken back, or it floated for too long."
          action={<Button onClick={home}>Back to Same Wave</Button>} />
      </Screen>
    );
  }
  return session.mode === 'echo'
    ? <EchoSessionView key={id} session={session as EchoSession} />
    : <BuoySessionView key={id} session={session as BuoySession} />;
}
