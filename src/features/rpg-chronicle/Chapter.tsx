// One chapter from end to end (spec 3.4): sections by outing, a row for every moment, and a way back to where you were.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type JSX, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useCollection } from '@/core/sdk';
import { Badge, Button, Card, cx, SegmentedControl, Skeleton } from '@/core/ui';
import { FrayMascot, LooseEnd, SnarlCenter } from '@/kits/rpg-art-world';
import { COLLECTIONS, useStations, useYarn } from '@/kits/rpg-save';
import { cleanName, RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { KindGlyph, Margin, upper } from './bits';
import { ENDPAPER } from './content/margins';
import { inWords, outing, say } from './content/strings';
import { facts, type Facts } from './logic/facts';
import { chipsOf } from './logic/picks';
import { scenePath, splicePath } from './logic/resolve';
import { within } from './logic/seen';
import { buildTimeline, findRow, isScene, PAGE_ROWS, type EntryRow, type Filter, type Row, type Section } from './logic/timeline';
import { tell } from './logic/tell';
import { CAMPFIRE, chaptersSoFar, useBook, useDoor, usePages, type Book } from './sources';
import { useCursor } from './useSeen';
import { forgetPlace, justTurned, leavePlace, pageDry, placeIn, useStill } from './visit';

const ALL = 1000;
const GLOW_MS = 1200;
const DRY_MS = 700;
const TITLE: Readonly<Record<string, Parameters<typeof say>[0]>> = {
  'run.scene': 'row.scene', 'run.tieup': 'row.tieup', 'run.untangle': 'row.untangle', 'run.knotty': 'row.knotty', 'run.snarl': 'row.snarl', 'run.camp': 'row.camp.title',
};
const TANGLES = new Set(['run.untangle', 'run.knotty', 'run.snarl']);

export function titleOf(book: Book, f: Facts, pageTitle?: string): string | undefined {
  const fallback = TITLE[f.kind];
  if (!fallback) return undefined;
  return upper(pageTitle ?? (f.kind === 'run.camp' ? undefined : book.names.thing(f)) ?? say(fallback));
}
const sectionTitle = (s: Section): string => (s.kind === 'outing' ? outing(s.n) : say(s.kind === 'before' ? 'section.before' : 'section.since'));

/** The entries and pages of a chapter as facts. */
export function useStory(chapterId: string): { entries: Facts[]; pages: ReturnType<typeof usePages>; loading: boolean } {
  const yarn = useYarn({ chapterId, limit: ALL });
  const entries = useMemo(() => yarn.map(facts), [yarn]);
  const pages = usePages(chapterId);
  return { entries, pages, loading: useCollection(COLLECTIONS.yarn).loading };
}

export function Chapter({ chapterId, target }: { chapterId: string; target?: string }): JSX.Element {
  const nav = useNav();
  const still = useStill();
  const ids = useMemo(() => [chapterId], [chapterId]);
  const book = useBook(ids);
  const { entries, pages, loading } = useStory(chapterId);
  const hearth = useStations().hearth?.level ?? 1;
  const [was] = useState(() => (target ? undefined : placeIn(chapterId)));
  const [filter, setFilter] = useState<Filter>(was?.filter ?? 'all');
  const [open, setOpen] = useState<ReadonlySet<string> | null>(was ? new Set(was.open) : null);
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set(was?.unfolded));
  const [limits, setLimits] = useState<Readonly<Record<string, number>>>(was?.limits ?? {});
  const sections = useMemo(() => buildTimeline(chapterId, entries, pages, filter), [chapterId, entries, pages, filter]);
  const last = sections.at(-1)?.id;
  const isOpen = (id: string): boolean => (open ? open.has(id) : id === last);

  const info = chaptersSoFar(book.campaign, book.index).find((c) => c.id === chapterId);
  const def = book.index?.has('chapter', chapterId) ? book.index.chapter(chapterId) : undefined;
  const tied = book.campaign?.linesTied.includes(chapterId) ?? false;
  const star = book.campaign?.stars.find((s) => s.chapterId === chapterId)?.name;

  // ----- a link or a way back leads to one row
  const list = useRef<HTMLDivElement>(null);
  const goal = target ?? was?.rowId;
  const reached = useRef<string | null>(null);
  const [glow, setGlow] = useState<string | null>(null);
  const place = goal && (filter === 'all' || !target) ? findRow(sections, goal) : undefined;
  const placeKey = place ? `${place.section}|${place.fold ?? ''}|${place.rowId}` : '';
  useEffect(() => {
    if (!place || !goal || reached.current === goal) return;
    setOpen((now) => new Set([...(now ?? (last ? [last] : [])), place.section]));
    if (place.fold) setUnfolded((now) => new Set([...now, place.fold!]));
    setLimits((now) => ({ ...now, [place.section]: Math.max(now[place.section] ?? PAGE_ROWS, place.index + 1) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeKey, goal]);
  useLayoutEffect(() => {
    if (!place || !goal || reached.current === goal || !book.settled) return;
    const row = list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(place.rowId)}"]`);
    if (!row) return;
    reached.current = goal;
    row.scrollIntoView({ block: 'center' });
    (row.querySelector<HTMLElement>('button') ?? row).focus({ preventScroll: true });
    if (target) setGlow(place.rowId);
    else forgetPlace(chapterId);
  });
  useEffect(() => {
    if (!glow) return undefined;
    const timer = setTimeout(() => setGlow(null), GLOW_MS);
    return () => clearTimeout(timer);
  }, [glow]);

  // ----- new ink
  const cursor = useCursor();
  const [drying] = useState(justTurned);
  useEffect(() => {
    if (!drying) return undefined;
    const timer = setTimeout(pageDry, DRY_MS);
    return () => clearTimeout(timer);
  }, [drying]);
  const ink = (at: number): 'wet' | 'drying' | undefined => (drying && within(at, drying) ? 'drying' : cursor !== undefined && at > cursor ? 'wet' : undefined);

  const leave = useCallback((rowId: string, path: string | null): void => {
    leavePlace(chapterId, { rowId, filter, open: [...(open ?? (last ? [last] : []))], unfolded: [...unfolded], limits: { ...limits } });
    if (path) nav.go(path);
  }, [chapterId, filter, open, last, unfolded, limits, nav]);
  const flip = (id: string): void => setOpen((now) => {
    const next = new Set(now ?? (last ? [last] : []));
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const title = info?.title || def?.title || (info ? say('chapters.number', { n: info.index }) : say('tab.chapters'));
  const region = def && book.index?.has('region', def.regionId) ? book.index.region(def.regionId).name : undefined;
  const subtitle = [region === title ? undefined : region, star ? say('chapter.star', { star: cleanName(star) }) : undefined].filter(Boolean).join(' · ');
  const regionId = info?.regionId ?? def?.regionId;
  const row = (r: EntryRow): JSX.Element => (
    <TimelineRow key={r.id} row={r} book={book} ink={ink(r.at)} glow={glow === r.id} onLeave={(path) => leave(r.id, path)} />
  );
  return (
    <RpgScreen title={title} subtitle={subtitle || undefined} {...(regionId ? { regionId } : {})}>
      <div ref={list} className={cx('flex flex-col gap-4 pb-6', drying && !still && 'chron-turn')} data-testid="chapter">
        {book.offline && <SignalNotice retry={book.retry} />}
        {tied && def?.recap && def.recap.length > 0 && (
          <Card as="section" className="chron-page">
            <h2 className="font-display text-lg font-semibold">{say('chapter.told')}</h2>
            <div className="chron-said mt-1 flex flex-col gap-2 leading-snug">{def.recap.map((l) => <p key={l}>{l}</p>)}</div>
          </Card>
        )}
        <SegmentedControl<Filter>
          label={say('filter')} value={filter} onChange={(f) => { setFilter(f); setOpen(null); }}
          options={[{ value: 'all', label: say('filter.all') }, { value: 'scenes', label: say('filter.scenes') }, { value: 'choices', label: say('filter.choices') }]}
        />
        {loading ? <RpgNotice kind="loading" /> : sections.length === 0 && (
          <p className="chron-said px-2 py-8 text-center" role="status">
            {say(filter === 'choices' ? 'chapter.nochoices' : filter === 'scenes' ? 'chapter.noscenes' : 'chapter.blank')}
          </p>
        )}
        {sections.map((s) => {
          const max = limits[s.id] ?? PAGE_ROWS;
          const shown = isOpen(s.id);
          const body = `yarn-${s.id}`;
          return (
            <section key={s.id} data-section={s.id}>
              <h2>
                <button type="button" className="chron-section" aria-expanded={shown} aria-controls={body} onClick={() => { flip(s.id); sfx.play('slide', { volume: 0.4 }); }}>
                  <ChevronDown size={20} aria-hidden="true" className={cx('shrink-0 text-ink-2 transition-transform', !shown && '-rotate-90')} />
                  <span className="min-w-0 flex-1">{sectionTitle(s)}</span>
                  <span className="text-sm font-semibold text-ink-2">{s.scenes > 0 && say('section.scenes', { n: s.scenes })}</span>
                </button>
              </h2>
              {shown && (
                <div id={body}>
                  <ol className="chron-rope">
                    {s.rows.slice(0, max).map((r: Row) => (r.k === 'entry' ? row(r) : (
                      <Fold key={r.id} count={r.rows.length} open={unfolded.has(r.id)} onFlip={() => setUnfolded((now) => { const next = new Set(now); if (!next.delete(r.id)) next.add(r.id); return next; })}>
                        {r.rows.map(row)}
                      </Fold>
                    )))}
                  </ol>
                  {s.rows.length > max && (
                    <Button block variant="secondary" onClick={() => setLimits((now) => ({ ...now, [s.id]: max + PAGE_ROWS }))}>{say('chapter.more')}</Button>
                  )}
                  {s.id === last && (
                    <span className={cx('chron-fray', !still && 'chron-shuffle')} key={max}><FrayMascot mood="asleep" size={56} title={say('chapter.fray')} still={still} /></span>
                  )}
                </div>
              )}
            </section>
          );
        })}
        {tied && hearth >= 5 && ENDPAPER[chapterId] && <Margin>{ENDPAPER[chapterId]}</Margin>}
      </div>
    </RpgScreen>
  );
}

export function SignalNotice({ retry }: { retry(): void }): JSX.Element {
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card bg-surface-2 px-4 py-3" data-testid="signal">
      <p className="min-w-[12rem] flex-1 text-sm leading-snug font-semibold">{say('chapter.signal')}</p>
      <Button size="sm" variant="secondary" onClick={retry}>{say('chapter.retry')}</Button>
    </div>
  );
}

function Fold({ count, open, onFlip, children }: { count: number; open: boolean; onFlip(): void; children: ReactNode }): JSX.Element {
  return (
    <li data-testid="fold">
      <button type="button" className="chron-row" aria-expanded={open} onClick={onFlip}>
        <KindGlyph kind="run.untangle" />
        <span className="min-w-0 flex-1 font-bold">{say('row.fold', { count: inWords(count) })}</span>
        <ChevronDown size={18} aria-hidden="true" className={cx('shrink-0 text-ink-3 transition-transform', !open && '-rotate-90')} />
      </button>
      {open && <ol className="chron-folded">{children}</ol>}
    </li>
  );
}

function TimelineRow({ row, book, ink, glow, onLeave }: { row: EntryRow; book: Book; ink: 'wet' | 'drying' | undefined; glow: boolean; onLeave(path: string | null): void }): JSX.Element {
  const { f, page, subs } = row;
  const nav = useNav();
  const campfire = useDoor(CAMPFIRE);
  const [more, setMore] = useState(false);
  const title = titleOf(book, f, page?.title);
  const chips = page ? chipsOf(page, book.names.member) : [];
  const unread = page !== undefined && book.me !== undefined && !page.took.includes(book.me.memberId);
  const tangle = TANGLES.has(f.kind);

  const act = ((): (() => void) | undefined => {
    if (isScene(row) && f.runId) return () => onLeave(scenePath(f.chapterId, f.runId!));
    if (tangle) return () => setMore((v) => !v);
    if (f.kind === 'run.camp' && campfire && f.runId) return () => { onLeave(null); nav.open(CAMPFIRE, `/r/${encodeURIComponent(f.runId!)}`); };
    if (f.kind === 'splice.first' && f.splice) return () => onLeave(splicePath(f.splice!));
    return undefined;
  })();

  const text = (
    <>
      <span className="shrink-0"><KindGlyph kind={f.kind} /></span>
      <span className="min-w-0 flex-1">
        {title && (book.settled || page?.title ? <span className="block leading-snug font-bold wrap-anywhere">{title}</span> : <Skeleton variant="text" width="55%" />)}
        <span className="chron-ink block leading-snug wrap-anywhere">{book.settled ? tell(f, book.names) : <Skeleton variant="text" />}</span>
        {(chips.length > 0 || unread) && (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {chips.map((c, i) => <span key={`${i}${c}`} className="chron-chip">{c}</span>)}
            {unread && <Badge tone="accent">{say('row.read')}</Badge>}
          </span>
        )}
        {subs.map((s) => <span key={s.id} className="chron-sub"><KindGlyph kind={s.kind} size={24} /><span className="min-w-0 flex-1">{tell(s, book.names)}</span></span>)}
      </span>
      {ink && <span className="chron-new" data-ink={ink}><span className="sr-only">{say('row.new')}</span></span>}
      {tangle && <Found f={f} book={book} />}
      {act && !tangle && <ChevronRight size={18} aria-hidden="true" className="mt-1 shrink-0 text-ink-3" />}
    </>
  );
  return (
    <li data-row={row.id} data-kind={f.kind} data-ink={ink} className={cx('chron-item', glow && 'chron-glow')} tabIndex={-1}>
      {act ? <button type="button" className="chron-row" onClick={act} aria-expanded={tangle ? more : undefined}>{text}</button> : <div className="chron-row">{text}</div>}
      {more && <Ledger f={f} book={book} />}
    </li>
  );
}

/** Whoever it was, resting. */
function Found({ f, book }: { f: Facts; book: Book }): JSX.Element | null {
  const c = book.index;
  if (!c || !f.defId || !c.has('encounter', f.defId)) return null;
  const { foes, snarl } = c.encounter(f.defId);
  if (snarl) return <SnarlCenter snarlId={snarl} size={40} decorative still />;
  const def = foes[0] !== undefined && c.has('looseEnd', foes[0]) ? c.looseEnd(foes[0]) : undefined;
  return def ? <LooseEnd defId={def.id} family={def.family} tier={def.tier} art={def.art} mood="settled" size={40} decorative still /> : null;
}

/** What a tangle row opens to. Shared numbers only. */
function Ledger({ f, book }: { f: Facts; book: Book }): JSX.Element {
  const lines = [
    ...(f.rounds !== undefined && f.result !== 'withdrew' ? [say('row.rounds', { n: f.rounds })] : []),
    ...(f.best ? [say('row.best', { n: f.best })] : []),
    ...(f.splice && book.names.splice(f.splice) ? [say('row.splice', { name: book.names.splice(f.splice)! })] : []),
    ...(f.fray ? [say('row.fray')] : []),
  ];
  return (
    <ul className="chron-ledger" data-testid="ledger">
      {(lines.length > 0 ? lines : [say('row.quiet')]).map((l) => <li key={l}>{l}</li>)}
    </ul>
  );
}
