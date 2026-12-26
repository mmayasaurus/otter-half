// @vitest-environment happy-dom
// The real screens over the real kits and services, on a Raft in memory (testing/raft.ts).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('./testing/raft'));

import { go } from '@/core/nav';
import { UiRoot, toast } from '@/core/ui';
import { grantItem } from '@/kits/pet-goods-kit';
import App from './App';
import { S } from './content/strings';
import type { Placement } from './types';
import { db, hold, idOf, raft, reset, setOnline } from './testing/raft';

const NOON = new Date(2027, 0, 14, 12).getTime();
const HOLT = '/f/pet-holt';
let root: Root;
let host: HTMLElement;

vi.setConfig({ testTimeout: 60_000 });
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
Reflect.deleteProperty(Element.prototype, 'animate');
// happy-dom has no layout: every box is a phone wide, which is all the rooms need to draw themselves
Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 390 });
Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 480 });

const settle = (ms = 40) => act(async () => { await new Promise((done) => setTimeout(done, ms)); });
async function open(path: string, who?: 0 | 1): Promise<void> {
  await act(async () => { root.unmount(); });
  await settle(80); // the visit ends a moment after the screen has gone
  if (who !== undefined) hold(who);
  root = createRoot(host);
  go(path);
  await act(async () => { root.render(<><App /><UiRoot /></>); });
  await settle();
}
const all = <T extends Element>(selector: string) => [...document.querySelectorAll<T>(selector)];
const text = () => document.body.textContent ?? '';
const label = (el: Element) => el.getAttribute('aria-label') ?? el.textContent ?? '';
async function press(el: Element | undefined | null, what: string, ms?: number): Promise<void> {
  if (!el) throw new Error(`nothing to press for ${what}; there is: ${all('button').map(label).join(' | ')}`);
  await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
  await settle(ms);
}
const tap = (name: string | RegExp, ms?: number) => press(all('button, [role="menuitem"]').filter((b) => (typeof name === 'string' ? label(b) === name : name.test(label(b)))).at(-1), String(name), ms);
const tile = (id: string) => press(all(`[data-tile="${id}"]`)[0], `tile ${id}`);
const piece = (id: string) => press(all(`[data-piece="${id}"]`)[0], `piece ${id}`);
const where = (id: string): Placement | undefined => db.get('pet-holt.placements', id)?.data;
const shown = () => all('[data-piece]').length;
const owned = (owner: string) => db.list('pet-goods-kit.owned').filter((d) => d.data.owner === owner && d.data.via === 'starter' && String(d.data.key).startsWith('pet-holt:')) as { id: string; data: { itemId: string; inUse?: string | null } }[];
const feed = () => db.list(`core.activity.${new Date(NOON).toISOString().slice(0, 7)}`).filter((d) => d.data.feature === 'pet-holt').map((d) => d.data.text as string);

/** my crate opened, everything in the drawer */
async function moveIn(kind: 'mine' | 'raft' = 'mine'): Promise<string[]> {
  await open(HOLT);
  await press(all(`[data-crate="${kind}"]`)[0], `${kind} crate`, 120);
  await tap(S.crate.arrange);
  return owned(kind === 'mine' ? idOf(raft.who) : 'raft').map((o) => o.id);
}

/** two floor pieces of the Raft's, waiting in the chest */
async function twoStools(): Promise<[string, string]> {
  const give = async (item: string) => (await grantItem(item, { to: 'raft', via: 'market', key: `t:${item}`, quiet: true })).id;
  return [await give('decor-well-chewed-stool'), await give('decor-holdfast-stool')];
}

