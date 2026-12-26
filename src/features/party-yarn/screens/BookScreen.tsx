// A bound book (spec 3.7): the manuscript with its margins, and the same pages for reading aloud.
import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Feather, Trash2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useMe, useMembers, usePartner } from '@/core/sdk';
import { Button, Menu, Screen, Sheet, confirmDialog, cx, formatDate, toast } from '@/core/ui';
import { hash32 } from '@/kits/party-deck-kit';
import { STAMP_LABELS } from '@/kits/party-play-kit';
import { HostLine, PartnerOtter, ReadAloudBook, StampTray } from '@/kits/party-stage-kit';
import { Gone, Unrolling } from '../components/Bits';
import { DieFace } from '../components/DieFace';
import { Signed } from '../components/Sliver';
import { COLL } from '../config';
import { READ_ALOUD_LINES } from '../content/lines';
import { removeBook, stampLine, takeStampBack, useBook, useBooks } from '../data';
import { useWho } from '../hooks/people';
import { useDice } from '../hooks/useDice';
import { useLoaded } from '../hooks/useLoaded';
import { useShelf } from '../hooks/useShelf';
import { toBookPages } from '../logic/book';
import { claims } from '../logic/dice';
import { areTwins } from '../logic/title';
import type { BookDoc, BookPage, StampKind } from '../logic/types';
import { useYarn } from '../store';

/** Books whose reading prompt was shown since the app was opened. */
const prompted = new Set<string>();

export function BookScreen({ id, reading }: { id: string; reading: boolean }) {
  const { book } = useBook(id);
  const booksHere = useLoaded(COLL.books);
  if (book) return <Manuscript id={id} book={book} reading={reading} />;
  return booksHere ? <NoBook id={id} /> : <Unrolling label="Fetching the book" />;
}

function NoBook({ id }: { id: string }) {
  const nav = useNav();
  const { loading, yarn } = useYarn(id);
  const loose = yarn !== null && !yarn.state.drifted;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (loose) nav.go(`/m/${id}`, { replace: true }); }, [loose, id]);
  return loading || loose ? <Unrolling label="Fetching the book" /> : <Gone title="That book isn't on the shelf." />;
}

function Manuscript({ id, book, reading }: { id: string; book: BookDoc; reading: boolean }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const members = useMembers();
  const who = useWho();
  const { books } = useBooks();
  const shelf = useShelf(books);
  const ids = useMemo(() => book.pages.flatMap((p) => p.dice ?? []), [book.pages]);
  const dice = useDice(ids);
  const pages = useMemo(() => toBookPages(book.pages, members, dice.labelOf), [book.pages, members, dice.labelOf]);
  const [stamping, setStamping] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);

  const { opened } = shelf;
  // After a moment, so that what I had already seen is known by then, also when this is the first page of the visit.
  useEffect(() => {
    const timer = setTimeout(() => opened(id), 1_000);
    return () => clearTimeout(timer);
  }, [opened, id]);

  const names = Object.values(book.proposals).filter((t): t is string => t !== null);
  const called = names.length === 2 && !areTwins(names[0]!, names[1]!) ? names : null;
  const mine = book.stamps?.[me.id] ?? null;
  const given = stamping !== null && mine?.turn === stamping ? mine.kind : undefined;
  const trouble = (err: unknown): void => { console.warn('[party-yarn] the stamp did not stick', err); toast("That didn't go through. Try again.", { tone: 'warn' }); };
  const stamp = (kind: StampKind): void => {
    if (stamping === null || !partner) return;
    stampLine(id, book, me.id, partner.id, stamping, kind).catch(trouble);
    setStamping(null);
  };
  const takeBack = (): void => { takeStampBack(id, me.id).catch(trouble); setStamping(null); };
  const remove = async (): Promise<void> => {
    if (!await confirmDialog({ title: 'Take this book off the shelf for both of you?', body: "This can't be undone.", confirmLabel: 'Remove the book', danger: true })) return;
    setLeaving(true);
    try {
      await removeBook(id);
      nav.go('/', { replace: true });
    } catch (err) {
      setLeaving(false);
      trouble(err);
    }
  };
  if (leaving) return <Unrolling label="Taking the book off the shelf" />;

  return (
    <Screen title="Bookshelf" actions={<Menu label="Book options" items={[{ label: 'Remove this book', icon: Trash2, danger: true, onSelect: () => void remove() }]} />}
      footer={<Button block size="lg" icon={BookOpen} onClick={() => nav.go(`/b/${id}/read`)}>Read it aloud</Button>}>
      <article className="flex flex-col gap-6">
        <header className="flex flex-col items-center gap-3 text-center">
          <h2 className="text-balance font-display text-[1.875rem] font-semibold leading-tight [overflow-wrap:anywhere]">{book.title}</h2>
          <p className="flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-ink-2">
            <span className="flex">{book.seats.map((s, i) => { const w = who(s); return w ? <span key={s} className={i ? '-ml-1.5' : ''}><PartnerOtter who={w} size={32} silent /></span> : null; })}</span>
            <span>{book.seats.map((s) => who(s)?.name).filter(Boolean).join(' and ')} · {formatDate(book.boundAt)}</span>
          </p>
          {called ? <p className="text-sm text-ink-2 [overflow-wrap:anywhere]">Was called: <em>{called[0]}</em> · <em>{called[1]}</em></p> : null}
        </header>
        <ol className="flex flex-col gap-5" aria-label="The story">
          {book.pages.map((p) => (
            <PageRow key={p.turn} page={p} book={book} dice={dice} author={who(p.by)}
              stamps={Object.entries(book.stamps ?? {}).flatMap(([by, s]) => (s && s.turn === p.turn ? [{ by: who(by)?.name ?? '', kind: s.kind }] : []))}
              onStamp={partner && p.turn > 0 && p.by === partner.id ? () => setStamping(p.turn) : undefined} />
          ))}
        </ol>
        <p aria-hidden="true" className="text-center font-display text-2xl text-ink-3">✶</p>
      </article>
      <Sheet open={stamping !== null} onClose={() => setStamping(null)} title="Stamp this line" description="One stamp for each book.">
        <div className="flex flex-col gap-4 pb-2">
          <p className="font-display text-lg leading-snug [overflow-wrap:anywhere]">{book.pages.find((p) => p.turn === stamping)?.text}</p>
          <StampTray key={stamping} onStamp={stamp} {...(given ? { given } : {})} />
          {given ? <Button block variant="ghost" onClick={takeBack}>Take it back</Button> : null}
        </div>
      </Sheet>
      {reading ? <Reading id={id} title={book.title} pages={pages} onClose={nav.back} /> : null}
    </Screen>
  );
}

