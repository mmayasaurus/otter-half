import type { ReactElement } from 'react';
import { CloudOff } from 'lucide-react';
import { Button, Card, EmptyState, Skeleton } from '@/core/ui';
import { COPY } from '../text';
import type { Deal } from '../types';
import { EmptyClamOtter } from './cameos';
import { usePeople } from './people';
import './prompts.css';

/** What to show while there is no card: a card-shaped skeleton, "the tide's out", or "couldn't fetch the cards". */
export function DealNotice({ deal, onTopics, onWrite }: {
  deal: Pick<Deal, 'status' | 'offline'>; onTopics?(): void; onWrite?(): void;
}): ReactElement | null {
  const { me } = usePeople();
  if (deal.status === 'ready' || deal.status === 'idle') return null;
  if (deal.status === 'empty') {
    return (
      <div className="flex flex-col items-center pt-4">
        <EmptyClamOtter member={me} />
        <EmptyState compact title={COPY.emptyTitle} body={COPY.emptyBody} action={(onTopics || onWrite) && (
          <div className="flex flex-wrap justify-center gap-2">
            {onTopics && <Button onClick={onTopics}>Open topics</Button>}
            {onWrite && <Button variant="secondary" onClick={onWrite}>Write one of your own</Button>}
          </div>
        )} />
      </div>
    );
  }
  if (deal.offline) return <EmptyState compact icon={CloudOff} title="Still ashore" body={COPY.offlineCards} />;
  return (
    <Card padded="lg" aria-busy="true" aria-label="Fetching the card">
      <div className="flex flex-col gap-3"><Skeleton className="h-8 w-28" /><Skeleton className="h-7 w-full" /><Skeleton className="h-7 w-3/4" /></div>
    </Card>
  );
}