beforeEach(() => {
  localStorage.clear();
  reset(NOON);
  vi.useFakeTimers({ now: NOON, toFake: ['Date'] });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  await settle(80);
  // toasts outlive a screen: none may stand in for one of the next test
  for (const key of ['pet-holt', 'pet-holt-away', 'pet-holt-show', 'pet-holt-hop']) toast('-', { key })();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('crates', () => {
  it('shows what was in it, hands over three things once, and leads to the drawer', async () => {
    await open(HOLT);
    expect(all('[data-crate]')).toHaveLength(2);
    await press(all('[data-crate="mine"]')[0], 'crate', 120);
    expect(text()).toContain('For the nook: ');
    expect(owned(idOf(0))).toHaveLength(3);
    await tap(S.crate.arrange);
    expect(all('[data-testid="drawer"]')).toHaveLength(1);
    for (const o of owned(idOf(0))) expect(all(`[data-tile="${o.id}"]`)).toHaveLength(1);
    await open(HOLT);
    expect(all('[data-crate]').map((c) => c.getAttribute('data-crate'))).toEqual(['raft']);
  });
  it('opened by the partner a moment earlier: the same three things', async () => {
    await open(HOLT);
    raft.rival = () => { void db.set('pet-holt.builds', 'crate-raft', { kind: 'crate', openedBy: idOf(1), openedAt: NOON, items: ['decor-shell-chimes'], granted: true }); };
    await press(all('[data-crate="raft"]')[0], 'crate', 120);
    expect(text()).toContain('Shell Chimes');
    expect(owned('raft')).toHaveLength(0);
  });
  it('finishes a hand-over that was cut off', async () => {
    const items = ['decor-shell-chimes', 'decor-fog-bell'];
    await db.set('pet-holt.builds', `crate-${idOf(0)}`, { kind: 'crate', openedBy: idOf(0), openedAt: NOON, items });
    await open(HOLT);
    await settle(80);
    expect(owned(idOf(0)).map((o) => o.data.itemId).sort()).toEqual([...items].sort());
    expect(db.get('pet-holt.builds', `crate-${idOf(0)}`)?.data.granted).toBe(true);
  });
  it('waits for a signal', async () => {
    await open(HOLT);
    await act(async () => { setOnline(false); });
    await press(all('[data-crate="mine"]')[0], 'crate');
    expect(text()).toContain(S.crate.needsSignal);
    expect(owned(idOf(0))).toHaveLength(0);
  });
});

describe('arranging without a drag', () => {
  it('places, turns, moves and puts away; Undo is not an arrival', async () => {
    const ids = await moveIn();
    for (const id of ids) { await tile(id); await tap(S.placeForMe); }
    expect(shown()).toBe(3);
    const floor = ids.find((id) => where(id)?.zone === 'floor')!;
    await piece(floor);
    await tap(S.bar.flip);
    expect(where(floor)).toMatchObject({ flip: true, room: 'nook', nookOf: idOf(0) });
    const { x } = where(floor)!;
    await tap(x! > 2 ? S.bar.left : S.bar.right);
    expect(where(floor)!.x).not.toBe(x);
    const before = where(floor)!;
    expect(owned(idOf(0)).find((o) => o.id === floor)?.data.inUse).toBe('holt');
    raft.time += 5000;
    await tap(S.bar.away);
    expect(shown()).toBe(2);
    expect(owned(idOf(0)).find((o) => o.id === floor)?.data.inUse ?? null).toBeNull();
    await tap(S.undo);
    expect(where(floor)).toMatchObject({ room: 'nook', x: before.x, arrived: before.arrived });
  });
  it('ends with one feed line for the commons, one reward and an offer to show it', async () => {
    const ids = await moveIn('raft');
    for (const id of ids) { await tile(id); await tap(S.placeForMe); }
    expect(ids.map((id) => where(id)?.room)).toEqual(['commons', 'commons', 'commons']);
    await tap('Done', 80);
    expect(feed()).toEqual([S.feed.many(3)]);
    expect(text()).toContain(S.show.button('Sasha'));
    await open(`${HOLT}/room/commons?edit=1`);
    await tap('Done', 80);
    expect(feed()).toHaveLength(1);
  });
  it('does it all from the list', async () => {
    const [id] = await moveIn();
    await tile(id!);
    await tap(S.placeForMe);
    await tap('Done');
    await tap(S.footer.list);
    await tap(/^What to do with/, 80);
    await tap(S.bar.away, 80);
    expect(where(id!)?.room).toBe('stowed');
    await tap(S.list.add);
    await tap(new RegExp(`^${S.placeForMe}: `));
    expect(shown()).toBe(1);
  });
});

describe('two of us', () => {
  it('sees flags on what arrived while away, once, and never on my own', async () => {
    await open(HOLT, 1);
    await open('/', 0);
    raft.time += 600_000;
    const ids = await moveIn('raft');
    for (const id of ids.slice(0, 2)) { await tile(id); await tap(S.placeForMe); }
    await open(HOLT);
    expect(all('[data-testid="paw-flag"]')).toHaveLength(0);
    raft.time += 600_000;
    await open(HOLT, 1);
    expect(all('[data-testid="paw-flag"]')).toHaveLength(2);
    await tap(S.footer.commons);
    await piece(ids[0]!);
    expect(text()).toMatch(/put this here/);
    expect(all('[data-testid="paw-flag"]')).toHaveLength(1);
    raft.time += 600_000;
    await open(HOLT);
    expect(all('[data-testid="paw-flag"]')).toHaveLength(0);
  });
  it('gives a shared piece to whoever was first and says so', async () => {
    const [id] = await moveIn('raft');
    await tile(id!);
    raft.lag = 60;
    raft.rival = () => { void db.set('pet-holt.placements', id!, { itemId: 'x', room: 'chest', moved: { by: idOf(1), at: NOON, kind: 'away' } }); };
    await tap(S.placeForMe, 120);
    expect(text()).toContain(S.conflictFirst('Sasha'));
    expect(where(id!)?.moved.by).toBe(idOf(1));
  });
  it('lets go of a piece in my paws that my partner has just placed', async () => {
    const [id] = await twoStools();
    const spot = { room: 'commons', zone: 'floor', x: 5, depth: 0 };
    await open(`${HOLT}/room/commons?edit=1`);
    await tile(id);
    expect(all('[data-testid="paw-bar"]')).toHaveLength(1);
    expect(text()).not.toContain(S.conflictFirst('Sasha'));
    await act(async () => { await db.set('pet-holt.placements', id, { itemId: 'decor-well-chewed-stool', ...spot, moved: { by: idOf(1), at: NOON, kind: 'place' }, arrived: { by: idOf(1), at: NOON } }); });
    await settle();
    expect(all('[data-testid="paw-bar"]')).toHaveLength(0);
    expect(text()).toContain(S.conflictFirst('Sasha'));
    expect(where(id)).toMatchObject(spot);
  });
  it('gives up waiting after six seconds and shows the piece where it was', async () => {
    const [id] = await moveIn('raft');
    await tile(id!);
    raft.lag = 6700;
    await tap(S.placeForMe, 100);
    expect(shown()).toBe(1);
    await settle(6100);
    expect(text()).toContain(S.slow);
    expect(shown()).toBe(0);
    await settle(900); // the answer came after all
    expect(shown()).toBe(1);
  });
  it('offers to put back what my partner moved, but not what I moved', async () => {
    const [id] = await moveIn('raft');
    await tile(id!);
    await tap(S.placeForMe);
    const spot = where(id!)!;
    await piece(id!);
    expect(text()).not.toContain(S.bar.putBack);
    raft.time += 1000;
    await open(`${HOLT}/room/commons?edit=1`, 1);
    await piece(id!);
    await tap(S.bar.away);
    raft.time += 1000;
    await open(`${HOLT}/room/commons?edit=1`, 0);
    await tile(id!);
    await tap(S.bar.putBack);
    expect(where(id!)).toMatchObject({ room: 'commons', zone: spot.zone, x: spot.x });
    await piece(id!);
    expect(text()).not.toContain(S.bar.putBack);
  });
  it('moves the later of two things on one spot aside and says so', async () => {
    const [p, q] = await twoStools();
    const spot = { room: 'commons', zone: 'floor', x: 5, depth: 0 };
    await db.set('pet-holt.placements', p, { itemId: 'decor-well-chewed-stool', ...spot, moved: { by: idOf(1), at: NOON - 9000, kind: 'place' } });
    await db.set('pet-holt.placements', q, { itemId: 'decor-holdfast-stool', ...spot, moved: { by: idOf(0), at: NOON - 3000, kind: 'place' } });
    await open(`${HOLT}/room/commons`);
    await settle(80);
    expect(text()).toMatch(/hopped aside/);
    expect(where(p)).toMatchObject(spot);
    expect(where(q)).toMatchObject({ room: 'commons', zone: 'floor' });
    expect([where(q)!.x, where(q)!.depth]).not.toEqual([5, 0]);
  });
  it('may look at the other nook but not arrange it', async () => {
    await open(`${HOLT}/room/theirs?edit=1`);
    expect(all('[data-testid="drawer"]')).toHaveLength(0);
    expect(text()).toMatch(/to arrange\./);
  });
  it('takes turns with plans', async () => {
    const ids = await moveIn('raft');
    for (const id of ids) { await tile(id); await tap(S.placeForMe); }
    const saved = ids.map(where);
    await open(`${HOLT}/plans/commons`);
    await tap(S.plans.save, 80);
    await press(all('[role="dialog"] button, [role="alertdialog"] button').at(-1), 'the dialog', 80);
    expect(all('[data-plan]')).toHaveLength(1);
    await open(`${HOLT}/room/commons?edit=1`, 1);
    await piece(ids[0]!);
    await tap(S.bar.away);
    await open(`${HOLT}/plans/commons`);
    await tap(/^Put this up: /, 80);
    await tap(S.plans.putUp, 120);
    expect(ids.map(where).map((p) => [p?.room, p?.x])).toEqual(saved.map((p) => [p?.room, p?.x]));
    await open(`${HOLT}/plans/commons`);
    expect(all('[data-plan]')).toHaveLength(2);
  });
});

describe('alone, at sea and lost', () => {
  it('opens every screen without a partner', async () => {
    reset(NOON, false);
    for (const path of ['', '/room/mine', '/room/theirs', '/room/commons', '/room/mine?edit=1', '/plans/mine']) {
      await open(`${HOLT}${path}`);
      expect(text().length).toBeGreaterThan(20);
    }
    await open(HOLT);
    expect(text()).toContain(S.spareChalk);
  });
  it('moves my own things at sea and leaves the shared ones', async () => {
    const [mine] = await moveIn();
    const [ours] = await moveIn('raft');
    await tile(ours!);
    await tap(S.placeForMe);
    await act(async () => { setOnline(false); });
    await piece(ours!);
    await tap(S.bar.away);
    expect(text()).toContain(S.offlineCommons);
    expect(where(ours!)?.room).toBe('commons');
    await open(`${HOLT}/room/mine?edit=1`);
    await tile(mine!);
    await tap(S.placeForMe);
    expect(where(mine!)?.room).toBe('nook');
  });
  it('follows a link to a new thing, and says so when it has gone', async () => {
    const [mine] = await moveIn();
    await open(`${HOLT}?place=${mine}`);
    expect(all('[data-testid="paw-bar"]')).toHaveLength(1);
    expect(location.pathname + location.search).toBe(`${HOLT}/room/mine?edit=1`);
    await open(`${HOLT}?item=nothing-like-it`);
    expect(location.pathname + location.search).toBe(HOLT);
    expect(text()).toContain('not in the den any more');
  });
});
