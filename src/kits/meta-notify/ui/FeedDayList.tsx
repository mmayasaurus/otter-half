import type { FeedDay } from '../logic/feed';
import { WakeTrail } from './art';
import { FeedRow } from './FeedRow';

/** One day of the Wake: a heading, and its rows strung on the wavy trail. */
export function FeedDayList({ day, target, level = 2 }: { day: FeedDay; target?: string | null; level?: 2 | 3 }) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section aria-label={day.label}>
      <Heading className="pb-1.5 text-sm font-bold text-ink-2">{day.label}</Heading>
      <div className="relative pl-5">
        <WakeTrail className="absolute inset-y-0 left-0" />
        <ul className="flex flex-col gap-1.5">
          {day.items.map((item) => <FeedRow key={item.id} item={item} highlight={item.id === target} />)}
        </ul>
      </div>
    </section>
  );
}
