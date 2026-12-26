// The Shelf: Want, On the go and Done (spec 3.1).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Plus } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useSpace, useUnseen } from '../platform';
import { day, useMySetting } from '@/core/services';
import { Button, Card, Chip, EmptyState, IconButton, Menu, OtterAvatar, Screen, SegmentedControl, cx, toast, type MenuItem } from '@/core/ui';
import { SETTING, backToWant, fold, markDifferent, moveInView, moveToTop, putBack, setKeen, takeDown } from '../actions';
import { AddSheet } from '../components/AddSheet';
import { Cover } from '../components/Cover';
import { FinishSheet, letDrift } from '../components/FinishSheet';
import { ItemRow, RowVerdict, type RowProps } from '../components/ItemRow';
import { NowCard } from '../components/NowCard';
import { RemovedSheet, SettingsSheet } from '../components/Drawers';
import { WantList } from '../components/WantList';
import { KeenToggle, isMine, partnerName } from '../components/parts';
import { KINDS, KIND_IDS, countOf } from '../copy';
import { backOfShelf, doneDay, findTwins, mayRate, sortWant, togetherCounts, type Sort } from '../logic/items';
import { verdictBand } from '../logic/verdict';
import { pairIdOf } from '../refs';
import { OfflineLine, monthHeading, monthName, openedPair, useHushed, useShelf } from '../shelf';
import type { Item, ItemState, Kind } from '../types';

export type Tab = ItemState;
const PATH: Record<Tab, string> = { want: '/', going: '/going', done: '/done' };
interface Filter { who: 'all' | 'ours' | 'mine' | 'theirs'; kind: Kind | null }
const EVERYTHING: Filter = { who: 'all', kind: null };
type Extra = 'loved' | 'split' | 'todo';
const SORTS: Record<Sort, string> = { ours: 'Our order', keen: 'Keen first', newest: 'Newest' };
const BACK_AFTER = 6;

