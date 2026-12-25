// Everything the two have noticed in each other, as one growing picture or as a plain list (spec 3.5, 4.8).
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import { Avatar, Badge, Button, Card, cx, EmptyState, formatDay, ListRow, Screen, SegmentedControl, Sheet, Skeleton, Stack, toast } from '@/core/ui';
import { keep, moment, US_MOMENTS, type ThanksView } from '@/kits/us-common-kit';
import { memberOf, useAfter, useJar, useOnLeave } from './context';
import { COPY } from './content/copy';
import { Glass } from './Glass';
import { toneOf } from './glass';
import { orderOf, panesOf, viewBoxOf, type PaneTemplate, type PaneView } from './mosaic';
import { Pane } from './Pane';
import { background, FaceUp, pieceLabel, writtenOn } from './PieceCard';
import { flat } from './pieces';
import { MARKS } from './SettingsSheet';

const PAGE = 30;
/** Leaves time for the sheet to step off its own history entry before the address changes under it. */
const SHEET_OUT_MS = 260;

export function Mosaic({ noteId }: { noteId?: string }): ReactElement {
  const jar = useJar();
  const nav = useNav();
  const { all, me, openings, ready, settled, today, kept } = jar;
  const ordered = useMemo(() => orderOf(all), [all]);
  const panes = useMemo(() => panesOf(ordered), [ordered]);
  const [view, setView] = useMySetting<'mosaic' | 'list'>('us-jar.view', 'mosaic');
  const [marks] = useMySetting<boolean>(MARKS, false);
  const [seenAt, setSeenAt] = useMySetting<number>('us-jar.mosaicSeenAt', 0);

  // Settings and thanks come from this phone's copy within milliseconds; only then is "new" worth deciding.
  const calm = useAfter(450) && ready;
  const [since, setSince] = useState<number | null>(null);
  useEffect(() => {
    if (calm) setSince((old) => old ?? seenAt);
  }, [calm, seenAt]);
  useOnLeave(() => void setSeenAt(now()));
  const isNew = (t: ThanksView): boolean => since !== null && (t.openedAt ?? 0) > since;
  const finished = useFinishedPanes(panes, calm, today);

  const note = noteId ? all.find((t) => t.id === noteId) : undefined;
  const lost = Boolean(noteId) && (note ? !note.openedAt : settled);
  const away = note && !note.openedAt && note.to === me.id ? '/' : '/mosaic';
  useEffect(() => {
    if (lost) nav.go(away, { replace: true });
  }, [lost, away, nav]);

  const [closing, setClosing] = useState<string | null>(null);
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => {
      setClosing(null);
      nav.go('/mosaic', { replace: true });
    }, SHEET_OUT_MS);
    return () => clearTimeout(timer);
  }, [closing, nav]);
  const open = note?.openedAt !== undefined && closing !== note.id;

  const target = noteId ? panes.find((p) => p.pieces.some((t) => t.id === noteId))?.k : undefined;
  const pick = (t: ThanksView): void => nav.go(`/note/${t.id}`, { replace: true });
  const jarDays = openings.size;
  const subtitle = [
    ordered.length ? `${ordered.length} ${ordered.length === 1 ? 'piece' : 'pieces'}` : '',
    jarDays ? `${jarDays} jar ${jarDays === 1 ? 'day' : 'days'}` : '',
  ].filter(Boolean).join(' · ');
  const [current, done] = [panes[panes.length - 1], panes.slice(0, -1).reverse()];

  let body: ReactNode;
  if (!ordered.length) {
    body = !settled ? <Skeleton height={320} /> : (
      <EmptyState icon="🫙" title={COPY.mosaicNoneTitle} body={COPY.mosaicNoneBody} action={<Button onClick={() => nav.go('/new')}>{COPY.dropIn}</Button>} />
    );
  } else if (view === 'list') {
    body = <PieceList pieces={ordered} onPick={pick} />;
  } else {
    body = (
      <Stack gap={5}>
        {[current, ...done].map((p) => (
          <PaneCard key={p.k} pane={p} scrollTo={target === p.k} sweeping={finished === p.k} finishedOn={p.full ? formatDay(day.key(p.pieces[p.pieces.length - 1].openedAt), now()) : undefined}>
            <Pane template={p.template} pieces={p.pieces} kept={kept} marks={marks} isNew={isNew} onPick={pick} labelOf={(t) => pieceLabel(jar, t)} label={`${p.template.title}, ${p.full ? 'finished' : 'in progress'}`} />
          </PaneCard>
        ))}
      </Stack>
    );
  }

  return (
    <Screen title={COPY.mosaic} subtitle={subtitle || undefined} back>
      <Stack gap={4}>
        {ordered.length ? <SegmentedControl label="How to look at it" options={[{ value: 'mosaic', label: 'Mosaic' }, { value: 'list', label: 'List' }]} value={view} onChange={(v) => void setView(v)} /> : null}
        {body}
      </Stack>
      <Sheet open={open} onClose={() => setClosing(noteId ?? null)} label={note ? pieceLabel(jar, note) : 'A piece of sea glass'}>
        {note?.openedAt ? <FaceUp t={note} /> : null}
      </Sheet>
    </Screen>
  );
}

