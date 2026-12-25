import { Badge, Card, Skeleton } from '@/core/ui';
import { CardMenu, DEPTH_NAMES, useResolved, type Dealt } from '../index';
import { demoDeck, type Talk } from './demoDeck';

function textOf(d: Dealt<Talk>): string { return d.source === 'resting' ? 'This card is resting. On to the next.' : d.card.text; }

/** One card of a round, looked up by its id as a feature would. */
export function DealtCard({ id }: { id: string }) {
  const { status, cards } = useResolved(demoDeck, [id]);
  const d = cards[0];
  if (status !== 'ready' || !d) return <Skeleton variant="card" height={92} />;
  return (
    <Card data-card={id} data-source={d.source} data-topics={d.source === 'resting' ? undefined : (d.card.topics ?? []).join(' ')}>
      <div className="flex items-start gap-2">
        <p className={d.source === 'resting' ? 'flex-1 text-ink-3 italic' : 'flex-1 font-display text-lg text-ink'}>{textOf(d)}</p>
        {d.source !== 'resting' && <CardMenu deck={demoDeck} cardId={d.id} authorId={d.source === 'custom' ? d.authorId : undefined} />}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Badge>{d.source}</Badge>
        {d.source !== 'resting' && <Badge tone="cove">{DEPTH_NAMES[d.card.depth]}</Badge>}
        {d.source !== 'resting' && d.card.topics?.map((t) => <Badge key={t} tone="shell">{t}</Badge>)}
      </div>
    </Card>
  );
}