export function ShelfHome({ tab, adding }: { tab: Tab; adding: boolean }): ReactElement {
  const shelf = useShelf();
  const { me, partner, items, stateOf } = shelf;
  const nav = useNav();
  const [filter, setFilter] = useMySetting<Filter>(SETTING.filter, EVERYTHING);
  const [sort, setSort] = useMySetting<Sort>(SETTING.sort, 'ours');
  const [extra, setExtra] = useState<Extra | null>(null);
  const [finishing, setFinishing] = useState<Item | null>(null);
  const [drawer, setDrawer] = useState<'removed' | 'settings' | null>(null);
  const isNew = useUnseen();
  const arrived = useArrivals();

  const here = useMemo(() => items.filter((i) => stateOf(i) === tab), [items, stateOf, tab]);
  const show = (i: Item): boolean => (filter.who === 'all' || i.who === (filter.who === 'ours' ? 'both' : filter.who === 'mine' ? me.id : partner?.id))
    && (filter.kind === null || i.kind === filter.kind) && (tab !== 'done' || extra === null || extraFits(shelf, i, extra));
  const view = here.filter(show);
  const clear = (): void => { setExtra(null); void setFilter(EVERYTHING); };

  const menuFor = (item: Item, ids: string[]): RowProps['menu'] => {
    if (!isMine(item, shelf)) return undefined;
    const at = ids.indexOf(item.id);
    const shifted = (to: number): string[] => { const rest = ids.filter((id) => id !== item.id); rest.splice(to, 0, item.id); return rest; };
    const down = { label: 'Take it down', danger: true, onSelect: () => remove(item) } satisfies MenuItem;
    if (tab === 'going') {
      return [
        !item.doneBy?.[me.id] && { label: 'Finished it', icon: '🏁', onSelect: () => setFinishing(item) },
        { label: 'Back to Want', icon: '↩️', onSelect: () => backToWant(item) },
        { label: 'Let it drift off', icon: '🌊', onSelect: () => letDrift(item) }, 'divider', down,
      ];
    }
    return [
      ...(sort === 'ours' ? [
        { label: 'Move to top', disabled: at === 0 && view.length === here.length, onSelect: () => moveToTop(shelf, item) },
        { label: 'Move up', disabled: at <= 0, onSelect: () => moveInView(shelf, item, shifted(at - 1)) },
        { label: 'Move down', disabled: at === ids.length - 1, onSelect: () => moveInView(shelf, item, shifted(at + 1)) }, 'divider' as const,
      ] : []),
      { label: 'Let it drift off', icon: '🌊', onSelect: () => letDrift(item) }, down,
    ];
  };
  const remove = (item: Item): void => {
    takeDown(shelf, item);
    toast(`${item.title} is off the shelf.`, { action: { label: 'Undo', onClick: () => putBack(item.id) } });
  };

  const back = useBackOfShelf();
  const twins = tab === 'want' ? findTwins(items)[0] : undefined;
  const counts = tab === 'done' ? togetherCounts(items, shelf.members) : [];

  return (
    <Screen
      title="The Shelf"
      actions={(
        <Menu label="Shelf menu" items={[
          ...(Object.keys(SORTS) as Sort[]).map((s): MenuItem => ({ label: SORTS[s], checked: sort === s, hint: s === 'ours' ? 'Sort' : undefined, onSelect: () => void setSort(s) })),
          'divider',
          { label: 'Recently removed', onSelect: () => setDrawer('removed') },
          { label: 'Settings', onSelect: () => setDrawer('settings') },
        ]} />
      )}
      footer={(
        <div className="flex flex-wrap items-center gap-3">
          <Button className="flex-1 basis-44" size="lg" icon="🎬" onClick={() => nav.go('/tonight')}>Tonight?</Button>
          <IconButton label="Add something" icon={Plus} variant="tone" size="lg" onClick={() => nav.go('/new')} />
        </div>
      )}
    >
      <div className="flex flex-col gap-4 pb-4">
        <OfflineLine />
        <NowCard onFinish={setFinishing} />
        {tab === 'want' && <Board items={sortWant(here, 'newest').slice(0, 4)} arrived={arrived} />}
        <SegmentedControl label="Which part of the shelf" value={tab} onChange={(t) => nav.go(PATH[t], { replace: true })}
          options={[{ value: 'want', label: 'Want' }, { value: 'going', label: 'On the go' }, { value: 'done', label: 'Done' }]} />
        {(here.length > 0 || filter.who !== 'all' || filter.kind !== null) && (
          <Filters filter={filter} setFilter={(f) => void setFilter(f)} kinds={KIND_IDS.filter((k) => k === filter.kind || here.some((i) => i.kind === k))} done={tab === 'done'} extra={extra} setExtra={setExtra} />
        )}
        {counts.length > 0 && <p className="px-1 text-sm font-semibold text-balance text-ink-2">Finished together: {counts.map((c) => countOf(c.kind, c.n)).join(' · ')}</p>}

        {twins && (
          <Card tone="shell" className="flex flex-col gap-3" data-twins>
            <div className="flex items-center gap-3">
              <span className="flex shrink-0 -space-x-5"><Cover title={twins[0].title} kind={twins[0].kind} size={52} /><span className="rotate-6"><Cover title={twins[1].title} kind={twins[1].kind} size={52} /></span></span>
              <p className="min-w-0 text-ink"><strong className="block font-display text-lg">Great minds</strong>You both added <em className="break-words">{twins[0].title}</em>. That counts as keen twice.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => { fold(shelf, twins[0], twins[1]); sfx.play('match'); }}>Fold together</Button>
              <Button variant="ghost" onClick={() => markDifferent(twins[0], twins[1])}>They're different</Button>
            </div>
          </Card>
        )}

        {here.length === 0 ? (shelf.loading ? null : <Empty tab={tab} />)
          : view.length === 0 ? <EmptyState compact title="Nothing under those chips." action={<Button variant="secondary" onClick={clear}>Show everything</Button>} />
            : tab === 'want' ? (
              <WantList items={sortWant(view, sort)} sortable={sort === 'ours' && view.length > 1} afterIndex={Math.min(BACK_AFTER, view.length) - 1}
                after={back.item && !twins && <BackCard item={back.item} onAnswer={back.answer} />}
                rowOf={(item, ids) => ({ isNew: isNew(item), arrived: arrived.has(item.id), menu: menuFor(item, ids), children: item.who === 'both' && <KeenToggle item={item} /> })} />
            ) : tab === 'going' ? (
              <Rows label="On the go" items={[...view].sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))}>
                {(item) => <ItemRow key={item.id} item={item} isNew={isNew(item)} menu={menuFor(item, [])} />}
              </Rows>
            ) : <DoneMonths items={view} />}
      </div>

      <AddSheet open={adding} onClose={() => nav.go('/', { replace: true })} />
      <FinishSheet item={finishing} onClose={() => setFinishing(null)} onFinished={(i) => nav.go(`/item/${i.id}?end=1`)} />
      <RemovedSheet open={drawer === 'removed'} onClose={() => setDrawer(null)} />
      <SettingsSheet open={drawer === 'settings'} onClose={() => setDrawer(null)} />
    </Screen>
  );
}

