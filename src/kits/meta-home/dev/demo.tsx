// The Float without a session: every state on an in-memory platform.
// /src/kits/meta-home/dev/demo.html?theme=dark&s=solo,tucked,welcome,offline,first,here,ashore,napping,held&hour=22 (cove: with the Otter Kit's otters)
// #float (default) · #poses · #settings
import { StrictMode, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Feature } from '@/core/registry';
import { Card, Currency, MEMBER_COLORS, OTTER_FURS, UiRoot, cx, otterLookFrom, toast } from '@/core/ui';
import { coveArt } from '../art/coveArt';
import { COLL } from '../config';
import { HomeScreen } from '../HomeScreen';
import { HomeSettingsSection } from '../HomeSettingsSection';
import { sceneTint } from '../logic';
import { installPort } from '../port';
import type { Person } from '../port';
import { FloatRing, PlainOtter } from '../sections/PlainOtter';
import { SceneBack, SceneFront } from '../sections/SceneBackdrop';
import { TouchHost } from '../touch/TouchHost';
import type { HomePose, SeasonId, TouchId } from '../types';
import { configureHome } from '../wiring';
import { createMemoryPort } from './memoryPort';

const params = new URLSearchParams(window.location.search);
const theme = params.get('theme');
if (theme) document.documentElement.dataset.theme = theme;
const states = new Set((params.get('s') ?? '').split(',').filter(Boolean));
const has = (s: string): boolean => states.has(s);

const look = (seed: string, fur: number) => ({ ...otterLookFrom(seed), fur: OTTER_FURS[fur % OTTER_FURS.length].fur, belly: OTTER_FURS[fur % OTTER_FURS.length].belly });
const me: Person = { id: 'juniper', name: 'Juniper', color: MEMBER_COLORS[0].color, otter: look('juniper', 0) };
const wren: Person = { id: 'wren', name: 'Wren', color: MEMBER_COLORS[3].color, otter: look('wren', 2) };

function widget(Body: () => ReactNode): NonNullable<Feature['widget']> {
  return () => Promise.resolve({ default: Body });
}
function feature(f: Pick<Feature, 'id' | 'title' | 'icon' | 'category'> & Partial<Feature>): Feature {
  return { tagline: '', keywords: [], order: 100, status: 'ready', listed: true, needsPartner: false, group: null, load: widget(() => null), ...f } as Feature;
}
const checkin = { done: has('done') };
const features: Feature[] = [
  feature({
    id: 'pet-checkin', title: 'Shore check-in', icon: '🐚', category: 'cove', order: 10,
    todayItem: () => ({ id: 'checkin', label: 'Shore check-in', icon: '🐚', state: 'done', link: '/f/pet-checkin', order: 10 }),
    quickActions: [{ id: 'open', label: 'Check in', icon: '🐚', link: '/f/pet-checkin' }],
  }),
  feature({
    id: 'us-question', title: 'Tide question', icon: '💬', category: 'together',
    todayItem: () => ({ id: 'question', label: 'Tide question', icon: '💬', state: checkin.done ? 'done' : 'saved-for-partner', link: '/f/us-question', order: 20 }),
  }),
  feature({
    id: 'word-dive', title: 'Word dive', icon: '🔤', category: 'play',
    todayItem: () => ({ id: 'dive', label: 'Word dive for two', icon: '🔤', state: checkin.done ? 'done' : 'open', link: '/f/word-dive', order: 300 }),
    widget: widget(() => <p className="text-ink-2">Seven letters, one lagoon. Your best line so far is <b className="text-ink">DRIFTING</b>.</p>),
  }),
  feature({
    id: 'rpg-tides', title: 'The Sunken Bell', icon: '🗺️', category: 'adventure',
    todayItem: () => ({ id: 'bell', label: 'The Sunken Bell', icon: '🗺️', state: checkin.done ? 'done' : 'open', link: '/f/rpg-tides', order: 400 }),
    widget: widget(() => <Card>You two are camped at the lighthouse steps. The door is ajar.</Card>),
  }),
  feature({
    id: 'us-chat', title: 'Chat', icon: '💌', category: 'together', quickActions: [{ id: 'open', label: 'Chat', icon: '💌', link: '/f/us-chat' }],
    widget: widget(() => null),
  }),
  feature({
    id: 'us-lists', title: 'Lists', icon: '📝', category: 'together', quickActions: [{ id: 'add', label: 'Add to a list', icon: '📝', link: '/f/us-lists' }, { id: 'shop', label: 'Shopping', icon: '🧺', link: '/f/us-lists/shop' }],
    widget: widget(() => <ul className="list-disc pl-5 text-ink"><li>Oat milk</li><li>Tickets for the tram museum</li></ul>),
  }),
  feature({ id: 'arcade-pebbles', title: 'Pebble hop', icon: '🪨', category: 'play', widget: widget(() => <p className="text-ink-2">Three stones to the far bank.</p>) }),
  feature({ id: 'table-reef', title: 'Reef tiles', icon: '🪸', category: 'play', widget: widget(() => <p className="text-ink-2">A quiet board for two.</p>) }),
  feature({ id: 'pet-garden', title: 'Kelp garden', icon: '🌿', category: 'cove', widget: widget(() => <p className="text-ink-2">Two fronds came up overnight.</p>) }),
];