/**
 * The first time this member sees a pane that has just filled up: keep it, tell the Raft (both are safe to
 * repeat, from either phone) and let the light run over it once. Returns the pane to sweep.
 */
function useFinishedPanes(panes: PaneView[], calm: boolean, today: string): number | null {
  const [seen, setSeen] = useMySetting<number>('us-jar.panesSeen', 0);
  const [sweep, setSweep] = useState<number | null>(null);
  const handled = useRef(0);
  const full = panes.length - 1;
  useEffect(() => {
    const from = Math.max(seen, handled.current);
    if (!calm || full <= from) return;
    handled.current = full;
    for (let k = from; k < full; k++) {
      const { title } = panes[k].template;
      const source = { module: 'us-jar', kind: 'pane', id: String(k), title, emoji: '🫙' };
      background('keeping a finished pane', Promise.resolve(keep({ kind: 'milestone', day: today, title: `Finished a mosaic pane: ${title}`, by: 'both', source }, { auto: true })));
      if (Object.hasOwn(US_MOMENTS, 'jar.pane')) moment('jar.pane', { key: String(k), text: title });
    }
    setSweep(full - 1);
    sfx.play('success');
    toast(COPY.paneFinished(panes[full - 1].template.title), { icon: '✨', tone: 'good', key: 'us-jar.pane' });
    background('remembering finished panes', setSeen(full));
  }, [calm, full, seen, panes, today, setSeen]);
  return sweep;
}

/** Draws its pane only within one screen of being visible; the space it needs is kept either way. */
function PaneCard({ pane, children, finishedOn, scrollTo, sweeping }: { pane: PaneView; children: ReactNode; finishedOn?: string; scrollTo: boolean; sweeping: boolean }): ReactElement {
  const el = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!el.current || typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const watch = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '100% 0px' });
    watch.observe(el.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (scrollTo) el.current?.scrollIntoView({ block: 'center' });
  }, [scrollTo]);
  return (
    <Card as="section" aria-label={pane.template.title} data-pane={pane.k}>
      <Stack gap={3}>
        <div ref={el} className={cx('mx-auto w-full max-w-md', sweeping && 'usj-sweep')} style={{ aspectRatio: ratioOf(pane.template) }}>{near ? children : null}</div>
        <div className={cx('text-center', sweeping && 'usj-in')}>
          <h2 className="font-display text-xl text-ink">{pane.template.title}</h2>
          {finishedOn ? <p className="text-sm text-ink-2">finished {finishedOn === 'Today' || finishedOn === 'Yesterday' ? finishedOn.toLowerCase() : finishedOn}</p> : null}
        </div>
      </Stack>
    </Card>
  );
}
const ratioOf = (t: PaneTemplate): string => {
  const { w, h } = viewBoxOf(t);
  return `${w} / ${h}`;
};

function PieceList({ pieces, onPick }: { pieces: ThanksView[]; onPick(t: ThanksView): void }): ReactElement {
  const jar = useJar();
  const [count, setCount] = useState(PAGE);
  const newest = useMemo(() => [...pieces].reverse(), [pieces]);
  return (
    <Stack gap={3}>
      <Card padded={false}>
        {newest.slice(0, count).map((t) => {
          const giver = memberOf(jar, t.from);
          const words = t.kind === 'stamp' ? `${t.from === jar.me.id ? 'You' : (giver?.name ?? 'Your partner')} saw: ${t.about?.title ?? ''}` : flat(t).replace(/\s+/g, ' ');
          return (
            <ListRow
              key={t.id}
              leading={<Glass seed={t.id} tone={toneOf(t)} size={32} chip={t.kind === 'stamp'} label={t.current} />}
              title={words.length > 60 ? `${words.slice(0, 60).trimEnd()}…` : words}
              subtitle={writtenOn(t)}
              trailing={<span className="flex items-center gap-2">{jar.kept.has(t.id) ? <Badge tone="shell">Kept</Badge> : null}<Avatar member={giver} size={26} /></span>}
              clamp={false}
              onClick={() => onPick(t)}
            />
          );
        })}
      </Card>
      {newest.length > count ? <Button variant="ghost" block onClick={() => setCount((n) => n + PAGE)}>Show more</Button> : null}
    </Stack>
  );
}
