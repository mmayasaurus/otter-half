// /s/:id: one address for the whole life of a session.
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { useSession } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import { DECK_TITLES, isDeckKey } from '../logic/types';
import type { ConfSession } from '../logic/types';
import { SessionView } from './SessionView';

export function SessionScreen({ id }: { id: string }) {
  const nav = useNav();
  const { status, session } = useSession(id);
  const home = (): void => nav.go('/', { replace: true });
  if (status === 'loading') return <Screen title="Otter Confessions" back={home}><Skeleton variant="card" height="12rem" /></Screen>;
  if (!session || session.status === 'archived' || session.moduleId !== MODULE_ID || !isDeckKey(session.mode)) {
    return (
      <Screen title={session && isDeckKey(session.mode) ? DECK_TITLES[session.mode] : 'Otter Confessions'} back={home}>
        <EmptyState icon="🫧" title="This one drifted off." body="It was taken back, or it floated for too long."
          action={<Button onClick={home}>Back to Otter Confessions</Button>} />
      </Screen>
    );
  }
  return <SessionView session={session as ConfSession} />;
}
