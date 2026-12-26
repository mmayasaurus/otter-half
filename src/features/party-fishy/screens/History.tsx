// What the two of you have hauled in: rounds, tales and the fakes that got bitten (spec 3.11, 7.4).
import { useMemo, useState } from 'react';
import type { JSX } from 'react';
import { ChevronDown } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useCollection } from '@/core/sdk';
import { Card, EmptyState, Screen, Section, Skeleton, Stack, Tabs, cx, formatDay } from '@/core/ui';
import { ROUNDS, TALES } from '../config';
import { useTotals } from '../hooks/useFactsFinish';
import { usePair } from '../hooks/usePair';
import { totalLines } from '../logic/tallies';
import type { RoundRecord, TaleBook } from '../logic/types';
import { FactList, shown } from '../parts/FactList';
import { BLANK } from '../parts/StemCard';
import { Timeline } from '../parts/tales';

type Tab = 'rounds' | 'tales' | 'bluffs';

const NOTHING = <EmptyState icon="🎣" title="Nothing in the net yet." body="Finish something together and it washes up here." />;

/** The totals as a card; null while there is nothing to show. */
export function useTotalsStrip(): JSX.Element | null {
  const { me, partner, other } = usePair();
  const totals = useTotals();
  const lines = totalLines(totals.raft, totals.of(me.id), totals.of(partner?.id), { me: me.name, partner: other.name });
  if (lines.length === 0) return null;
  return <Card><Stack gap={2}>{lines.map((t) => <p key={t} className="nums text-[0.9375rem] leading-snug [overflow-wrap:anywhere]">{t}</p>)}</Stack></Card>;
}

export function History(): JSX.Element {
  const nav = useNav();
  const { me, partner, other } = usePair();
  const totals = useTotalsStrip();
  const [tab, setTab] = useState<Tab>('rounds');
  const [open, setOpen] = useState<string | null>(null);
  const rounds = useCollection<RoundRecord>(ROUNDS);
  const tales = useCollection<TaleBook>(TALES);
  const past = useMemo(() => rounds.docs.filter((d) => d.data).sort((a, b) => b.data.at - a.data.at), [rounds.docs]);
  const books = useMemo(() => tales.docs.filter((d) => d.data).sort((a, b) => b.data.at - a.data.at), [tales.docs]);
  const nameOf = (id: string): string => (id === me.id ? me.name : id === partner?.id ? partner.name : other.name);
  const bluffs = useMemo(() => past.flatMap(({ id, data }) => data.summary.rows.filter((r) => r.counted).flatMap((r) => {
    const fact = data.facts[r.f];
    if (!fact) return [];
    const one = (seat: 0 | 1, fake: string | null, pickedByOther: boolean) => (pickedByOther && fake !== null
      ? [{ key: `${id}:${r.f}:${seat}`, text: shown(fake, fact), by: data.seats[seat], fooled: data.seats[seat === 0 ? 1 : 0], stem: fact.text, at: data.at }] : []);
    return [...one(0, r.xFake, r.yPick === 'P'), ...one(1, r.yFake, r.xPick === 'P')];
  })), [past]);
  const loading = (tab === 'tales' ? tales : rounds).loading;

  return (
    <Screen title="Look back" back={() => nav.back()}>
      <Stack gap={4}>
        {totals}
        <Tabs<Tab> label="What came up" value={tab} onChange={setTab} fit tabs={[{ value: 'rounds', label: 'Rounds' }, { value: 'tales', label: 'Tale book' }, { value: 'bluffs', label: 'Best bluffs' }]} />
        {loading && (tab === 'tales' ? books : past).length === 0 ? <Skeleton variant="card" height="8rem" /> : null}
        {tab === 'rounds' ? (past.length === 0 ? (loading ? null : NOTHING) : past.map(({ id, data }) => {
          const seat = data.seats[1] === me.id ? 1 : 0;
          const { pts, together, played } = data.summary;
          return (
            <div key={id}>
              <Card padded={false}>
                <button type="button" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold leading-snug">{together} of {played} truths together</span>
                    <span className="nums block text-[0.875rem] text-ink-2">{formatDay(data.at)}. {me.name} {pts[seat]} · {other.name} {pts[seat === 0 ? 1 : 0]}</span>
                  </span>
                  <ChevronDown size={18} aria-hidden="true" className={cx('flex-none text-ink-3 transition-transform', open === id && 'rotate-180')} />
                </button>
              </Card>
              {open === id ? <div className="mt-3"><FactList rows={data.summary.rows} facts={data.facts} seat={seat} names={{ me: me.name, other: other.name }} /></div> : null}
            </div>
          );
        })) : null}
        {tab === 'tales' ? (books.length === 0 ? (loading ? null : NOTHING) : books.map(({ id, data }) => (
          <Section key={id} title={formatDay(data.at)} description={`Fins: ${nameOf(data.players[0])} ${data.fins[0]} · ${nameOf(data.players[1])} ${data.fins[1]}`}>
            <TaleRows book={data} names={[nameOf(data.players[0]), nameOf(data.players[1])]} />
          </Section>
        ))) : null}
        {tab === 'bluffs' ? (bluffs.length === 0 ? (loading ? null : NOTHING) : (
          <ul className="flex flex-col gap-3">
            {bluffs.map((b) => (
              <li key={b.key}>
                <Card>
                  <p className="font-display text-xl font-semibold leading-snug [overflow-wrap:anywhere]">“{b.text}”</p>
                  <p className="mt-1 text-[0.9375rem] leading-snug text-ink-2">{b.stem.split(BLANK)[0]}<span className="font-bold text-ink">{b.text}</span>{b.stem.split(BLANK)[1]}</p>
                  <p className="mt-2 text-sm font-bold">By {nameOf(b.by)}. {nameOf(b.fooled)} took the bait, {formatDay(b.at)}.</p>
                </Card>
              </li>
            ))}
          </ul>
        )) : null}
      </Stack>
    </Screen>
  );
}
function TaleRows({ book, names }: { book: TaleBook; names: [string, string] }): JSX.Element | null {
  return <Timeline tales={book.tales} names={names} by={book.by} title="Tales" />;
}
