// Everything that washed up for me: turns, gifts, waves and news. Unread first by weight of ink, not by nagging.
import { useMemo } from 'react';
import { CheckCheck, X } from 'lucide-react';
import { Button, EmptyState, IconButton, Screen, Skeleton, cx, formatDay, formatRelative } from '@/core/ui';
import { day, useInbox, type InboxItem } from '@/core/services';
import { useFeatures } from '@/core/registry';
import { go } from '@/core/nav';
import { FeatureIcon } from '../parts/common';
import { targetOf } from '../logic/inbox';
import { groupByDay } from '../logic/days';

const KIND: Record<InboxItem['kind'], string> = { turn: 'Your move', nudge: 'A little nudge', gift: 'Left for you', info: '' };

export function InboxScreen() {
  const inbox = useInbox();
  const { features } = useFeatures();
  const groups = useMemo(() => groupByDay(inbox.items, (i) => i.at, day.key), [inbox.items]);
  return (
    <Screen
      title="Inbox"
      subtitle={inbox.unread > 0 ? `${inbox.unread} new` : undefined}
      actions={inbox.unread > 0 ? <IconButton label="Mark all as read" icon={<CheckCheck size={22} />} onClick={() => void inbox.markAllRead()} /> : undefined}
    >
      <div className="mx-auto flex max-w-[34rem] flex-col gap-5">
        {inbox.loading ? (
          <Skeleton variant="text" lines={4} />
        ) : inbox.items.length === 0 ? (
          <EmptyState icon="🐚" title="Calm waters" body="Turns in your games, notes and little gifts from your partner land here." action={<Button variant="secondary" onClick={() => go('/play', { replace: true })}>Find a game</Button>} />
        ) : (
          groups.map((group) => (
            <section key={group.key}>
              <h2 className="mb-1.5 px-1 text-sm font-bold text-ink-3">{formatDay(group.at)}</h2>
              <ul className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
                {group.items.map((item) => {
                  const feature = features.find((f) => f.id === item.feature);
                  const unread = item.readAt == null;
                  return (
                    <li key={item.id} className={cx('flex items-stretch border-line not-first:border-t', unread && 'bg-accent-soft')}>
                      <button
                        type="button"
                        onClick={() => {
                          void inbox.markRead(item.id);
                          const to = targetOf(item, features);
                          if (to !== '/inbox') go(to);
                        }}
                        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 text-left active:opacity-70"
                      >
                        <FeatureIcon feature={feature ?? { icon: item.kind === 'nudge' ? '👋' : '💌', category: 'system' }} size={42} className={unread ? 'bg-surface' : undefined} />
                        <span className="min-w-0 flex-1">
                          <span className={cx('block leading-snug text-ink', unread ? 'font-extrabold' : 'font-semibold')}>
                            {item.title}
                            {unread && <span className="sr-only"> (new)</span>}
                          </span>
                          {item.body && <span className="line-clamp-2 text-sm text-ink-2">{item.body}</span>}
                          <span className="block text-[0.8rem] text-ink-3">{[KIND[item.kind], formatRelative(item.at)].filter(Boolean).join(', ')}</span>
                        </span>
                      </button>
                      <IconButton label={`Remove "${item.title}"`} icon={<X size={18} />} className="self-center text-ink-3" onClick={() => void inbox.dismiss(item.id)} />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </Screen>
  );
}