function Reading({ id, title, pages, onClose }: { id: string; title: string; pages: ReturnType<typeof toBookPages>; onClose: () => void }) {
  const [ready, setReady] = useState(() => prompted.has(id));
  if (ready) return <ReadAloudBook title={title} pages={pages} startPage={0} onClose={onClose} />;
  const go = (): void => { prompted.add(id); setReady(true); };
  return (
    <Sheet open onClose={onClose} title="Before you begin" footer={<Button block size="lg" onClick={go}>Open the cover</Button>}>
      <div className="py-3"><HostLine text={READ_ALOUD_LINES[hash32(id) % READ_ALOUD_LINES.length]!} /></div>
    </Sheet>
  );
}

function PageRow({ page, book, dice, author, stamps, onStamp }: {
  page: BookPage; book: BookDoc; dice: ReturnType<typeof useDice>; author: ReturnType<ReturnType<typeof useWho>>;
  stamps: { by: string; kind: StampKind }[]; onStamp: (() => void) | undefined;
}) {
  const [twist, setTwist] = useState(false);
  const pair = page.dice ?? [];
  const said = pair.map((d, i) => { const l = dice.find(d)?.label ?? ''; return claims(page.claim, i as 0 | 1) ? `${l}, worked in` : l; }).filter(Boolean).join('; ');
  const words = <span className="whitespace-pre-wrap">{page.text}</span>;
  return (
    <li className="flex gap-2">
      <div className="flex w-14 shrink-0 flex-wrap content-start items-start gap-1 pt-0.5">
        {page.turn === 0 ? <Feather className="ml-4 mt-1 size-5 text-ink-3" role="img" aria-label="The opener" /> : (
          <span role="img" aria-label={`Dice: ${said}`} className="flex gap-1">{pair.map((d, i) => <DieFace key={d + i} die={dice.find(d)} on={claims(page.claim, i as 0 | 1)} />)}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <Signed who={author}>
          {onStamp ? <button type="button" onClick={onStamp} aria-label={`Stamp this line: ${page.text}`} className="-my-1 min-h-11 w-full rounded-control py-1 text-left active:bg-surface-2">{words}</button> : <p>{words}</p>}
          {page.turn === book.twist.turn ? (
            <div className="mt-1.5">
              <button type="button" aria-expanded={twist} onClick={() => setTwist((v) => !v)} className={cx('min-h-9 rounded-pill bg-accent-soft px-3 text-sm font-bold text-accent')}>Twist</button>
              {twist ? <p className="mt-1.5 text-sm italic text-ink-2">{book.twist.text}</p> : null}
            </div>
          ) : null}
          {stamps.map((s) => <p key={s.by} className="mt-1.5 w-fit -rotate-2 rounded-control border-2 border-accent px-2 py-0.5 text-sm font-bold text-accent">{STAMP_LABELS[s.kind]}<span className="sr-only"> from {s.by}</span></p>)}
        </Signed>
      </div>
    </li>
  );
}