const nap = has('napping');
const day = '2026-06-10';
const hour = params.get('hour');
const shift = ((): number => {
  if (hour === null) return 0;
  const d = new Date();
  const at = new Date(d);
  at.setHours(Number(hour), 10, 0, 0);
  return at.getTime() - d.getTime();
})();

const mem = createMemoryPort(
  {
    me, partner: has('solo') ? null : wren, raft: 'The Driftwood Raft', nowShift: shift, day,
    online: !has('offline'), pending: has('offline') ? 3 : 0, partnerOnline: has('here'), partnerRoute: has('here') ? '/' : null,
    tucked: has('tucked'), pace: 'lots', ashore: has('ashore') ? { wren: { ashore: true, until: '2026-06-12' } } : has('me-ashore') ? { juniper: { ashore: true } } : {},
    paw: { complete: has('held'), live: false }, resting: false, bondIntroduced: !has('first'), waiting: has('quietday') ? 0 : 3, unread: 1,
    quietUntil: has('quiet') ? Date.now() + shift + 3_600_000 : null, hasFeed: true, features: has('empty') ? [] : features, search: params.get('q') ?? '', notices: [],
  },
  {
    BondRing: ({ size = 28 }) => (
      <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true"><circle cx={14} cy={14} r={11} fill="none" stroke="var(--oh-line)" strokeWidth={4} /><circle cx={14} cy={14} r={11} fill="none" stroke="var(--oh-pearl)" strokeWidth={4} strokeDasharray="42 70" strokeLinecap="round" transform="rotate(-90 14 14)" /></svg>
    ),
    WalletChip: ({ currency, onPress }) => <button type="button" onClick={onPress} className="min-h-11"><Currency kind={currency} amount={currency === 'shells' ? 148 : 6} size="sm" pill /></button>,
    WaitingTray: ({ max, plainOverflow }) => (
      <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pt-1">
        {['Your move in Reef tiles', 'Wren left you a note', 'A photo for the album'].slice(0, max).map((x) => <li key={x} className="shrink-0 rounded-pill border border-line bg-surface px-3.5 py-2.5 font-bold text-ink shadow-card">{x}</li>)}
        {plainOverflow && <li className="shrink-0 px-2 py-2.5 text-ink-2">and more in Bottle Post</li>}
      </ul>
    ),
    WakeFeed: ({ days }) => <ul className="flex flex-col gap-1.5 pt-1 text-ink">{['Hellos went back and forth across the water.', 'Juniper finished a round of Word dive.'].slice(0, days).map((x) => <li key={x}>{x}</li>)}</ul>,
    TideChart: () => (
      <div className="flex justify-between gap-1">{[2, 1, 2, 2, 0, 2, 1].map((n, i) => <span key={i} className={cx('size-7 rounded-pill border-2', n === 2 ? 'border-shell bg-shell' : n === 1 ? 'border-shell bg-shell-soft' : 'border-line')} />)}</div>
    ),
    TogetherDays: ({ size }) => <p className="text-center text-ink-2"><b className={cx('block font-display text-ink', size === 'lg' ? 'text-[3rem]' : 'text-[1.5rem]')}>41</b> Together Days</p>,
    PawHoldPad: ({ size = 96 }) => (
      <button type="button" aria-label="Hold paws" onPointerDown={() => mem.world.set((w) => ({ ...w, paw: { complete: false, live: true } }))} onPointerUp={() => mem.world.set((w) => ({ ...w, paw: { complete: true, live: false } }))}
        className="grid place-items-center rounded-pill bg-together-soft text-[2rem]" style={{ width: size, height: size }}>🐾</button>
    ),
  },
);
mem.port.toast = ({ title, icon }) => toast(title, { icon });
installPort(mem.port);
if (has('cove')) configureHome({ otterArt: coveArt }); // the otters of the Otter Kit, both still Fluffs

