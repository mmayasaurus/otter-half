// Everything play left behind (spec 3.3): keepsakes by kind, stickers, titles, and one of them up close.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import { Button, EmptyState, Screen, SegmentedControl, Skeleton, Tabs, TabPanel, cx, toast } from '@/core/ui';
import { PARTY_CATALOG, useAvailableGames, useKeepsakes, useStamps, type Keepsake } from '@/kits/party-play-kit';
import { KeepsakeTile, partySfx } from '@/kits/party-stage-kit';
import { HERE } from '../links';
import { gamesByFamily } from '../model/games';
import { keepsakesOfKind, kindRow, sectionLabel, shelfRows, shelfSections, stickerAngle, tileRows, titlesByHolder, type ShelfRow } from '../model/shelf';
import type { StampLike } from '../model/types';
import { useHearts, usePairMoments, type Hearts } from '../store/hearts';
import { COMMON, SHELF, STICKER_PAGE, STICKERS, TITLES } from '../strings';
import { dayWord, HeartMarker, OfflineChip, useMotion } from '../ui/common';
import { KeepsakePreview } from '../ui/KeepsakePreview';
import { KeepsakeSheet } from '../ui/KeepsakeSheet';
import { StickerArt } from '../ui/Sticker';
import { VirtualList } from '../ui/VirtualList';
import { SHELF_LIMIT } from './Home';

export type ShelfView = { tab: 'keepsakes' | 'stickers' | 'titles' } | { kind: string };

const TABS = [
  { value: 'keepsakes', label: SHELF.tabs.keepsakes }, { value: 'stickers', label: SHELF.tabs.stickers }, { value: 'titles', label: SHELF.tabs.titles },
] as const;
const PATHS = { keepsakes: '/shelf', stickers: '/shelf/stickers', titles: '/shelf/titles' } as const;

function Tile({ k, hearts, tilt, onOpen }: { k: Keepsake; hearts: Hearts; tilt: number; onOpen: (id: string) => void }) {
  return (
    <div className="relative mx-auto w-full max-w-[11.5rem]" data-tile={k.id} style={{ transform: `rotate(${tilt}deg)` }}>
      <KeepsakeTile kind={k.kind} title={k.title} subtitle={dayWord(k.createdAt)} preview={<KeepsakePreview keepsake={k} />} onOpen={() => onOpen(k.id)} />
      <HeartMarker hearts={hearts.of(k)} className="pointer-events-none absolute right-2 top-2" />
    </div>
  );
}

function Rows({ rows, hearts, onOpen, onAll, label }: { rows: ShelfRow<Keepsake>[]; hearts: Hearts; onOpen: (id: string) => void; onAll?: (kind: string) => void; label: string }) {
  const heightOf = useCallback((i: number) => rows[i]?.height ?? 0, [rows]);
  return (
    <VirtualList label={label} count={rows.length} heightOf={heightOf} keyOf={(i) => rows[i]!.key} renderRow={(i) => {
      const row = rows[i]!;
      if (row.type === 'header') {
        const s = row.section;
        return (
          <div className="flex h-full items-center gap-2" data-shelf-section={s.kind.key}>
            <span aria-hidden="true" className="text-xl">{s.kind.glyph}</span>
            <h2 className="min-w-0 flex-1 truncate text-lg">
              {sectionLabel(s)}{s.total > 1 && <span className="nums ml-2 font-body text-sm font-bold text-ink-2">{s.total}</span>}
            </h2>
            {s.total > s.items.length && <Button size="sm" variant="ghost" aria-label={SHELF.seeAllA11y(s.kind.plural, s.total)} onClick={() => onAll?.(s.kind.key)}>{SHELF.seeAll}</Button>}
          </div>
        );
      }
      return (
        <div className="grid grid-cols-2 gap-3 pt-1.5">
          {row.items.map((k, n) => <Tile key={k.id} k={k} hearts={hearts} onOpen={onOpen} tilt={((i + n) % 2 ? 1 : -1) * (1 + ((i * 2 + n) % 3) * 0.35)} />)}
        </div>
      );
    }} />
  );
}