function extraFits(shelf: ReturnType<typeof useShelf>, i: Item, extra: Extra): boolean {
  const pair = shelf.pairs.get(pairIdOf(i));
  if (extra === 'todo') return mayRate(i, shelf.me.id) && !pair?.mine;
  const both = openedPair(pair);
  if (!both) return false;
  if (extra === 'loved') return both.mine.otters >= 4 && both.theirs.otters >= 4;
  const band = verdictBand(both.mine.otters, both.theirs.otters);
  return band === 'split' || band === 'shores';
}

function Filters({ filter, setFilter, kinds, done, extra, setExtra }: {
  filter: Filter; setFilter(f: Filter): void; kinds: Kind[]; done: boolean; extra: Extra | null; setExtra(e: Extra | null): void;
}): ReactElement {
  const { partner } = useShelf();
  const whose: [Filter['who'], string][] = [['all', 'Everything'], ['ours', 'Ours'], ['mine', 'Mine'], ...(partner ? [['theirs', `${partner.name}'s`] as [Filter['who'], string]] : [])];
  const extras: [Extra, string][] = partner ? [['loved', 'Both loved'], ['split', 'Split decisions'], ['todo', 'Verdict to add']] : [['todo', 'Verdict to add']];
  return (
    <div className="sh-strip" role="group" aria-label="Show">
      {whose.map(([who, label]) => <Chip key={who} selected={filter.who === who} onClick={() => setFilter({ ...filter, who, ...(who === 'all' ? { kind: null } : {}) })}>{label}</Chip>)}
      {kinds.length > 0 && <span aria-hidden="true" className="h-7 w-px shrink-0 bg-line-strong" />}
      {kinds.map((kind) => <Chip key={kind} icon={KINDS[kind].emoji} selected={filter.kind === kind} onClick={() => setFilter({ ...filter, kind: filter.kind === kind ? null : kind })}>{KINDS[kind].label}</Chip>)}
      {done && <span aria-hidden="true" className="h-7 w-px shrink-0 bg-line-strong" />}
      {done && extras.map(([id, label]) => <Chip key={id} selected={extra === id} onClick={() => setExtra(extra === id ? null : id)}>{label}</Chip>)}
    </div>
  );
}

function Rows({ items, label, children }: { items: Item[]; label: string; children(item: Item): ReactElement }): ReactElement {
  return (
    <div role="list" aria-label={label} className="flex flex-col divide-y divide-line rounded-card border border-line bg-surface shadow-card">
      {items.map((i) => <div key={i.id} role="listitem">{children(i)}</div>)}
    </div>
  );
}

function DoneMonths({ items }: { items: Item[] }): ReactElement {
  const months = new Map<string, Item[]>();
  for (const i of [...items].sort((a, b) => (doneDay(a) < doneDay(b) ? 1 : doneDay(a) > doneDay(b) ? -1 : b.createdAt - a.createdAt))) {
    const key = doneDay(i).slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), i]);
  }
  return (
    <>
      {[...months].map(([month, list]) => (
        <section key={month}>
          <h2 className="mb-2 px-1 font-display text-lg font-semibold text-ink">{month ? monthHeading(`${month}-01`) : 'Some time ago'}</h2>
          <Rows label="Done" items={list}>{(item) => <ItemRow item={item}><RowVerdict item={item} /></ItemRow>}</Rows>
        </section>
      ))}
    </>
  );
}

