// The shelf (spec 3.7): every finished note, both ways, by month.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { Avatar, Badge, Button, Card, ChipGroup, EmptyState, Screen, Section, Skeleton, cx, formatDate } from '@/core/ui';
import { useCalmMode } from '@/kits/word-play-kit';
import { SEAL_NAME, t } from '../copy';
import { resultShort } from '../parts/EndCard';
import { isFinished, isKnownPub, snippet, swapDone, swapOf } from '../rules';
import type { InkMail } from '../types';
import type { Shore } from '../useNote';

const PAGE = 30;
type Filter = 'all' | 'me' | 'mine';
const month = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' });

function ShelfRow({ mail, shore, calm, onOpen }: { mail: InkMail; shore: Shore; calm: boolean; onOpen: () => void }) {
  const { me, partner } = shore;
  const writer = mail.from === me.id ? me : partner;
  const title = useMemo(() => mail.title ?? snippetOf(mail, shore), [mail, shore]);
  const { paw } = shore.progressOf(mail);
  const pair = swapOf(mail, shore.swaps);
  const folded = pair !== null && !swapDone(pair) && mail.to !== me.id;
  const kept = mail.status === 'gave-up' && !mail.secretOpen;
  return (
    <Card padded="sm" onClick={onOpen} className={cx(kept && 'sq-wavy')}>
      <span className={cx('flex items-center gap-3', kept && 'pb-2')}>
        <Avatar member={writer} size={40} decorative />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg leading-6 font-bold text-ink wrap-anywhere">{title}</span>
          <span className="nums flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
            <span>{formatDate(mail.finishedAt ?? mail.sentAt)}</span><span aria-hidden="true">·</span><span>{SEAL_NAME[mail.pub.seal]}</span>
            <Badge tone={mail.status === 'solved' ? 'good' : undefined}>{folded ? t('developed') : resultShort(mail, calm && !pair)}</Badge>
          </span>
        </span>
        {paw && <span className="text-2xl" role="img" aria-label={t('pawFrom', { p: mail.to === me.id ? me.name : partner?.name ?? '' })}>{paw.e}</span>}
      </span>
    </Card>
  );
}

const snippetOf = (mail: InkMail, shore: Shore): string => {
  const text = shore.textOf(mail);
  return text === null ? t('noteFrom', { p: (mail.from === shore.me.id ? shore.me.name : shore.partner?.name) ?? '…' }) : snippet(text);
};

export function Shelf({ shore }: { shore: Shore }) {
  const nav = useNav();
  const [calm] = useCalmMode();
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(PAGE);
  const done = useMemo(() => shore.all.filter((m) => isFinished(m) && isKnownPub(m.pub)).sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0)), [shore.all]);
  const mine = useMemo(() => done.filter((m) => filter === 'all' || (filter === 'me') === (m.to === shore.me.id)), [done, filter, shore.me.id]);
  const months = useMemo(() => {
    const groups: { name: string; notes: InkMail[] }[] = [];
    for (const m of mine.slice(0, limit)) {
      const name = month.format(m.finishedAt ?? m.sentAt);
      if (groups.at(-1)?.name !== name) groups.push({ name, notes: [] });
      groups.at(-1)!.notes.push(m);
    }
    return groups;
  }, [mine, limit]);

  const end = useRef<HTMLDivElement>(null);
  const hasMore = mine.length > limit;
  useEffect(() => {
    if (!hasMore || !end.current) return;
    const watch = new IntersectionObserver((seen) => {
      if (seen.some((s) => s.isIntersecting)) setLimit((n) => n + PAGE);
    }, { rootMargin: '400px' });
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [hasMore, limit]);

  if (shore.loading) return <Screen title={t('shelf')}><Skeleton lines={6} /></Screen>;
  if (done.length === 0) {
    return (
      <Screen title={t('shelf')}>
        <EmptyState icon="🗄️" title={t('shelfEmpty')} action={<Button onClick={() => nav.go('/write')}>{t('write')}</Button>} />
      </Screen>
    );
  }
  return (
    <Screen title={t('shelf')}>
      <ChipGroup
        label={t('shelf')} hideLabel value={filter} onChange={(f) => { setFilter(f as Filter); setLimit(PAGE); }}
        options={[{ value: 'all', label: t('all') }, { value: 'me', label: t('forMe') }, { value: 'mine', label: t('fromMe') }]}
      />
      {months.length === 0 && <p className="py-8 text-center text-ink-2">{t('shelfNone')}</p>}
      {months.map(({ name, notes }) => (
        <Section key={name} title={name}>
          <div className="flex flex-col gap-2">{notes.map((m) => <ShelfRow key={m.id} mail={m} shore={shore} calm={calm} onOpen={() => nav.go(`/note/${m.id}`)} />)}</div>
        </Section>
      ))}
      <div ref={end} aria-hidden="true" />
    </Screen>
  );
}