function Stickers() {
  const me = useMe();
  const partner = usePartner();
  const stamps = useStamps();
  const motion = useMotion();
  const [whose, setWhose] = useState<'me' | 'them'>('me');
  const [wobble, setWobble] = useState<{ key: string; n: number } | null>(null);
  const name = partner?.name ?? COMMON.partnerFallback;
  const list = useMemo(() => stamps.filter((s) => (whose === 'me' ? s.to === me.id : s.to !== me.id)), [stamps, whose, me.id]);
  const glyphOf = (id: string) => PARTY_CATALOG.find((g) => g.id === id)?.glyph ?? '🏖️';
  const totals = Object.entries(STICKERS).map(([id, s]) => ({ ...s, n: list.filter((x) => x.stamp === id).length })).filter((s) => s.n > 0).sort((a, b) => b.n - a.n);
  const rows = Math.ceil(list.length / 3);
  const rowHeight = useCallback(() => 172, []);
  const cell = (s: StampLike) => {
    const key = `${s.at}:${s.stamp}:${s.label}`;
    const art = STICKERS[s.stamp]?.name ?? STICKERS.sweetest!.name;
    const on = wobble?.key === key;
    return (
      <button key={key} type="button" data-sticker={s.stamp} aria-label={STICKER_PAGE.a11y(art, s.label, dayWord(s.at))}
        onClick={() => { partySfx.stamp(); setWobble((w) => ({ key, n: (w?.n ?? 0) + 1 })); }}
        className="flex h-[10.25rem] flex-col items-center rounded-control px-1 pt-2 text-center">
        <span className="flex" style={{ transform: `rotate(${stickerAngle(s.at)}deg)` }}>
          <span key={on ? wobble.n : 0} className={cx('flex', on && motion('sb-wobble'))}><StickerArt stamp={s.stamp} className="size-[4.6rem]" /></span>
        </span>
        <span className="mt-2 line-clamp-2 text-xs font-bold leading-tight text-ink [overflow-wrap:anywhere]">{s.label}</span>
        <span className="mt-0.5 max-w-full truncate text-xs text-ink-2"><span aria-hidden="true">{glyphOf(s.moduleId)} </span>{dayWord(s.at)}</span>
      </button>
    );
  };
  if (stamps.length === 0) return <EmptyState icon={<StickerArt stamp="funniest" className="size-20" />} title={STICKER_PAGE.empty} body={STICKER_PAGE.emptyBody} />;
  return (
    <div>
      <SegmentedControl label={STICKER_PAGE.filter} value={whose} onChange={setWhose}
        options={[{ value: 'me', label: STICKER_PAGE.forMe }, { value: 'them', label: STICKER_PAGE.forThem(name) }]} />
      {list.length === 0 ? (
        <EmptyState compact icon={<StickerArt stamp="sweetest" className="size-16" />} title={STICKER_PAGE.emptyOne(whose === 'me' ? me.name : name)} />
      ) : (
        <>
          <p data-sticker-totals="" className="my-3 text-sm font-bold text-ink-2">{totals.map((s) => STICKER_PAGE.total(s.name, s.n)).join(' · ')}</p>
          <VirtualList label={SHELF.tabs.stickers} count={rows} heightOf={rowHeight}
            renderRow={(r) => <div className="grid grid-cols-3 gap-1">{list.slice(r * 3, r * 3 + 3).map(cell)}</div>} />
        </>
      )}
    </div>
  );
}

const PLAQUE_H = 84;
function Titles({ keepsakes, hearts, onOpen }: { keepsakes: Keepsake[]; hearts: Hearts; onOpen: (id: string) => void }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const games = useAvailableGames();
  const g = useMemo(() => titlesByHolder(keepsakes, me.id, partner?.id ?? null), [keepsakes, me.id, partner?.id]);
  const height = useCallback(() => PLAQUE_H, []);
  const groups = [
    { id: 'mine', label: TITLES.mine(me.name), items: g.mine }, { id: 'theirs', label: TITLES.mine(partner?.name ?? COMMON.partnerFallback), items: g.theirs },
    { id: 'shared', label: TITLES.shared, items: g.shared },
  ].filter((x) => x.items.length > 0);
  if (groups.length === 0) {
    return <EmptyState icon="🎖️" title={TITLES.empty} body={TITLES.emptyBody}
      action={games.some((x) => x.id === 'party-confessions') ? <Button onClick={() => nav.open('party-confessions')}>{TITLES.emptyAction}</Button> : undefined} />;
  }
  const plaque = (k: Keepsake) => (
    <button type="button" data-title={k.id} onClick={() => onOpen(k.id)} aria-label={TITLES.a11y(k.title, dayWord(k.createdAt), SHELF.marker[hearts.of(k).count])}
      className="flex h-[4.75rem] w-full items-center gap-3 rounded-[0.7rem_1.1rem_0.8rem_1.3rem] border-2 border-line-strong bg-shell-soft px-4 text-left">
      <span aria-hidden="true" className="size-2 flex-none rounded-full bg-line-strong" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-display text-lg font-semibold leading-tight text-ink">{k.title}</span>
        <span className="block text-xs text-ink-2">{dayWord(k.createdAt)}</span>
      </span>
      <HeartMarker hearts={hearts.of(k)} />
    </button>
  );
  return (
    <div className="flex flex-col gap-6">
      {groups.map((x) => (
        <section key={x.id} data-titles={x.id} aria-label={x.label}>
          <h2 className="mb-2.5 text-lg">{x.label}</h2>
          {x.items.length > 30
            ? <VirtualList label={x.label} count={x.items.length} heightOf={height} keyOf={(i) => x.items[i]!.id} renderRow={(i) => plaque(x.items[i]!)} />
            : <ul className="flex flex-col gap-2">{x.items.map((k) => <li key={k.id}>{plaque(k)}</li>)}</ul>}
        </section>
      ))}
    </div>
  );
}

