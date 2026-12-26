import { useEffect, useMemo, useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { go, useNav } from '@/core/nav';
import { useToday } from '@/core/services';
import { Button, Card, Chip, EmptyState, IconButton, SegmentedControl, Sheet } from '@/core/ui';
import type { ItemInstance, Slot } from '@/kits/rpg-engine';
import { SlotGlyph } from '@/kits/rpg-art';
import { rpgLinks } from '@/kits/rpg-save';
import { SLOT_LABEL } from '@/kits/rpg-ui';
import { BAG_EMPTY, COPY, EMPTY_SLOT, FILTER_EMPTY, pick, say } from '../copy';
import { useGear, useHold } from '../gear-context';
import { readTidyHidden, readView, writeTidyHidden, writeView } from '../local';
import type { ViewPrefs } from '../local';
import { slotOf, SLOTS } from '../logic/adapt';
import { FILTERS, isNew, kindOf, look, SORTS, spares, tidyCard } from '../logic/bag';
import type { Filter, SortBy } from '../logic/bag';
import { Heading } from '../parts/bits';
import { Frame } from '../parts/Frame';
import { ItemGrid } from '../parts/ItemGrid';
import { Tray } from '../parts/Tray';
import { WornPanel } from '../parts/WornPanel';

const SORT_LABEL: Record<SortBy, string> = { new: COPY.sortNew, strength: COPY.sortStrength, level: COPY.sortLevel };
const FILTER_LABEL: Record<Filter, string> = { trait: COPY.filterTrait, twin: COPY.filterTwin, gift: COPY.filterGift, kept: COPY.filterKept };
/** Shorter than this and I have not really looked: the dots stay. */
const LOOKED_MS = 900;

/** The dots of things I was there for go out when I leave the screen that showed them, for another one or for the pocket. */
function useLookedAt(shown: ItemInstance[], active: boolean): void {
  const g = useGear();
  const latest = useRef({ shown, g });
  useEffect(() => { latest.current = { shown, g }; });
  useEffect(() => {
    if (!active) return;
    const since = Date.now();
    const looked = (): void => {
      // the newest values are wanted here: this runs when the screen goes, not when it came
      const { shown: last, g: now } = latest.current;
      if (Date.now() - since < LOOKED_MS) return;
      now.markSeen(last.filter((i) => isNew(i, now.seen, now.mine.wornSet) && kindOf(i, now.me) === 'plain').map((i) => i.uid));
    };
    const away = (): void => { if (document.visibilityState === 'hidden') looked(); };
    document.addEventListener('visibilitychange', away);
    return () => { document.removeEventListener('visibilitychange', away); looked(); };
  }, [active]);
}

function TidyCardRow() {
  const g = useGear();
  const nav = useNav();
  const today = useToday();
  const [hidden, setHidden] = useState(readTidyHidden);
  const { items, wornSet } = g.mine;
  const suggested = useMemo(
    () => (g.marksReady ? spares(items, { worn: wornSet, seen: g.seen, pins: g.pins, c: g.c }).length : 0),
    [items, wornSet, g.marksReady, g.seen, g.pins, g.c],
  );
  const card = tidyCard(items.length, suggested);
  if (!card || hidden === today) return null;
  return (
    <Card variant="flat" className="flex items-center gap-2" data-testid="tidy-card">
      <p className="min-w-0 flex-1 text-sm leading-snug font-semibold">{card.k === 'full' ? COPY.tidyFull : say(COPY.tidyCard, { n: card.n })}</p>
      <Button size="sm" variant="secondary" onClick={() => nav.go('/tidy')}>{COPY.tidyGo}</Button>
      <IconButton size="sm" icon={X} label={COPY.tidyHide} onClick={() => { writeTidyHidden(today); setHidden(today); }} />
    </Card>
  );
}

function ViewSheet({ open, view, mine, onChange, onClose }: { open: boolean; view: ViewPrefs; mine: boolean; onChange(v: ViewPrefs): void; onClose(): void }) {
  useHold(open);
  const toggle = (f: Filter): void => onChange({ ...view, filters: view.filters.includes(f) ? view.filters.filter((x) => x !== f) : [...view.filters, f] });
  return (
    <Sheet open={open} onClose={onClose} title={COPY.sortTitle} tone="adventure" footer={<Button block onClick={onClose}>{COPY.sortDone}</Button>}>
      <div className="flex flex-col gap-4 pb-2">
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-bold text-ink-2">{COPY.sortBy}</h3>
          <SegmentedControl label={COPY.sortBy} value={view.sort} onChange={(sort) => onChange({ ...view, sort })} options={SORTS.map((value) => ({ value, label: SORT_LABEL[value] }))} />
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-bold text-ink-2">{COPY.showOnly}</h3>
          <div className="flex flex-wrap gap-2">
            {FILTERS.filter((f) => mine || f !== 'kept').map((f) => <Chip key={f} selected={view.filters.includes(f)} onClick={() => toggle(f)}>{FILTER_LABEL[f]}</Chip>)}
          </div>
        </div>
      </div>
    </Sheet>
  );
}

export default function Bag({ whose, slot }: { whose: 'mine' | 'theirs'; slot?: Slot }) {
  const g = useGear();
  const nav = useNav();
  const mine = whose === 'mine';
  const bag = mine ? g.mine : g.theirs ?? g.mine;
  const [view, setView] = useState(readView);
  const [sorting, setSorting] = useState(false);
  // the partner's bag has no addresses of its own for slots, so the choice lives here
  const [theirSlot, setTheirSlot] = useState<Slot>();
  const at = mine ? slot : theirSlot;
  const change = (v: ViewPrefs): void => { setView(v); writeView(v); };
  const toSlot = (next?: Slot): void => { if (mine) nav.go(next ? `/slot/${next}` : '/', { replace: true }); else setTheirSlot(next); };
  const chips = useRef<HTMLDivElement>(null);

  const { items } = bag;
  const filters = useMemo(() => (mine ? view.filters : view.filters.filter((f) => f !== 'kept')), [mine, view.filters]);
  const shown = useMemo(() => look(items, { slot: at, sort: view.sort, filters, pins: g.pins, c: g.c }), [items, at, view.sort, filters, g.pins, g.c]);
  // an unopened parcel is not in the grid yet: the tray has it
  const wrapped = useMemo(() => new Set(mine ? g.tray.map((e) => e.key) : []), [mine, g.tray]);
  const grid = useMemo(() => shown.filter((i) => !wrapped.has(i.uid)), [shown, wrapped]);
  const count = (s?: Slot): number => items.filter((i) => !wrapped.has(i.uid) && (!s || slotOf(i, g.c) === s)).length;
  useLookedAt(grid, mine);
  const today = useToday();
  const open = (uid: string): void => nav.go(`/item/${uid}`);
  const fromTile = (s: Slot): void => {
    toSlot(s);
    chips.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  const filtered = at !== undefined || filters.length > 0;
  return (
    <Frame
      title={COPY.title} subtitle={mine ? undefined : say(COPY.partnerSubtitle, { partner: g.partnerName })}
      {...(mine ? { tab: '/' as const } : { back: '/' })}
    >
      <div className="flex flex-col gap-4 pb-4">
        {g.theirs && (
          <SegmentedControl
            label={COPY.whose} value={whose} onChange={(v) => nav.go(v === 'mine' ? '/' : '/partner', { replace: true })}
            options={[{ value: 'mine', label: COPY.mine }, { value: 'theirs', label: g.partnerName }]}
          />
        )}
        <WornPanel key={whose} bag={bag} mine={mine} onItem={open} onSlot={fromTile} />
        {mine && <Tray />}
        {mine && <TidyCardRow />}
        {/* everything I own is still tied up: the parcels above say it all */}
        {(grid.length > 0 || filtered || wrapped.size === 0) && <section className="flex scroll-mt-4 flex-col gap-3" ref={chips}>
          <Heading side={<IconButton icon={SlidersHorizontal} label={COPY.sortOpen} variant="soft" badge={filters.length > 0 || undefined} onClick={() => setSorting(true)} />}>{COPY.gridLabel}</Heading>
          <div className="gear-chips" role="group" aria-label={COPY.slotsLabel}>
            {[undefined, ...SLOTS].map((s) => (
              <Chip key={s ?? 'all'} selected={at === s} onClick={() => toSlot(s)} {...(s ? { icon: <SlotGlyph slot={s} size={16} /> } : {})}>
                {s ? SLOT_LABEL[s] : COPY.all} <span className="nums opacity-75">{count(s)}</span>
              </Chip>
            ))}
          </div>
          {grid.length > 0 && <ItemGrid items={grid} bag={bag} mine={mine} onItem={open} />}
          {grid.length === 0 && filtered && (
            <EmptyState compact title={at && !filters.length ? EMPTY_SLOT[at] : pick(FILTER_EMPTY, `${today}filter`)} action={<Button variant="secondary" onClick={() => { change({ ...view, filters: [] }); toSlot(); }}>{COPY.showEverything}</Button>} />
          )}
          {grid.length === 0 && !filtered && (mine
            ? <EmptyState compact icon="🎒" title={pick(BAG_EMPTY, `${today}bag`)} action={<Button variant="secondary" onClick={() => go(rpgLinks.expedition())}>{COPY.backToMap}</Button>} />
            : <EmptyState compact icon="🎒" title={COPY.partnerEmpty} />
          )}
        </section>}
      </div>
      <ViewSheet open={sorting} view={view} mine={mine} onChange={change} onClose={() => setSorting(false)} />
    </Frame>
  );
}
