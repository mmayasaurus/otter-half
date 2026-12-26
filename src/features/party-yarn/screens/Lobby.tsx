// What is ready for me, then the shelf (spec 3.1).
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { ChevronDown, CircleHelp, HeartHandshake, Library, Plus } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now, useMe, usePartner } from '@/core/sdk';
import { day } from '@/core/services';
import { Badge, Button, Card, EmptyState, ListRow, Menu, PartnerGate, Screen, Section, Sheet, Skeleton, formatDate } from '@/core/ui';
import { ComfortPanel, DeckCompleteCeremony, PackShelf, useCustomCards, useDeck } from '@/kits/party-deck-kit';
import { barnacle } from '@/kits/party-play-kit';
import { HostLine, KeepsakeTile, PartnerOtter, WaitingPanel } from '@/kits/party-stage-kit';
import { VIS_LABEL, plural } from '../components/Bits';
import { LoosePages } from '../components/LoosePages';
import { RopeLoop } from '../components/Rope';
import { DAY_MS, DECK, MAX_ACTIVE, TITLE } from '../config';
import { HOW_IT_WORKS } from '../content/lines';
import { useBooks, useMetas } from '../data';
import { openerDeck } from '../deck';
import { useWho } from '../hooks/people';
import { useAway, writingNow } from '../hooks/useAway';
import { useShelf } from '../hooks/useShelf';
import { useYarnFlow } from '../hooks/useYarnFlow';
import { shelfTotals } from '../logic/book';
import { bucketOf, isBecalmed, lastAtOf, phaseOf, toldAtOf } from '../logic/flow';
import type { Bucket, View } from '../logic/flow';
import { clip } from '../logic/text';
import type { BookPage, Yarn } from '../logic/types';
import { isMyTurn, useKitChores, useYarns } from '../store';

interface Told { bucket: Bucket; view: View; solo: boolean; pages: BookPage[] }
type Report = (id: string, told: Told | null) => void;

/** A told yarn's place depends on its title session, which takes a hook per yarn. */
function ToldProbe({ yarn, report }: { yarn: Yarn; report: Report }) {
  const me = useMe();
  const flow = useYarnFlow(yarn, false, false);
  const bucket = flow.titles.ready
    ? bucketOf({ yarn, meta: flow.meta, hasBook: flow.book !== undefined, myTurn: false, lineSent: false, title: flow.titles.info, bind: flow.bind, me: me.id }, now()) : null;
  const { view, pages } = flow;
  const solo = flow.bind !== null;
  useLayoutEffect(() => report(yarn.id, { bucket, view, solo, pages }), [report, yarn.id, bucket, view, solo, pages]);
  useLayoutEffect(() => () => report(yarn.id, null), [report, yarn.id]);
  return null;
}

type Panel = 'shelves' | 'comfort' | 'how' | null;