mem.put(COLL.me, me.id, {
  firstDay: has('first') ? day : '2026-05-01', lastOpenDay: day, ...(has('welcome') ? { welcomeDay: day } : {}), ...(has('asknap') ? {} : { napShare: true }),
  ...(has('tucked') ? { tuck: { day, reason: 'set-done' } } : {}),
});
mem.put(COLL.float, 'wren', { memberId: 'wren', veil: false, updatedAt: 1, ...(nap ? { nap: { on: true, until: Date.now() + 9e8 } } : {}) });
if (has('bottles')) mem.put(COLL.touchdays, `wren_${day}`, { from: 'wren', day, live: 0, bottled: 3, updatedAt: 1, seq: [{ i: '1', t: 'c' }, { i: '2', t: 'c' }, { i: '3', t: 'o' }] });

// the partner's phone answers while they are here
const send = mem.port.channel.send;
mem.port.channel.send = (msg) => {
  send(msg);
  if (msg.t === 'touch' && mem.world.get().partnerOnline) setTimeout(() => mem.receive({ t: 'ack', id: msg.id, from: 'wren' }), 220);
};

function Stagehand() {
  const w = mem.world.use();
  const [open, setOpen] = useState(false);
  const from = (touch: TouchId): void => mem.receive({ t: 'touch', id: mem.port.newId(), touch, from: 'wren', at: mem.port.now() });
  const flip = (patch: Partial<typeof w>): void => mem.world.set((x) => ({ ...x, ...patch }));
  const acts: [string, () => void][] = [
    ['Wren coos', () => from('coo')], ['Wren chuckles', () => from('chuckle')],
    [w.partnerOnline ? 'Wren leaves' : 'Wren arrives', () => flip({ partnerOnline: !w.partnerOnline, partnerRoute: w.partnerOnline ? null : '/' })],
    [w.online ? 'Lose signal' : 'Find signal', () => flip(w.online ? { online: false, pending: 2 } : { online: true, pending: 0 })],
    [w.tucked ? 'New day' : 'Basket full', () => flip(w.tucked ? { tucked: false, resting: false } : { resting: true })],
    ['Dark / light', () => { document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; }],
  ];
  return (
    <div className="fixed bottom-3 left-3 z-50 flex flex-col items-start gap-1.5">
      {open && acts.map(([label, run]) => <button key={label} type="button" onClick={run} className="min-h-11 rounded-pill border border-line-strong bg-surface-2 px-4 font-bold text-ink shadow-pop">{label}</button>)}
      <button type="button" onClick={() => setOpen(!open)} className="min-h-11 rounded-pill bg-ink px-4 font-bold text-bg shadow-pop">Stage</button>
    </div>
  );
}

const POSES: HomePose[] = ['float', 'wave', 'hug', 'cheer', 'paws-up', 'nap-blanket', 'sleep-kelp', 'hold-left', 'hold-right'];
function Poses() {
  const seasons: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
  return (
    <main className="min-h-dvh bg-bg p-4 text-ink">
      <div className="grid grid-cols-2 gap-3">
        {POSES.map((pose) => <figure key={pose} className="rounded-card bg-[#6fc3c9] p-3 text-center text-[#1c3432]"><PlainOtter memberId={pose === 'hold-right' ? 'wren' : 'juniper'} pose={pose} size={92} facing={pose === 'hold-right' ? 'left' : 'right'} /><figcaption>{pose}</figcaption></figure>)}
        <figure className="rounded-card bg-[#2b4a66] p-3 text-center text-white"><PlainOtter pose="float" outline size={92} facing="left" /><figcaption>outline</figcaption></figure>
        <figure className="rounded-card bg-[#6fc3c9] p-3 text-center text-[#1c3432]"><FloatRing size={92} color={wren.color} /><figcaption>ashore</figcaption></figure>
        {seasons.flatMap((season) => [6, 12, 18, 22].map((h) => {
          const tint = sceneTint(h, season);
          return <div key={`${season}${h}`} className="relative aspect-video overflow-hidden rounded-control"><SceneBack tint={tint} tucked={false} id={`${season}${h}`} /><SceneFront tint={tint} /></div>;
        }))}
      </div>
    </main>
  );
}

function Demo() {
  const [page, setPage] = useState(window.location.hash.slice(1) || 'float');
  useEffect(() => {
    const read = (): void => setPage(window.location.hash.slice(1) || 'float');
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  if (page === 'poses') return <Poses />;
  if (page === 'settings') return <main className="min-h-dvh bg-bg p-4"><HomeSettingsSection /></main>;
  return (
    <>
      <TouchHost />
      <HomeScreen />
      {!has('clean') && <Stagehand />}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Demo />
    <UiRoot />
  </StrictMode>,
);
