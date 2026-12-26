// Past rings, newest first, and the rings you made for each other.
import { useEffect, useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { useCollection } from '@/core/sdk';
import { Button, Card, EmptyState, ListRow, PartnerGate, Screen, TabPanel, Tabs } from '@/core/ui';
import { MailList, useBothPlayedTally, usePuzzleMail, useRaftDay } from '@/kits/word-duo-kit';
import type { PuzzleMail } from '@/kits/word-duo-kit';
import { DAILY_COLL, DAYS_COLL, MODULE, dailyKey } from '../config';
import { copy } from '../data/copy';
import { rankName } from '../data/ranks';
import { MiniRing } from '../components/AnemoneRing';
import { PlumbMark } from '../components/Sheets';
import { shortDate } from '../components/parts';
import { localIds } from '../hooks/local';
import { useFirstDay } from '../hooks/useFirstDay';
import { useGiftCounts } from '../hooks/useGiftCounts';
import { usePeople } from '../hooks/usePeople';
import { FLAG } from '../logic/day';
import { addDays, dayNumber, isDayKey } from '../logic/ring';
import type { DayDoc, DayFinal, DayKey, GiftPub, GiftSecret, RingPayload } from '../types';

const PAGE = 30;

export function Archive() {
  const nav = useNav();
  const tab = nav.query.get('tab') === 'gifts' ? 'gifts' : 'days';
  return (
    <Screen
      title={copy.archiveTitle}
      headerExtra={
        <Tabs
          label={copy.archiveTitle} fit idPrefix="wan-archive" value={tab}
          tabs={[{ value: 'days', label: copy.days }, { value: 'gifts', label: copy.madeForUs }]}
          onChange={(v) => nav.go(v === 'gifts' ? '/archive?tab=gifts' : '/archive', { replace: true })}
        />
      }
    >
      <TabPanel idPrefix="wan-archive" value={tab}>{tab === 'days' ? <Days /> : <Gifts />}</TabPanel>
    </Screen>
  );
}

function Days() {
  const nav = useNav();
  const { first } = useFirstDay();
  const people = usePeople();
  const { dayKey: today } = useRaftDay();
  const { docs: dayDocs } = useCollection<DayDoc>(DAYS_COLL);
  const { docs: rings } = useCollection<{ payload?: RingPayload }>(DAILY_COLL);
  const [pages, setPages] = useState(1);
  const [practising, setPractising] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    let alive = true;
    void localIds('replay').then((ids) => alive && setPractising(new Set(ids)));
    return () => {
      alive = false;
    };
  }, []);
  const days = useMemo(() => new Map(dayDocs.filter((d) => isDayKey(d.id) && d.data?.final).map((d) => [d.id, d.data])), [dayDocs]);
  const letters = useMemo(() => new Map(rings.map((d) => [d.id, d.data?.payload?.letters])), [rings]);
  const total = Math.max(0, dayNumber(today) - dayNumber(first));
  const list = Array.from({ length: Math.min(total, pages * PAGE) }, (_, i) => addDays(today, -1 - i));
  if (total === 0) return <EmptyState icon="🐚" title={copy.firstDay} action={<Button onClick={() => nav.go('/')}>{copy.todaysRing}</Button>} />;
  return (
    <div className="flex flex-col gap-4">
      <Tallies finals={[...days].map(([id, d]) => [id, d.final])} people={people} />
      <Card padded={false}>
        {list.map((d) => {
          const day = days.get(d);
          const ring = day?.letters ?? letters.get(dailyKey(d));
          return (
            <ListRow
              key={d}
              leading={<MiniRing letters={ring ?? ''} size={46} crown={day?.final.rank === 7} className={day ? undefined : 'opacity-45'} />}
              title={shortDate(d)}
              subtitle={
                <>
                  {day ? (
                    <span className="flex flex-wrap items-center gap-x-1.5">
                      <span className="font-bold text-ink">{rankName(day.final.rank)}</span>
                      <span>{copy.scoreOf(day.final.score, day.max)}</span>
                      <span>· {day.final.members.map((m, i) => `${people.nameOf(m)} ${day.final.counts[i]}`).join(' · ')}</span>
                      {day.final.soundings && <><PlumbMark size={14} /><span className="sr-only">{copy.withSoundings}</span></>}
                    </span>
                  ) : <span className="text-ink-3">{copy.untouched}</span>}
                  {practising.has(d) && <span className="flex items-center gap-1.5 text-ink-2"><i className="wan-dot" aria-hidden="true" />{copy.practice}</span>}
                </>
              }
              clamp={false}
              onClick={() => nav.go(`/day/${d}`)}
            />
          );
        })}
      </Card>
      {list.length < total && <Button variant="secondary" block onClick={() => setPages((p) => p + 1)}>{copy.earlier}</Button>}
    </div>
  );
}