export function Lobby() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { yarns, loading } = useYarns();
  const metas = useMetas();
  const { books, loading: booksLoading } = useBooks();
  const [told, setTold] = useState<ReadonlyMap<string, Told>>(new Map());
  const [panel, setPanel] = useState<Panel>(null);
  const [calm, setCalm] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  useKitChores();

  const report = useCallback<Report>((id, value) => setTold((old) => {
    const next = new Map(old);
    if (value) next.set(id, value); else next.delete(id);
    return next;
  }), []);

  const at = now();
  const bound = useMemo(() => new Set(books.map((b) => b.id)), [books]);
  const live = yarns.map((yarn) => ({ yarn, phase: phaseOf({ yarn, meta: metas.get(yarn.id), hasBook: bound.has(yarn.id) }) }));
  const writing = live.filter((x) => x.phase === 'writing').map((x) => x.yarn).sort((a, b) => lastAtOf(a) - lastAtOf(b));
  const toldYarns = live.filter((x) => x.phase === 'told').map((x) => x.yarn).sort((a, b) => toldAtOf(a) - toldAtOf(b));
  const becalmed = writing.filter((y) => isBecalmed(y, at));
  const fresh = writing.filter((y) => !isBecalmed(y, at));
  const mine = fresh.filter((y) => isMyTurn(y, me.id));
  const folded = fresh.filter((y) => !isMyTurn(y, me.id));
  const inBucket = (b: Bucket): Yarn[] => toldYarns.filter((y) => told.get(y.id)?.bucket === b);
  const toName = inBucket('title-me');
  const floating = inBucket('title-floating');
  const full = writingNow(yarns, metas, at).length >= MAX_ACTIVE;
  const empty = !loading && !booksLoading && live.every((x) => x.phase === 'drifted') && books.length === 0;
  const open = (y: Yarn): void => nav.go(`/m/${y.id}`);
  const first = mine[0];
  const read = reading ? toldYarns.find((y) => y.id === reading) : undefined;

  const start = <Button block={!first} size={first ? 'md' : 'lg'} variant={first ? 'secondary' : 'primary'} icon={Plus} onClick={() => nav.go('/new')}>Start a yarn</Button>;
  return (
    <Screen title={TITLE} subtitle="A story, one line each."
      actions={<Menu label="Sea Yarn options" items={[
        { label: 'Opener shelves', icon: Library, onSelect: () => setPanel('shelves') },
        { label: 'Comfort', icon: HeartHandshake, onSelect: () => setPanel('comfort') },
        { label: 'How it works', icon: CircleHelp, onSelect: () => setPanel('how') },
      ]} />}
      footer={first ? <Button block size="lg" onClick={() => open(first)}>Add your line</Button> : partner && !empty && !full ? start : undefined}>
      {toldYarns.map((y) => <ToldProbe key={y.id} yarn={y} report={report} />)}

      {empty ? (
        <div className="flex flex-col gap-4">
          <EmptyState icon="🧶" title="Nothing on the line yet" body="Start a story. Your partner finishes the sentence you didn't know you started."
            action={partner ? <Button size="lg" icon={Plus} onClick={() => nav.go('/new')}>Start a yarn</Button> : undefined} />
          {partner ? null : <PartnerGate title="A yarn takes two" body="Ask your partner aboard and the first line is yours. Until then, you can cork a few openers." />}
          <HostLine text={barnacle.line('welcome', day.today())} />
        </div>
      ) : null}

      {mine.length > 0 ? <Section title="Your line"><Card padded={false}>{mine.map((y) => <WritingRow key={y.id} yarn={y} mine onOpen={() => open(y)} />)}</Card></Section> : null}

      {toName.length > 0 ? (
        <Section title="Needs a title">
          <Card padded={false}>
            {toName.map((y) => {
              const t = told.get(y.id)!;
              return <ListRow key={y.id} leading={<RopeLoop written={y.state.n} length={y.state.length} />} title={t.view === 'title' ? "It's told. Name it." : t.solo ? 'Ready to bind.' : 'Two titles popped. Pick one.'}
                subtitle={hint(y)} clamp={false} onClick={() => open(y)} />;
            })}
          </Card>
        </Section>
      ) : null}

      {folded.length + floating.length > 0 ? (
        <Section title="Folded over">
          <Card padded={false}>
            {folded.map((y) => <WritingRow key={y.id} yarn={y} mine={false} onOpen={() => open(y)} />)}
            {floating.map((y) => (
              <div key={y.id}>
                <ListRow leading={<RopeLoop written={y.state.n} length={y.state.length} />} title={told.get(y.id)?.view === 'vote' ? 'Your pick is in.' : 'Your title is sealed and floating.'} subtitle={hint(y)} clamp={false} onClick={() => open(y)} />
                <div className="px-4 pb-3"><Button size="sm" variant="secondary" onClick={() => setReading(y.id)}>Read the pages</Button></div>
              </div>
            ))}
          </Card>
        </Section>
      ) : null}

      {full ? <Cap /> : first && partner ? <div className="mt-4 flex justify-center">{start}</div> : null}
      {!empty && !partner ? <div className="mt-4"><PartnerGate title="A yarn takes two" compact /></div> : null}

      {becalmed.length > 0 ? (
        <Section>
          <Card padded={false}>
            <ListRow title="Becalmed" subtitle={`${plural(becalmed.length, 'yarn')} waiting for a breeze`} leading="⛵" chevron={false} onClick={() => setCalm((v) => !v)}
              trailing={<ChevronDown aria-hidden="true" className={calm ? 'size-5 rotate-180 text-ink-3' : 'size-5 text-ink-3'} />} />
            {calm ? becalmed.map((y) => <WritingRow key={y.id} yarn={y} mine={isMyTurn(y, me.id)} onOpen={() => open(y)} />) : null}
          </Card>
        </Section>
      ) : null}

      <Shelf />
      <BottlesRow />
      <Ceremony />

      <Sheet open={panel === 'shelves'} onClose={() => setPanel(null)} title="Opener shelves" description="Which stories may begin here."><PackShelf deck={openerDeck} /></Sheet>
      <Sheet open={panel === 'comfort'} onClose={() => setPanel(null)} title="Comfort"><ComfortPanel /></Sheet>
      <Sheet open={panel === 'how'} onClose={() => setPanel(null)} title="How it works">
        <ol className="flex flex-col gap-4 pb-2">
          {HOW_IT_WORKS.map((line, i) => (
            <li key={line} className="flex items-start gap-3"><span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-pill bg-tone-soft font-display font-semibold text-tone">{i + 1}</span><span className="pt-1">{line}</span></li>
          ))}
        </ol>
      </Sheet>
      {read ? <LoosePages yarn={read} pages={told.get(read.id)?.pages ?? []} onClose={() => setReading(null)} /> : null}
    </Screen>
  );
}

