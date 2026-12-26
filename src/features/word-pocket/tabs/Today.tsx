// Today: what waits for me in the word games, the two daily puzzles, and a few others (spec 3.5).
import { Check, ChevronRight } from 'lucide-react';
import { go, link } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import type { Feature, TodayItem } from '@/core/registry';
import { useInbox } from '@/core/services';
import { Card, Chip, EmptyState, ListRow, Skeleton } from '@/core/ui';
import { copy } from '../content';
import { WORD_GAMES } from '../logic/league';
import { forYou } from '../logic/today';
import { Part } from '../parts';
import { installed } from '../store';

const PUZZLES = ['word-tide-table', 'word-anemone'];
const MAX_CHIPS = 4;

function PuzzleRow({ feature, item }: { feature: Feature; item: TodayItem | null }) {
  const done = item?.state === 'done';
  return (
    <ListRow
      leading={feature.icon} title={feature.title} subtitle={item?.label ?? feature.tagline} clamp={false} chevron={false}
      onClick={() => go(item?.link ?? link(feature.id))}
      trailing={done
        ? <span className="flex items-center gap-1 font-bold text-good"><Check size={18} strokeWidth={3} aria-hidden="true" />{copy.done}</span>
        : <ChevronRight size={20} className="text-ink-3" aria-hidden="true" />}
    />
  );
}

/** The manifest's own hook, called in a component of its own that is keyed by the game. */
function PuzzleWithItem({ feature, useItem }: { feature: Feature; useItem: () => TodayItem | null }) {
  return <PuzzleRow feature={feature} item={useItem()} />;
}

export function Today() {
  const { features, loading } = useFeatures();
  const { items, markRead } = useInbox();
  const here = installed(features);
  const byId = new Map(here.map((feature) => [feature.id, feature]));
  const waiting = forYou(items, new Set(byId.keys()));
  const puzzles = PUZZLES.flatMap((id) => byId.get(id) ?? []);
  const others = WORD_GAMES.filter((id) => !PUZZLES.includes(id)).flatMap((id) => byId.get(id) ?? []).slice(0, MAX_CHIPS);

  if (loading && here.length === 0) return <div aria-busy="true"><Skeleton variant="card" height={140} /></div>;
  if (waiting.length + puzzles.length + others.length === 0) return <EmptyState icon="🏖️" title={copy.quiet} />;
  return (
    <>
      {waiting.length > 0 && (
        <Part title={copy.forYouToday}>
          <Card padded={false}>
            {waiting.map((item) => (
              <ListRow
                key={item.id} leading={byId.get(item.feature)?.icon} title={item.title} subtitle={item.body} clamp={false}
                onClick={() => {
                  void markRead(item.id);
                  go(item.link ?? link(item.feature));
                }}
              />
            ))}
          </Card>
        </Part>
      )}
      {puzzles.length > 0 && (
        <Part title={copy.puzzles}>
          <Card padded={false}>
            {puzzles.map((feature) => (feature.todayItem
              ? <PuzzleWithItem key={feature.id} feature={feature} useItem={feature.todayItem} />
              : <PuzzleRow key={feature.id} feature={feature} item={null} />))}
          </Card>
        </Part>
      )}
      {others.length > 0 && (
        <Part title={copy.pick}>
          <div className="flex flex-wrap gap-x-2 gap-y-3">
            {others.map((feature) => <Chip key={feature.id} icon={feature.icon} onClick={() => go(link(feature.id))}>{feature.title}</Chip>)}
          </div>
        </Part>
      )}
    </>
  );
}
