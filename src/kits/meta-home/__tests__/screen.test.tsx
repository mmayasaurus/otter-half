// @vitest-environment happy-dom
// The assembled Float on an in-memory platform: the state table of spec 4.1 and the acceptance list.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Feature } from '@/core/registry';
import { otterLookFrom } from '@/core/ui';
import { COLL } from '../config';
import { createMemoryPort } from '../dev/memoryPort';
import type { MemoryPort, World } from '../dev/memoryPort';
import { HomeScreen } from '../HomeScreen';
import { normalizeMe } from '../logic';
import { resetWelcome } from '../model/welcome';
import { installPort } from '../port';
import { TouchHost } from '../touch/TouchHost';
import type { HomeWiring, MeDoc, TouchDayDoc } from '../types';
import { configureHome, homeLinks, resetWiring } from '../wiring';

// happy-dom rejects a cancelled web animation with nobody listening; motion then animates in script instead
Reflect.deleteProperty(Element.prototype, 'animate');

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 }); // the whole screen, on a machine that may be busy

const DAY = '2026-06-10';
const me = { id: 'a', name: 'Juniper', color: '#e8674f', otter: otterLookFrom('a') };
const wren = { id: 'b', name: 'Wren', color: '#2f8f9d', otter: otterLookFrom('b') };

function feature(id: string, extra: Partial<Feature> = {}): Feature {
  return { id, title: id, icon: '🐚', tagline: '', category: 'cove', keywords: [], order: 1, status: 'ready', listed: true, needsPartner: false, group: null, load: async () => ({ default: () => null }), ...extra } as Feature;
}
const item = (id: string, order: number, state: 'open' | 'done' | 'saved-for-partner' = 'open') => () => ({ id, label: id, icon: '🐚', link: `/f/${id}`, order, state });
const daily = (state: 'open' | 'done' | 'saved-for-partner' = 'open'): Feature[] => [
  feature('one', { todayItem: item('one', 10, state) }),
  feature('two', { category: 'together', todayItem: item('two', 20, state) }),
  feature('three', { category: 'play', todayItem: item('three', 30, state) }),
  feature('four', { category: 'adventure', todayItem: item('four', 40, state) }),
];

let mem: MemoryPort;
let root: Root;
let host: HTMLElement;

async function mount(world: Partial<World> = {}, o: { me?: Partial<MeDoc>; wiring?: HomeWiring; before?(m: MemoryPort): void } = {}): Promise<void> {
  mem = createMemoryPort(
    {
      me, partner: wren, raft: 'Driftwood', nowShift: 0, day: DAY, online: true, pending: 0, partnerOnline: false, partnerRoute: null,
      tucked: false, pace: 'regular', ashore: {}, paw: { complete: false, live: false }, resting: false, bondIntroduced: true, waiting: 0,
      unread: 0, quietUntil: null, hasFeed: false, features: daily(), search: '', notices: [], ...world,
    },
    {
      BondRing: () => <i data-piece="ring" />, WalletChip: ({ currency }) => <i data-piece={currency} />, PawHoldPad: () => <i data-piece="paw" />,
      WaitingTray: ({ max, plainOverflow }) => <i data-piece="tray" data-max={max} data-plain={plainOverflow} />,
      WakeFeed: ({ days }) => <i data-piece="wake" data-days={days} />, TideChart: () => <i data-piece="tide" />, TogetherDays: () => <i data-piece="days" />,
    },
  );
  mem.put(COLL.me, 'a', { firstDay: '2026-05-01', lastOpenDay: DAY, napShare: false, ...o.me });
  if (o.wiring) configureHome(o.wiring);
  o.before?.(mem);
  installPort(mem.port);
  await act(async () => {
    root.render(<><TouchHost /><HomeScreen /></>);
  });
  await tick(50);
}
/** In small steps: React only runs effects (and so starts their timers) between acts. */
async function tick(ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 100) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(Math.min(left, 100));
    });
  }
}
const $ = (sel: string): HTMLElement | null => host.querySelector(sel) ?? document.body.querySelector(sel);
const text = (): string => document.body.textContent ?? '';
const byText = (label: string): HTMLElement => {
  const hit = [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label);
  if (!hit) throw new Error(`no button "${label}" in: ${text()}`);
  return hit;
};
const click = async (el: HTMLElement): Promise<void> => {
  await act(async () => el.click());
};
const myDoc = (): MeDoc => normalizeMe(mem.read<MeDoc>(COLL.me, 'a'));
const cardsShown = (): string[] => [...host.querySelectorAll<HTMLElement>('[data-card]')].filter((c) => !c.hidden).map((c) => c.dataset.card ?? '');