const hint = (y: Yarn): string => `${plural(y.state.length, 'line')} · ${VIS_LABEL[y.config.vis]}`;

function WritingRow({ yarn, mine, onOpen }: { yarn: Yarn; mine: boolean; onOpen: () => void }) {
  const { n, length } = yarn.state;
  const t = n + 1;
  const tag = !mine ? null : t === yarn.config.twist.turn ? 'Twist' : t === length ? 'Last line' : null;
  return (
    <ListRow leading={<RopeLoop written={n} length={length} />} clamp={false} title={mine ? `Turn ${t} of ${length}` : 'Folded over. It comes back with the tide.'}
      subtitle={mine ? VIS_LABEL[yarn.config.vis] : `${n} of ${length} knots`} trailing={tag ? <Badge tone="accent">{tag}</Badge> : undefined} onClick={onOpen} />
  );
}

function Cap() {
  const away = useAway();
  return (
    <div className="mt-5 flex flex-col gap-3">
      <HostLine text="Three yarns on the line. Plenty to knot." />
      <WaitingPanel headline="Meanwhile" actions={away} />
    </div>
  );
}

function Shelf() {
  const nav = useNav();
  const who = useWho();
  const { books, loading } = useBooks();
  const { isNew } = useShelf(books);
  if (!loading && books.length === 0) return null;
  const totals = shelfTotals(books.map((b) => b.book));
  return (
    <Section title="Bookshelf">
      {loading ? (
        <div role="status" aria-label="Dusting the shelf" className="grid grid-cols-2 gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} variant="card" height={150} />)}</div>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3">
            {books.map(({ id, book }, i) => (
              <li key={id} className="relative flex flex-col">
                {i === 0 && now() - book.boundAt < DAY_MS ? (
                  <span className="pointer-events-none absolute -top-5 right-3 z-10 flex" aria-hidden="true">
                    {book.seats.map((s, k) => { const w = who(s); return w ? <span key={s} className={k ? '-ml-1 rotate-6' : '-rotate-6'}><PartnerOtter who={w} size={28} silent /></span> : null; })}
                  </span>
                ) : null}
                <KeepsakeTile kind="book" title={book.title} subtitle={`${plural(book.pages.filter((p) => p.turn > 0).length, 'line')} · ${formatDate(book.boundAt)}`} isNew={isNew({ id, book, confirmed: true })}
                  preview={book.quiet ? <span className="text-3xl" aria-hidden="true">🧶</span> : <span className="line-clamp-4 px-3 text-left font-display text-sm leading-snug text-ink-2 [overflow-wrap:anywhere]">{clip(book.pages[0]?.text ?? '', 60)}</span>}
                  onOpen={() => nav.go(`/b/${id}`)} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-center text-sm font-semibold text-ink-2">{plural(totals.books, 'book')} · {plural(totals.lines, 'line')} between you.</p>
        </>
      )}
    </Section>
  );
}

function BottlesRow() {
  const nav = useNav();
  const { mine, partnerWaiting } = useCustomCards(DECK.openers);
  return (
    <Section>
      <Card padded={false}>
        <ListRow leading="🍾" title="Cork an opener" clamp={false} subtitle={partnerWaiting > 0 ? 'Some are bobbing about for you.' : mine.length > 0 ? `${plural(mine.length, 'bottle')} of yours` : 'A first line for a later story.'} onClick={() => nav.go('/bottles')} />
      </Card>
    </Section>
  );
}

function Ceremony() {
  const deck = useDeck(openerDeck);
  const [over, setOver] = useState(false);
  return deck.justCompletedCycle && !over ? <DeckCompleteCeremony deck={openerDeck} onClose={() => setOver(true)} /> : null;
}
