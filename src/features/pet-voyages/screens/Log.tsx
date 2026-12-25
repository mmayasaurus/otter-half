// Every trip the Raft has taken, newest first, a month at a time.
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useSpace } from '@/core/sdk';
import { useStats } from '@/core/services';
import { Button, Card, Countdown, EmptyState, ListRow, Screen, Section, Skeleton, formatDate } from '@/core/ui';
import { ItemArt } from '@/kits/pet-goods-kit';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { loadWorldPack, useWorldPack } from '@/kits/pet-world-kit';
import { COPY, fill } from '../content/copy';
import { quietly } from '../data/actions';
import { discoveryOf, itemOf, placeOf } from '../data/places';
import { useMonths, useNow } from '../data/store';
import { monthsLeft, prevMonth, utcMonth } from '../logic/boarding';
import { FEATURE, LENGTHS } from '../logic/config';
import { crewIds } from '../logic/phase';
import type { Voyage } from '../types';

export function Log(): ReactNode {
  const nav = useNav();
  const at = useNow(30_000);
  const month = utcMonth(at);
  const [back, setBack] = useState(2);
  const months = useMemo(() => Array.from({ length: back }, (_, i) => prevMonth(month, i)), [month, back]);
  const { voyages, countOf, loading } = useMonths(months);
  const pack = useWorldPack();
  const { me, partner } = useStats(FEATURE);
  const created = useSpace()?.createdAt;
  useEffect(() => { quietly(loadWorldPack()); }, []);

  const away = voyages.filter((v) => at < v.data.returnsAt);
  const home = voyages.filter((v) => at >= v.data.returnsAt);
  const total = me.plays + (partner?.plays ?? 0);
  const more = monthsLeft(months, countOf, created);

  const row = (v: Voyage): ReactNode => {
    const place = placeOf(v.data.destinationId);
    const out = at < v.data.returnsAt;
    const title = discoveryOf(v.data.story?.discoveryId, pack)?.title;
    const keepsake = itemOf(v.data.loot?.keepsakeItemId);
    return (
      <ListRow key={v.id} onClick={() => nav.go(`/v/${v.id}`)} chevron data-testid="log-row" title={place.name}
        subtitle={<>{out ? <><Countdown to={v.data.returnsAt} format="short" /> to go</> : formatDate(v.data.returnsAt)} · {LENGTHS[v.data.length].name}{title && <><br />{title}</>}</>}
        leading={<span className="block h-11 w-3 rounded-full" style={{ background: place.accent }} aria-hidden="true" />}
        trailing={
          <span className="flex items-center gap-1.5">
            {v.data.loot?.joint && <span role="img" aria-label="Two paddles" className="size-3 rounded-full bg-pearl" />}
            {keepsake && <ItemArt itemId={keepsake.id} size={24} />}
            <span className="flex -space-x-1.5">{crewIds(v.data).map((m) => <OtterAvatar key={m} memberId={m} size={24} />)}</span>
          </span>
        } />
    );
  };

  return (
    <Screen tone="cove" title={COPY.log} subtitle={total > 0 ? (total === 1 ? COPY.oneVoyage : fill(COPY.voyages, undefined, { n: total })) : undefined}>
      <div className="flex flex-col gap-5 pb-6">
        {voyages.length === 0 && (loading
          ? <Skeleton variant="card" height={200} />
          : <EmptyState icon="⛵" title={COPY.logEmptyTitle} body={COPY.logEmptyBody} action={<Button onClick={() => nav.go('/')}>{COPY.pickPlace}</Button>} />)}
        {away.length > 0 && <Section title={COPY.stillOut}><Card className="!p-1">{away.map(row)}</Card></Section>}
        {home.length > 0 && <Card className="!p-1" data-testid="log-home">{home.map(row)}</Card>}
        {more && !loading && (voyages.length > 0 || back > 2 || countOf[months[months.length - 1] ?? ''] !== 0) && (
          <Button variant="ghost" block onClick={() => setBack((n) => n + 1)}>{COPY.earlier}</Button>
        )}
      </div>
    </Screen>
  );
}
