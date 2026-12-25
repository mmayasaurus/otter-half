// The feed: what the two of you have been up to, by day.
import { useMemo } from 'react';
import { Button, EmptyState, Screen, Skeleton, cx, formatDay, formatTime } from '@/core/ui';
import { day, useActivity } from '@/core/services';
import { useFeatures } from '@/core/registry';
import { useMembers } from '@/core/sdk';
import { go } from '@/core/nav';
import { groupByDay } from '../logic/days';
import { targetOf } from '../logic/inbox';

export function ActivityScreen() {
  const feed = useActivity(40);
  const { features } = useFeatures();
  const members = useMembers();
  const groups = useMemo(() => groupByDay(feed.items, (e) => e.at, day.key), [feed.items]);
  return (
    <Screen title="Lately on the Raft" subtitle="Little moments, newest first">
      <div className="mx-auto flex max-w-[34rem] flex-col gap-6">
        {feed.loading && feed.items.length === 0 ? (
          <Skeleton variant="text" lines={5} />
        ) : feed.items.length === 0 ? (
          <EmptyState icon="🌊" title="Your story starts here" body="Finished games, small wins and things you do together will drift past here." action={<Button variant="secondary" onClick={() => go('/', { replace: true })}>Back to Home</Button>} />
        ) : (
          groups.map((group) => (
            <section key={group.key}>
              <h2 className="mb-2 font-display text-[1.15rem] font-semibold text-ink">{formatDay(group.at)}</h2>
              <ul className="relative flex flex-col before:absolute before:top-4 before:bottom-4 before:left-[1.31rem] before:border-l-2 before:border-dotted before:border-line-strong">
                {group.items.map((e) => {
                  const by = members.find((m) => m.id === e.by);
                  return (
                    <li key={e.id}>
                      <button type="button" onClick={() => go(targetOf({ id: e.id, feature: e.feature, title: '', link: e.link }, features))} className="relative flex min-h-14 w-full items-center gap-3 rounded-control py-1.5 pr-1 text-left active:opacity-70">
                        <span
                          aria-hidden="true"
                          className={cx('grid h-11 w-11 shrink-0 place-items-center rounded-full border-[2.5px] bg-surface text-xl', e.together && 'border-pearl')}
                          style={e.together ? undefined : { borderColor: by?.color }}
                        >
                          {e.icon ?? features.find((f) => f.id === e.feature)?.icon ?? '🌊'}
                        </span>
                        <span className="min-w-0 flex-1 leading-snug text-ink">
                          <b>{e.line.subject}</b> {e.line.predicate}
                        </span>
                        <span className="shrink-0 text-[0.8rem] text-ink-3">{formatTime(e.at)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
        {feed.hasMore && <Button variant="ghost" onClick={feed.loadMore}>Show earlier days</Button>}
      </div>
    </Screen>
  );
}
