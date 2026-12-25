// Something else to do, for when today's ring is full or has not arrived.
import { useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { useSpace } from '@/core/sdk';
import { Card, ListRow, Section } from '@/core/ui';
import { raftDayKey } from '@/kits/word-duo-kit';
import { copy } from '../data/copy';
import type { People } from '../hooks/usePeople';
import { addDays } from '../logic/ring';
import type { DayKey } from '../types';

const TIDE_TABLE = 'word-tide-table';

export function MoreToDo({ people, dayKey }: { people: People; dayKey: DayKey }) {
  const nav = useNav();
  const space = useSpace();
  const yesterday = addDays(dayKey, -1);
  const hasPast = yesterday >= raftDayKey(space.createdAt);
  const tide = getFeature(TIDE_TABLE);
  if (!hasPast && !people.partner && !tide) return null;
  return (
    <Section title={copy.more}>
      <Card padded={false}>
        {hasPast && <ListRow leading="🐚" title={copy.morePast} subtitle={copy.morePastSub} onClick={() => nav.go('/archive')} />}
        {people.partner && <ListRow leading="🌱" title={copy.moreMake(people.partner.name)} subtitle={copy.moreMakeSub} onClick={() => nav.go('/make')} />}
        {tide && <ListRow leading={tide.icon} title={copy.moreTide} subtitle={copy.moreTideSub} onClick={() => nav.open(TIDE_TABLE)} />}
      </Card>
    </Section>
  );
}
