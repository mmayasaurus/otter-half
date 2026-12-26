// One title, large: who holds it, the card it came from and the days you agreed (spec 3.8).
import { Heart } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { Button, Card, EmptyState, ListRow, Screen, Section, Skeleton, Stack, formatDay } from '@/core/ui';
import { useKeepsakes } from '@/kits/party-play-kit';
import { TitleCard, holdersOf } from '../components/TitleCard';
import { MODULE_ID } from '../config';
import { useTitles } from '../hooks/useFinish';
import { usePair } from '../hooks/usePair';

const DAYS_SHOWN = 5;

export function TitlePlaque({ id }: { id: string }) {
  const nav = useNav();
  const { me, other } = usePair();
  const { titles, loading } = useTitles();
  const { features } = useFeatures();
  const shelf = useKeepsakes({ moduleId: MODULE_ID, kind: 'title' });
  const title = titles.get(id);
  const back = (): void => nav.back();
  if (loading) return <Screen title="Title" back={back}><Skeleton variant="card" height="14rem" /></Screen>;
  if (!title?.text) {
    return (
      <Screen title="Title" back={back}>
        <EmptyState icon="🎖️" title="That title has drifted off." body="Every other one is still on the shelf."
          action={<Button onClick={() => nav.go('/', { replace: true })}>Back to Otter Confessions</Button>} />
      </Screen>
    );
  }
  const hearted = shelf.some((k) => k.id === title.keepsakeId && Object.keys(k.hearts ?? {}).length > 0);
  const days = Object.entries(title.sessions ?? {}).sort((x, y) => y[1] - x[1]).slice(0, DAYS_SHOWN);
  return (
    <Screen title="Title" back={back} footer={(
      <Stack gap={1}>
        <Button size="lg" block onClick={() => nav.go('/new?deck=which')}>Deal Which Otter?</Button>
        {features.some((f) => f.id === 'party-sandbar') ? <Button variant="ghost" block onClick={() => nav.open('party-sandbar', '/shelf/titles')}>See the whole shelf</Button> : null}
      </Stack>
    )}>
      <TitleCard size="plaque" holders={holdersOf(title.holder, [me, other])} text={title.text} mood="delighted"
        footnote={hearted ? <span className="inline-flex items-center gap-1.5"><Heart size={14} aria-hidden="true" fill="currentColor" className="text-accent" />Hearted on the shelf</span> : undefined} />
      <p className="mt-5 text-center text-[1.0625rem] leading-snug text-ink-2 [overflow-wrap:anywhere]">Which of us would {title.prompt}?</p>
      {days.length > 0 ? (
        <Section title="Agreed on">
          <Card padded={false}>{days.map(([sid, at]) => <ListRow key={sid} title={formatDay(at)} chevron onClick={() => nav.go(`/s/${sid}`)} />)}</Card>
        </Section>
      ) : null}
    </Screen>
  );
}