/** The plank at the top: whatever went up last, with an otter at each end. */
function Board({ items, arrived }: { items: Item[]; arrived: ReadonlySet<string> }): ReactElement {
  const { me, partner } = useShelf();
  const first = useRef(new Set(items.map((i) => i.id)));
  return (
    <div className="-mt-1" aria-hidden="true" data-board>
      <div className="relative flex items-end justify-between px-1">
        <span className="-mb-1 block"><OtterAvatar look={me.otter} size={62} mood="happy" /></span>
        <div className="flex min-w-0 flex-1 items-end justify-center gap-1.5">
          {items.length === 0 && <span data-landing className="mb-1 block size-13 rounded-control border-2 border-dashed border-line-strong opacity-60" />}
          {items.map((i, n) => (
            <span key={i.id} data-landing={n === 0 ? '' : undefined} className={cx('block', (arrived.has(i.id) || !first.current.has(i.id)) && 'sh-land')} style={{ transform: `rotate(${[-3, 2, -1, 4][n] ?? 0}deg)` }}>
              <Cover title={i.title} kind={i.kind} size={n === 0 ? 54 : 48} />
            </span>
          ))}
        </div>
        {partner ? <span className="-mb-1 block"><OtterAvatar look={partner.otter} size={62} mood="calm" /></span> : <span className="block w-10" />}
      </div>
      <div key={items[0]?.id ?? 'none'} className={cx('sh-plank', items[0] && !first.current.has(items[0].id) && 'sh-dip')} />
    </div>
  );
}

function Empty({ tab }: { tab: Tab }): ReactElement {
  const nav = useNav();
  if (tab === 'want') return <EmptyState icon="🎬" title="An empty shelf, a whole evening" body="Put up one thing each and see what happens." action={<Button onClick={() => nav.go('/new')}>Add something</Button>} />;
  if (tab === 'going') return <EmptyState icon="🍿" title="Nothing on the go" body="Tonight could fix that." action={<Button onClick={() => nav.go('/tonight')}>Tonight?</Button>} />;
  return <EmptyState icon="🏁" title="Your verdicts will live here" body="Finish something, then find out if you agree." />;
}

/** At most one a week: something you both forgot you wanted. */
function useBackOfShelf(): { item: Item | null; answer(kind: 'keen' | 'drift'): void } {
  const shelf = useShelf();
  const space = useSpace();
  const [hushed] = useHushed();
  const weekKey = day.weekKey(shelf.today);
  const [seen, setSeen] = useMySetting<string>(SETTING.backSeen, '');
  const item = seen === weekKey ? null : backOfShelf(shelf.items, { weekKey, spaceId: space.id, now: now(), members: shelf.members, hushed });
  return {
    item,
    answer: (kind) => {
      void setSeen(weekKey);
      if (!item) return;
      if (kind === 'keen') { setKeen(shelf, item, true); sfx.play('tap'); } else letDrift(item);
    },
  };
}

function BackCard({ item, onAnswer }: { item: Item; onAnswer(kind: 'keen' | 'drift'): void }): ReactElement {
  return (
    <div className="border-t border-dashed border-line-strong bg-shell-soft/50 p-3" data-back>
      <p className="text-ink"><strong className="font-display text-lg">Back of the shelf</strong><br /><em className="break-words">{item.title}</em> has been at the back since {monthName(day.key(item.createdAt))}. Still fancy it?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => onAnswer('keen')}>Still keen</Button>
        <Button size="sm" variant="secondary" onClick={() => onAnswer('drift')}>Let it drift off</Button>
      </div>
    </div>
  );
}

/** My partner's items that land while I am looking, for as long as their paw print shows. */
function useArrivals(): ReadonlySet<string> {
  const { items, partner, loading, me } = useShelf();
  const known = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const name = partnerName({ partner });
  useEffect(() => {
    if (loading) return;
    const before = known.current;
    known.current = new Set(items.map((i) => i.id));
    const landed = before ? items.filter((i) => !before.has(i.id) && i.createdBy !== me.id).map((i) => i.id) : [];
    if (landed.length === 0) return;
    setFresh(new Set(landed));
    sfx.play('pop', { volume: 0.4 });
  }, [items, loading, me.id, name]);
  useEffect(() => {
    if (fresh.size === 0) return;
    const timer = setTimeout(() => setFresh(new Set()), 1200);
    return () => clearTimeout(timer);
  }, [fresh]);
  return fresh;
}