/** Numbers that only ever grow. */
function Tallies({ finals, people }: { finals: [DayKey, DayFinal][]; people: ReturnType<typeof usePeople> }) {
  const tally = useBothPlayedTally(MODULE);
  if (finals.length === 0) return null;
  const totals = new Map<string, number>();
  let kings = 0;
  let blooms = 0;
  let best: [DayKey, DayFinal] = finals[0];
  let highest = 1;
  for (const [id, f] of finals) {
    if (f.rank === 7) kings++;
    highest = Math.max(highest, f.rank);
    blooms += f.words.filter(([, , flags]) => flags & FLAG.bloom).length;
    f.members.forEach((m, i) => totals.set(m, (totals.get(m) ?? 0) + f.counts[i]));
    if (f.words.length > best[1].words.length) best = [id, f];
  }
  const facts: [number, string][] = [[tally.days, copy.bothPlayed], [kings, copy.kingTides], [blooms, copy.bloomsFound]];
  return (
    <Card>
      <dl className="grid grid-cols-3 gap-2 text-center">
        {facts.map(([n, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm leading-tight text-ink-2">{label}</dt>
            <dd className="font-display text-2xl text-ink tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-ink-2">
        {copy.totals([...totals].map(([m, n]) => `${people.nameOf(m)} ${n}`).join(' · '))} {copy.highest(rankName(highest))} {copy.bestDay(best[1].words.length, shortDate(best[0]))}
      </p>
    </Card>
  );
}

function Gifts() {
  const nav = useNav();
  const mail = usePuzzleMail<GiftPub, GiftSecret>(MODULE);
  const counts = useGiftCounts([...mail.inbox, ...mail.sent]);
  // The kit's list has one label per kind; every ring here is a ring, so the label says how far it has got instead.
  const labelled = (items: readonly PuzzleMail<GiftPub>[]): PuzzleMail<GiftPub>[] =>
    items.map((m) => ({ ...m, kind: counts.get(m.id) ? copy.mailWords(counts.get(m.id) ?? 0) : '' }));
  return (
    <PartnerGate>
      {(partner) => {
        const open = (id: string): void => nav.go(`/ring/${id}`);
        const make = <Button block onClick={() => nav.go('/make')}>{copy.makeTitle}</Button>;
        if (mail.inbox.length + mail.sent.length === 0) return <EmptyState icon="🌱" title={copy.noGifts(partner.name)} action={make} />;
        return (
          <div className="flex flex-col gap-5">
            {mail.inbox.length > 0 && (
              <section><h2 className="mb-2 font-display text-xl text-ink">{copy.received}</h2><MailList items={labelled(mail.inbox)} kindLabel={(label) => label} perspective="inbox" onOpen={open} empty={null} /></section>
            )}
            {mail.sent.length > 0 && (
              <section><h2 className="mb-2 font-display text-xl text-ink">{copy.sent}</h2><MailList items={labelled(mail.sent)} kindLabel={(label) => label} perspective="sent" onOpen={open} empty={null} /></section>
            )}
            {make}
          </div>
        );
      }}
    </PartnerGate>
  );
}
