// /s/:id: one address for the whole life of a session.
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { useSession } from '@/kits/party-play-kit';
import type { DilemmaSession, SplitSession } from '../logic/types';
import { DilemmaSessionView } from './DilemmaSessionView';
import { SplitSessionView } from './SplitSessionView';

export function SessionScreen({ id }: { id: string }) {
  const nav = useNav();
  const { status, session } = useSession(id);
  const home = (): void => nav.go('/', { replace: true });
  if (status === 'loading') return <Screen title="Rather Otter" back={home}><Skeleton variant="card" height="12rem" /></Screen>;
  if (!session || session.status === 'archived' || session.moduleId !== 'party-rather') {
    return (
      <Screen title="Rather Otter" back={home}>
        <EmptyState icon="🫧" title="This one drifted off." body="It was taken back, or it floated for too long."
          action={<Button onClick={home}>Back to Rather Otter</Button>} />
      </Screen>
    );
  }
  return session.mode === 'split-second'
    ? <SplitSessionView key={id} session={session as SplitSession} />
    : <DilemmaSessionView key={id} session={session as DilemmaSession} />;
}