/** The kit does not say when its shelf has been read, so an empty one is believed only after a moment. */
function useFirstLook(ms = 600): boolean {
  const [first, setFirst] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setFirst(false), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return first;
}

export function Shelf({ view, openId, cameFromShelf }: { view: ShelfView; openId: string | null; /** the sheet was opened from a shelf screen in this visit */ cameFromShelf: boolean }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const games = useAvailableGames();
  const keepsakes = useKeepsakes({ limit: SHELF_LIMIT });
  const loading = useFirstLook() && keepsakes.length === 0;
  const hearts = useHearts();
  usePairMoments(keepsakes, hearts);

  const [closing, setClosing] = useState<{ id: string; stay: boolean } | null>(null);
  const open = useCallback((id: string) => { setClosing(null); nav.go(`/shelf/i/${encodeURIComponent(id)}`); }, [nav]);
  const current = openId ? keepsakes.find((k) => k.id === openId) ?? null : null;
  const shut = closing !== null && closing.id === openId;
  const close = useCallback(() => {
    if (!openId || shut) return;
    setClosing({ id: openId, stay: !cameFromShelf });
    if (cameFromShelf) nav.back();
  }, [openId, shut, cameFromShelf, nav]);
  // A link from the feed has no shelf underneath to go back to, so its address turns into the shelf's. The sheet hands
  // back its own step in the history meanwhile, and on a slow phone that lands on the keepsake's address once more:
  // hence the id stays shut until things have been quiet for a while.
  useEffect(() => {
    if (!closing) return;
    const settled = openId !== closing.id;
    if (!settled && !closing.stay) return;
    const timer = setTimeout(() => (settled ? setClosing(null) : nav.go('/shelf', { replace: true })), settled ? 1500 : 260);
    return () => clearTimeout(timer);
  }, [closing, openId, nav]);

  // An id nobody knows: say so once the shelf has had time to arrive, and stay on the shelf.
  const told = useRef<string | null>(null);
  const missing = openId !== null && !current;
  useEffect(() => {
    if (!missing || told.current === openId) return;
    const timer = setTimeout(() => {
      told.current = openId;
      toast(SHELF.drifted, { key: 'party-sandbar:drifted' });
      nav.go('/shelf', { replace: true });
    }, 1500);
    return () => clearTimeout(timer);
  }, [missing, openId, nav]);

  const kind = 'kind' in view ? view.kind : null;
  const tab = 'tab' in view ? view.tab : 'keepsakes';
  const rows = useMemo(() => (kind
    ? tileRows(keepsakesOfKind(kind, keepsakes, me.id, partner?.id ?? null))
    : shelfRows(shelfSections(keepsakes, me.id, partner?.id ?? null))), [kind, keepsakes, me.id, partner?.id]);
  const row = kind ? kindRow(kind) : null;

  let body: ReactNode;
  if (loading) {
    body = <div className="grid grid-cols-2 gap-3" aria-busy="true">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="aspect-square rounded-card" />)}</div>;
  } else if (kind) {
    body = rows.length > 0
      ? <Rows rows={rows} hearts={hearts} onOpen={open} label={row?.plural ?? SHELF.title} />
      : <EmptyState icon={row?.glyph ?? '🫧'} title={SHELF.kindEmpty} action={<Button variant="secondary" onClick={() => nav.go('/shelf', { replace: true })}>{SHELF.kindBack}</Button>} />;
  } else if (tab === 'stickers') body = <Stickers />;
  else if (tab === 'titles') body = <Titles keepsakes={keepsakes} hearts={hearts} onOpen={open} />;
  else if (rows.length > 0) body = <Rows rows={rows} hearts={hearts} onOpen={open} onAll={(k) => nav.go(`/shelf/k/${k}`)} label={SHELF.tabs.keepsakes} />;
  else {
    const families = gamesByFamily(games, 'apart');
    const target = families.find((f) => f.id === 'create') ?? families[0];
    body = <EmptyState icon="🖍️" title={SHELF.emptyTitle} body={SHELF.emptyBody}
      action={<Button onClick={() => nav.open(HERE, target ? `/?family=${target.id}` : '/')}>{SHELF.emptyAction}</Button>} />;
  }

  return (
    <Screen title={row ? row.plural : SHELF.title} subtitle={row ? undefined : SHELF.subtitle}
      headerExtra={<>
        <OfflineChip />
        {!kind && <Tabs label={SHELF.title} idPrefix="shelf" tabs={TABS} value={tab} onChange={(t) => nav.go(PATHS[t], { replace: true })} />}
      </>}>
      {kind ? body : <TabPanel idPrefix="shelf" value={tab}>{body}</TabPanel>}
      <KeepsakeSheet keepsake={current} hearts={hearts} open={current !== null && !shut} onClose={close} />
    </Screen>
  );
}