beforeEach(() => {
  vi.useFakeTimers();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  sessionStorage.clear();
  resetWiring();
  resetWelcome();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  await vi.advanceTimersByTimeAsync(5000);
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('what shows when (4.1)', () => {
  it('a normal day has its sections in the order of 3.4', async () => {
    await mount({ waiting: 2, hasFeed: true });
    const names = [...host.querySelectorAll('h2')].map((h) => h.textContent);
    expect(names).toEqual(['Little hellos', 'Paw Hold', 'Waiting for you', 'Today · pick any', 'Tide Chart', 'On deck', 'The Wake · today and yesterday', 'Quick dock']);
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect($('[data-piece=pearls]')).not.toBeNull();
    expect(host.querySelectorAll('[data-dock]')).toHaveLength(4);
    expect(host.querySelectorAll('[data-state]')).toHaveLength(4);
  });
  it('solo: outline, practice row, no Paw Hold, no Pearls, and nothing is written', async () => {
    await mount({ partner: null }, { wiring: { InviteSlot: () => <b data-invite="" /> } });
    expect($('[data-testid=otter-scene]')?.dataset.drawn).toBe('outline');
    expect(text()).toContain('Room for one more');
    expect(text()).toContain('Otter sounds');
    expect($('[data-invite]')).not.toBeNull();
    expect($('[data-piece=paw]')).toBeNull();
    expect($('[data-piece=pearls]')).toBeNull();
    await click(byText('Play a coo'));
    await tick(100);
    expect(mem.sent.notices).toEqual([]);
    expect(mem.sent.msgs).toEqual([]);
    expect(mem.log.filter((l) => !l.startsWith('read'))).toEqual([]);
    expect(mem.port.db.list(COLL.touchdays)).toEqual([]);
    await click($('[data-testid=partner-otter]')!);
    expect(mem.sent.paths).toContain('/welcome/invite');
  });
  it('solo without an invite from another kit: a plain button', async () => {
    await mount({ partner: null });
    await click(byText('Invite your person'));
    expect(mem.sent.paths).toEqual(['/welcome/invite']);
  });
  it('blocks of other kits: cards first in On deck, the bottom slot right above the dock', async () => {
    await mount({ features: [feature('w', { widget: async () => ({ default: () => <p>a widget</p> }) })] }, {
      before: (m) => Object.assign(m.port.ui, { Blocks: ({ slot }: { slot: string }) => <b data-slot={slot}>{slot}</b>, useBlockKits: () => [] }),
    });
    await tick(100);
    const order = [...host.querySelectorAll<HTMLElement>('[data-slot], [data-card], [data-dock]')].map((e) => e.dataset.slot ?? e.dataset.card ?? 'dock');
    expect(order).toEqual(['home.top', 'home.cards', 'widget:w', 'home.bottom', 'dock', 'dock', 'dock', 'dock']);
  });
  it('links fall back to the built-in screens when their owner is not in the build', async () => {
    await mount({ partner: null }, { before: (m) => Object.assign(m.port, { hasScreen: () => false }) });
    expect(homeLinks()).toMatchObject({ invite: '/invite', wake: '/activity', hub: '/play', purse: null, cove: '/cove' });
  });
  it('first day: three chips, no Tide Chart, no ring, one coach line at a time', async () => {
    await mount({ bondIntroduced: false, pace: 'lots' }, { me: { firstDay: null } });
    expect(myDoc().firstDay).toBe(DAY);
    expect(host.querySelectorAll('[data-state]')).toHaveLength(3);
    expect($('[data-piece=tide]')).toBeNull();
    expect($('[data-piece=ring]')).toBeNull();
    const coach = (): string[] => [...host.querySelectorAll('[data-testid^=coach-]')].map((e) => (e as HTMLElement).dataset.testid ?? '');
    expect(coach()).toEqual(['coach-otters']);
    await click(byText('Got it'));
    expect(coach()).toEqual(['coach-touch']);
    await click(byText('Send a chirp to Wren'));
    expect(coach()).toEqual(['coach-today']);
    await click(byText('Got it'));
    expect(coach()).toEqual([]);
  });
  it('the bottle has a dot and never a number', async () => {
    await mount({ unread: 12 });
    expect($('[data-testid=bottle-dot]')).not.toBeNull();
    expect($('header')?.textContent).not.toMatch(/\d/);
  });
});

describe('welcome back (4.14)', () => {
  it('an app left open notes each new day, so an absence is measured from the last one', async () => {
    await mount({}, { me: { lastOpenDay: DAY } });
    await act(async () => mem.world.set((w) => ({ ...w, day: '2026-06-11' })));
    await tick(100);
    expect(myDoc().lastOpenDay).toBe('2026-06-11');
    expect(myDoc().welcomeDay).toBeNull();
  });
  it('an empty cache without signal is not taken for a first day', async () => {
    await mount({ online: false }, { me: { lastOpenDay: null } });
    expect(myDoc().lastOpenDay).toBeNull();
    await act(async () => {
      mem.put(COLL.me, 'a', { lastOpenDay: '2026-05-01' });
      mem.world.set((w) => ({ ...w, online: true }));
    });
    await tick(100);
    expect(myDoc().welcomeDay).toBe(DAY);
    expect(myDoc().lastOpenDay).toBe(DAY);
  });
  it('a gap of three days shows the plain card; closing it brings the usual Float back', async () => {
    await mount({ waiting: 5, hasFeed: true }, { me: { lastOpenDay: '2026-06-07' } });
    expect($('[data-testid=welcome-fallback]')).not.toBeNull();
    expect($('[data-piece=tray]')?.dataset).toMatchObject({ max: '3', plain: 'true' });
    expect($('[data-piece=wake]')?.dataset.days).toBe('1');
    expect(myDoc().lastOpenDay).toBe(DAY);
    await click(byText('Got it'));
    expect($('[data-testid=welcome-fallback]')).toBeNull();
    expect($('[data-piece=wake]')?.dataset.days).toBe('2');
  });
  it('is still there when the app is opened again the same day, until it is closed', async () => {
    await mount({}, { me: { lastOpenDay: DAY, welcomeDay: DAY } });
    expect($('[data-testid=welcome-fallback]')).not.toBeNull();
    await click(byText('Got it'));
    expect(myDoc().welcomeDay).toBeNull();
    await act(async () => root.render(null));
    resetWelcome();
    await mount({}, { me: { lastOpenDay: '2026-06-09', welcomeDay: '2026-06-09' } });
    expect($('[data-testid=welcome-fallback]')).toBeNull();
    expect(myDoc()).toMatchObject({ lastOpenDay: DAY, welcomeDay: null });
  });
  it('a welcome moment that breaks leaves the Float standing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await mount({}, { wiring: { useWelcomeBack: () => ({ render: () => { throw new Error('boom'); } }) } });
    expect($('[data-testid=float]')).not.toBeNull();
    expect(text()).toContain('Little hellos');
  });
  it('two days away is nothing to mention', async () => {
    await mount({}, { me: { lastOpenDay: '2026-06-08' } });
    expect(myDoc().welcomeDay).toBeNull();
  });
  it('a wired moment is the only authority', async () => {
    await mount({}, { me: { lastOpenDay: '2026-05-01' }, wiring: { useWelcomeBack: () => ({ render: () => <b data-gift="" /> }) } });
    expect($('[data-gift]')).not.toBeNull();
    expect($('[data-testid=welcome-fallback]')).toBeNull();
  });
});

describe('all tucked in (4.8)', () => {
  it('finishing the set tucks in after two calm seconds', async () => {
    await mount({ features: daily('done') });
    await tick(1500);
    expect(mem.world.get().tucked).toBe(false);
    await tick(1600);
    expect(mem.log).toContain('tuck:set-done');
    expect(myDoc().tuck).toEqual({ day: DAY, reason: 'set-done' });
    expect($('[data-testid=tucked-strip]')).not.toBeNull();
    expect($('[data-testid=float]')?.dataset.tucked).toBe('true');
    expect(host.querySelectorAll('[data-state]')).toHaveLength(0);
    await click(byText("Show today's set"));
    expect(host.querySelectorAll('[data-state=done]')).toHaveLength(4);
    await click(byText('Lights up'));
    expect($('[data-testid=float]')?.dataset.tucked).toBeUndefined();
    expect(mem.world.get().tucked).toBe(true);
  });
  it('a set that is only briefly complete does not', async () => {
    await mount({ features: daily('done') });
    await tick(1500);
    await act(async () => mem.world.set((w) => ({ ...w, features: daily('open') })));
    await tick(5000);
    expect(mem.world.get().tucked).toBe(false);
  });
  it('a full basket does too, with its own words', async () => {
    await mount({ resting: true });
    await tick(3200);
    expect(mem.log).toContain('tuck:ceiling');
  });
  it('by choice: asks about the nap once, then tucks in at once', async () => {
    await mount({}, { me: { napShare: null } });
    await click(byText("That's me for today"));
    await tick(400);
    expect(text()).toContain('Show Wren a napping otter when you rest?');
    expect(mem.world.get().tucked).toBe(false);
    await click(byText('Yes'));
    await tick(400);
    expect(mem.log).toContain('tuck:manual');
    expect(myDoc()).toMatchObject({ napShare: true, tuck: { reason: 'chosen' } });
    expect(mem.read<{ nap: { on: boolean } }>(COLL.float, 'a')?.nap?.on).toBe(true);
  });
  it('keeps the nap to myself when I said so', async () => {
    await mount();
    await click(byText("That's me for today"));
    await tick(100);
    expect(mem.world.get().tucked).toBe(true);
    expect(mem.read<{ nap?: unknown }>(COLL.float, 'a')?.nap).toBeUndefined();
  });
});

describe('touches', () => {
  it('live: sent, landed, no bottle', async () => {
    await mount({ partnerOnline: true });
    await click(byText('Send a coo to Wren'));
    const msg = mem.sent.msgs[0];
    expect(msg).toMatchObject({ t: 'touch', touch: 'coo', from: 'a' });
    await act(async () => mem.receive({ t: 'ack', id: msg.id, from: 'b' }));
    expect(text()).toContain('Landed');
    expect(mem.sent.notices).toEqual([]);
    expect(mem.port.db.list<TouchDayDoc>(COLL.touchdays)[0]?.data).toMatchObject({ live: 1 });
    expect(mem.port.db.list<TouchDayDoc>(COLL.touchdays)[0]?.data.bottled).toBeUndefined();
  });
  it('away: a bottle and one notice, rewards once a day', async () => {
    await mount();
    await click(byText('Send a chirp to Wren'));
    await tick(800);
    await click(byText('Send a whistle to Wren'));
    await tick(50);
    expect(mem.sent.notices).toHaveLength(2);
    expect(mem.sent.notices[0].tag).toBe(mem.sent.notices[1].tag);
    expect(mem.read<TouchDayDoc>(COLL.touchdays, `a_${DAY}`)).toMatchObject({ bottled: 2, seq: [{ t: 'c' }, { t: 'w' }] });
    expect(mem.log.filter((l) => l.startsWith('grant:'))).toHaveLength(2);
    expect(mem.log.filter((l) => l === 'stamp')).toHaveLength(1);
  });
  it('an answer counts once a day', async () => {
    await mount({}, { before: (m) => m.put(COLL.touchdays, `b_${DAY}`, { from: 'b', day: DAY, live: 1, bottled: 0, updatedAt: 1, seq: [] }) });
    await click(byText('Send a chirp to Wren'));
    await tick(800);
    await click(byText('Send a coo to Wren'));
    await tick(100);
    expect(mem.log.filter((l) => l.startsWith('stat:'))).toEqual(['stat:sent', 'stat:answered', 'stat:sent']);
  });
  it('bottles replay once, then their notice is read; the sender sees nothing change', async () => {
    const seq = [{ i: '1', t: 'c' as const }, { i: '2', t: 'c' as const }, { i: '3', t: 'o' as const }];
    await mount({ notices: [{ id: 'n1', tag: `meta-home.touch:b:${DAY}`, moduleId: 'meta-home', unread: true }] }, {
      before: (m) => m.put(COLL.touchdays, `b_${DAY}`, { from: 'b', day: DAY, live: 0, bottled: 3, updatedAt: 1, seq }),
    });
    await tick(700);
    expect(text()).toContain('2 chirps and a coo from Wren');
    await tick(2500);
    expect(myDoc().touchCursor).toBe('3');
    expect(mem.log).toContain('read:n1');
    expect(mem.read<TouchDayDoc>(COLL.touchdays, `b_${DAY}`)).toEqual({ from: 'b', day: DAY, live: 0, bottled: 3, updatedAt: 1, seq });
    await tick(4000);
    expect(text()).not.toContain('from Wren');
  });
  it('a touch heard live and bottled all the same is passed, also when I heard it on another screen', async () => {
    await mount({ partnerOnline: true });
    await act(async () => mem.receive({ t: 'touch', id: '5-live', touch: 'coo', from: 'b', at: mem.port.now() }));
    await tick(3000);
    expect(myDoc().touchCursor).toBeNull();
    await act(async () => mem.put(COLL.touchdays, `b_${DAY}`, { from: 'b', day: DAY, live: 0, bottled: 1, updatedAt: 1, seq: [{ i: '5-live', t: 'o' }] }));
    await tick(100);
    expect(myDoc().touchCursor).toBe('5-live');
    expect(JSON.parse(localStorage.getItem('meta-home.played') ?? '[]')).toContain('5-live');
  });
  it('a live touch elsewhere in the app is a toast; on the Float it is a caption', async () => {
    await mount();
    const now = mem.port.now();
    await act(async () => mem.receive({ t: 'touch', id: 'x1', touch: 'coo', from: 'b', at: now }));
    expect(mem.sent.msgs).toContainEqual({ t: 'ack', id: 'x1', from: 'a' });
    expect(mem.sent.toasts).toEqual([]);
    expect($('[data-testid=touch-caption]')?.textContent).toMatch(/cooed|coo from/);
    await act(async () => root.render(<TouchHost />));
    await act(async () => mem.receive({ t: 'touch', id: 'x2', touch: 'chirp', from: 'b', at: now }));
    expect(mem.sent.toasts).toHaveLength(1);
  });
  it('the private presence level veils me; an unknown one leaves things as they were', async () => {
    await mount({}, { wiring: { usePresenceShared: () => null } });
    expect(mem.read(COLL.float, 'a')).toBeUndefined();
    await act(async () => root.render(null));
    resetWiring();
    await mount({}, { wiring: { usePresenceShared: () => false } });
    expect(mem.read<{ veil: boolean; nap: unknown }>(COLL.float, 'a')).toMatchObject({ veil: true, nap: { on: true } });
  });
  it('a quiet tide hears nothing and says so to nobody but my float doc', async () => {
    await mount({ quietUntil: Date.now() + 3_600_000 });
    expect(mem.read<{ veil: boolean }>(COLL.float, 'a')?.veil).toBe(true);
    await act(async () => mem.receive({ t: 'touch', id: 'y1', touch: 'coo', from: 'b', at: mem.port.now() }));
    expect(mem.sent.msgs).toEqual([]);
  });
});

describe('cards, dock, address', () => {
  const Body = ({ children }: { children: string }) => <p>{children}</p>;
  const wide = (n: number): Feature[] => Array.from({ length: n }, (_, i) => feature(`card-${i}`, { widget: async () => ({ default: () => <Body>{`body ${i}`}</Body> }) }));

  it('four, then four more; an empty or broken widget leaves no gap', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await mount({
      features: [
        ...wide(9),
        feature('blank', { widget: async () => ({ default: () => null }) }),
        feature('bang', { widget: async () => ({ default: () => { throw new Error('boom'); } }) }),
      ],
    });
    await tick(100);
    expect(cardsShown()).toHaveLength(4);
    await click(byText('Show 4 more'));
    expect(cardsShown()).toHaveLength(8);
    expect(cardsShown()).not.toContain('widget:blank');
    expect(cardsShown()).not.toContain('widget:bang');
  });
  it('past twelve widgets, unread and recently opened ones still get their turn', async () => {
    await mount({
      features: wide(16), recent: ['card-14'],
      notices: [{ id: 'n1', tag: 'x', moduleId: 'card-13', unread: true }],
    });
    await tick(100);
    const mounted = [...document.querySelectorAll('[data-card]')].map((x) => x.getAttribute('data-card'));
    expect(mounted).toHaveLength(12);
    expect(mounted).toEqual(expect.arrayContaining(['widget:card-13', 'widget:card-14', 'widget:card-0', 'widget:card-9']));
    expect(mounted).not.toContain('widget:card-10');
  });
  it('a touch, its answer and my notes do not draw the widgets again', async () => {
    let draws = 0;
    const Counted = () => {
      draws += 1;
      return <p>counted</p>;
    };
    await mount({ partnerOnline: true, features: [feature('counted', { widget: async () => ({ default: Counted }) }), ...wide(2)] });
    await tick(2500);
    expect(cardsShown()).toContain('widget:counted');
    const before = draws;
    await click(byText('Send a coo to Wren'));
    await act(async () => mem.receive({ t: 'ack', id: mem.sent.msgs[0].id, from: 'b' }));
    expect(text()).toContain('Landed');
    await act(async () => mem.receive({ t: 'touch', id: 'z1', touch: 'chirp', from: 'b', at: mem.port.now() }));
    await act(async () => mem.world.set((w) => ({ ...w, pending: 2 })));
    await tick(5000);
    expect(draws).toBe(before);
    expect(myDoc().coach).toEqual({}); // not my first day: a touch writes no coach note
  });
  it('tucking a card away is private and lasting', async () => {
    await mount({ features: wide(2) });
    await tick(100);
    const [first] = cardsShown();
    await click($(`[data-card="${first}"] [aria-label="Tuck this card away"]`)!);
    await tick(600);
    expect(cardsShown()).not.toContain(first);
    expect(myDoc().dismissed).toEqual({ [first]: DAY });
  });
  it('a system card whose render throws takes away only itself', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await mount({ features: [] }, {
      wiring: { systemCards: [() => ({ id: 'bang', priority: 90, render: () => { throw new Error('boom'); } }), () => ({ id: 'crate', priority: 85, render: () => <p>A crate</p> })] },
    });
    await tick(100);
    expect(cardsShown()).toEqual(['crate']);
    expect($('[data-testid=otter-scene]')).not.toBeNull();
  });
  it('a system card hook that throws removes only that card', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await mount({ features: [] }, {
      wiring: { systemCards: [() => { throw new Error('boom'); }, () => ({ id: 'crate', priority: 85, dismissible: false, render: () => <p>A crate</p> })] },
    });
    await tick(100);
    expect(cardsShown()).toEqual(['crate']);
    expect(host.querySelector('[data-card=crate] [aria-label="Tuck this card away"]')).toBeNull();
  });
  it('the dock keeps four when a module is gone', async () => {
    await mount({ features: [] }, { me: { dock: ['gone:x', 'meta:logbook'] } });
    expect([...host.querySelectorAll<HTMLElement>('[data-dock]')].map((d) => d.dataset.dock)).toEqual(['meta:logbook', 'meta:play', 'meta:inbox', 'meta:hub']);
  });
  it('the dock can be edited only once my own dock is known', async () => {
    const mine = ['meta:logbook', 'meta:purse', 'meta:hub', 'meta:inbox'];
    let arrive = (): void => undefined;
    await mount({ features: [], search: 'dock=edit' }, {
      before: (m) => {
        m.put(COLL.me, 'a', { firstDay: '2026-05-01', lastOpenDay: DAY });
        const loaded = new Promise<void>((resolve) => {
          arrive = () => {
            m.put(COLL.me, 'a', { firstDay: '2026-05-01', lastOpenDay: DAY, dock: mine });
            resolve();
          };
        });
        m.port.db.load = () => loaded;
      },
    });
    await tick(400);
    expect($('[data-testid=dock-waiting]')).not.toBeNull();
    expect(document.querySelectorAll('[role=checkbox]')).toHaveLength(0);
    await act(async () => arrive());
    await tick(100);
    expect(document.querySelectorAll('[role=checkbox][aria-checked=true]')).toHaveLength(4);
    await click(byText('Move Logbook down'));
    expect(myDoc().dock).toEqual(['meta:purse', 'meta:logbook', 'meta:hub', 'meta:inbox']);
  });
  it('My day says until when a quiet tide runs', async () => {
    await mount({ search: 'myday=1' });
    await tick(400);
    expect(text()).toContain('Nobody is told');
    await act(async () => mem.world.set((w) => ({ ...w, quietUntil: Date.now() + 3_600_000 })));
    await tick(100);
    expect(text()).toMatch(/On until .*\d/);
    expect(text()).not.toContain('Nobody is told');
  });
  it('the chip speaks of lost signal only to a phone that lost it', async () => {
    await mount({ pending: 1 });
    const chip = (): string | undefined => $('[data-testid=at-sea]')?.textContent ?? undefined;
    await tick(5000);
    expect(chip()).toBeUndefined();
    await tick(1500);
    expect(chip()).toBe('Still sending 1');
    await act(async () => mem.world.set((w) => ({ ...w, pending: 0 })));
    await tick(3000);
    expect(chip()).toBeUndefined();
    await act(async () => mem.world.set((w) => ({ ...w, online: false, pending: 2 })));
    await tick(1000);
    expect(chip()).toBeUndefined();
    await tick(1500);
    expect(chip()).toMatch(/^At sea/);
    await act(async () => mem.world.set((w) => ({ ...w, online: true })));
    expect(chip()).toBe('Back in signal · sending 2');
  });
  it('acts on the address once and cleans it', async () => {
    await mount({ search: 'wheel=1&keep=2' });
    await tick(400);
    expect(text()).toContain('Send a little hello');
    expect(mem.sent.paths).toEqual(['/?keep=2']);
  });
});
