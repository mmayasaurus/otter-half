import { describe, expect, it } from 'vitest';
import { CATALOG } from '../catalog';
import { askLists, askState, isAnswered, nextAskChange } from '../logic/askRules';
import { affordable, buyTargets, checkPurchase, shortBy } from '../logic/buyRules';
import type { BuyCheck } from '../logic/buyRules';
import { mix } from '../logic/color';
import { DAY_MS, MINUTE } from '../logic/docs';
import type { AskDoc, GiftDoc, OwnedDoc, PocketDoc, Row, WishDoc } from '../logic/docs';
import { arrival, checkGift, giftState, nextArrivalAt, nextRainyGift, pocketOf, rainyReleasedToday, toGift } from '../logic/giftState';
import { dayNumber, firstUsableGrantId, grantDocId, keyedDocId, slugKey } from '../logic/ids';
import { pickUnownedFrom, resolveGrantVariant } from '../logic/pick';
import { makeRng } from '../logic/random';
import { cleanMeta, groupByItem, inventory, ownership, rawRows, visible } from '../logic/visibility';
import { shownWishes, wishAction, wishHousekeeping } from '../logic/wishRules';

const T = Date.UTC(2026, 2, 10, 12);
const own = (id: string, itemId: string, owner: string, more: Partial<OwnedDoc> = {}): Row<OwnedDoc> =>
  ({ id, data: { itemId, owner, acquiredAt: T, via: 'market', ...more } });
const none = new Set<string>();

describe('ids', () => {
  it('builds and slugs', () => {
    expect(grantDocId('m1', 'keep-x')).toBe('g.m1.keep-x');
    expect(grantDocId('m1', 'keep-x', 'storm', 2)).toBe('g.m1.keep-x.storm-2');
    expect(slugKey('voyage:abc:find')).toBe('voyage-abc-find');
    const long = 'loom:2026-03-10:an-extremely-long-key-that-goes-on';
    expect(slugKey(`${long}-1`)).toHaveLength(36);
    expect(slugKey(`${long}-1`)).not.toBe(slugKey(`${long}-2`));
    expect(keyedDocId('blanket-loom', long).length).toBeLessThanOrEqual(80);
    for (const id of Object.keys(CATALOG)) expect(grantDocId('m'.repeat(18), id, 'x'.repeat(12), 12).length).toBeLessThanOrEqual(80);
  });
  it('steps past copies that were given away', () => {
    const owners: Record<string, string> = { 'g.m1.keep-x': 'm2', 'g.m1.keep-x-2': 'm2' };
    expect(firstUsableGrantId('m1', 'keep-x', undefined, (id) => owners[id])).toEqual({ id: 'g.m1.keep-x-3', taken: false });
  });
  it('numbers days in UTC', () => {
    expect(dayNumber('1970-01-02')).toBe(1);
    expect(dayNumber('2026-03-30') - dayNumber('2026-03-28')).toBe(2);
  });
});

describe('visibility', () => {
  it('hides holds, my unopened parcels and the other one’s stash', () => {
    const d = (m: Partial<OwnedDoc>): OwnedDoc => own('x', 'keep-x', 'me', m).data;
    expect(visible('me', d({}), none)).toBe(true);
    expect(visible('me', d({ hold: { by: 'me', at: 1 } }), none)).toBe(false);
    expect(visible('me', d({ wrappedIn: 'g1' }), none)).toBe(false);
    expect(visible('me', d({ wrappedIn: 'g1' }), new Set(['g1']))).toBe(true);
    expect(visible('sender', d({ wrappedIn: 'g1' }), none)).toBe(true);
    expect(visible('me', d({ stash: true }), none)).toBe(true);
    expect(visible('other', d({ stash: true }), none)).toBe(false);
  });
  it('lists, filters, groups', () => {
    const rows = [
      own('a', 'decor-reed-mat', 'me'), own('b', 'decor-reed-mat', 'me', { giftedBy: 'you', note: 'hi', acquiredAt: T + 5 }),
      own('c', 'keep-stipe-whistle', 'you'), own('d', 'decor-float-ring', 'raft'), own('e', 'gone-item', 'me'), own('f', 'decor-fog-bell', 'me', { stash: true }),
    ];
    expect(inventory(rows, 'me', none, CATALOG).map((o) => o.id)).toEqual(['a', 'c', 'd', 'b']);
    expect(inventory(rows, 'me', none, CATALOG, { kind: 'decor', owner: 'me' }).map((o) => o.id)).toEqual(['a', 'b']);
    expect(inventory(rows, 'me', none, CATALOG, { set: 'tall-green' }).map((o) => o.id)).toEqual(['c']);
    expect(groupByItem(inventory(rows, 'me', none, CATALOG))[0]?.copies.map((c) => c.id)).toEqual(['b', 'a']);
    expect(ownership(rows, 'me', 'you', none, 'decor-reed-mat')).toEqual({ mine: true, theirs: false, raft: false, copies: 2 });
    expect(ownership(rows, 'me', 'you', none, 'decor-fog-bell').mine).toBe(false);
  });
  it('clips meta', () => {
    expect(cleanMeta({ a: 'x'.repeat(200), b: Number.NaN, c: 3 })).toEqual({ a: 'x'.repeat(140), c: 3 });
    expect(Object.keys(cleanMeta(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`k${i}`, i]))) ?? {})).toHaveLength(8);
    expect(cleanMeta({})).toBeUndefined();
  });
});

describe('picking', () => {
  const pool = ['keep-stipe-whistle', 'keep-ribbon-of-kelp', 'keep-canopy-bead'];
  const pick = (rows: Row<OwnedDoc>[], seed = 's', who?: 'raft' | 'either') => pickUnownedFrom(pool, seed, rawRows(rows), CATALOG, makeRng, who);
  it('is steady, never repeats, then turns to tints, then stops', () => {
    expect(pick([])).toBe(pick([]));
    expect(new Set(Array.from({ length: 40 }, (_, i) => pick([], `s${i}`)))).toEqual(new Set(pool));
    const two = [own('a', pool[0]!, 'me'), own('b', pool[2]!, 'you', { wrappedIn: 'g' })];
    for (let i = 0; i < 20; i++) expect(pick(two, `s${i}`)).toBe(pool[1]);
    const three = [...two, own('c', pool[1]!, 'me')];
    expect(pick(three)).toBe('keep-stipe-whistle');
    expect(pick([...three, own('d', pool[0]!, 'me', { variant: 'ember' })])).toBeNull();
    expect(pickUnownedFrom(['nope'], 's', [], CATALOG, makeRng)).toBeNull();
    expect(pick([own('a', pool[0]!, 'me'), own('b', pool[1]!, 'me')], 's', 'raft')).not.toBeNull();
  });
  it('turns repeats into variants', () => {
    const def = CATALOG['decor-anemone-cushion']!;
    expect(resolveGrantVariant(def, [], 'me')).toEqual({});
    const a = own('a', def.id, 'me');
    expect(resolveGrantVariant(def, [a], 'me')).toEqual({ variant: 'storm' });
    expect(resolveGrantVariant(def, [a], 'you')).toEqual({});
    const b = own('b', def.id, 'me', { variant: 'storm' });
    const c = own('c', def.id, 'me', { variant: 'seaglass' });
    expect(resolveGrantVariant(def, [a, b], 'me')).toEqual({ variant: 'seaglass' });
    expect(resolveGrantVariant(def, [a, b, c], 'me')).toBe('have-all');
    expect(resolveGrantVariant(def, [a], 'me', 'seaglass')).toEqual({ variant: 'seaglass' });
  });
});

describe('purchase pre-checks', () => {
  const base: BuyCheck = { def: CATALOG['decor-fog-bell'], me: 'me', partner: 'you', visible: [], online: true, pearlMode: 'open', wallet: { shells: 500, pearls: 50 } };
  const reason = (c: Partial<BuyCheck>) => { const r = checkPurchase({ ...base, ...c }); return r.ok ? 'ok' : r.reason; };
  const hat = CATALOG['hat-limpet'];
  const duo = CATALOG['duo-tandem-float'];
  it.each<[string, Partial<BuyCheck>, string]>([
    ['a plain buy', {}, 'ok'],
    ['an unknown item', { def: undefined }, 'not-for-sale'],
    ['a keepsake', { def: CATALOG['keep-echo-shell'] }, 'not-for-sale'],
    ['a treasure', { def: CATALOG['decor-lantern-tree'] }, 'not-for-sale'],
    ['a tint that is not there', { variant: 'plaid' }, 'not-for-sale'],
    ['Pearls as a gift', { def: duo, for: 'gift' }, 'not-for-sale'],
    ['a duo thing alone', { def: duo, partner: null }, 'unpaired'],
    ['a gift alone', { for: 'gift', partner: null }, 'unpaired'],
    ['a hat I have', { def: hat, visible: [own('a', 'hat-limpet', 'me')] }, 'owned'],
    ['a hat my partner has, for me', { def: hat, visible: [own('a', 'hat-limpet', 'you')] }, 'ok'],
    ['a hat my partner has, as a gift', { def: hat, for: 'gift', visible: [own('a', 'hat-limpet', 'you')] }, 'owned'],
    ['a duo thing we have', { def: duo, visible: [own('a', 'duo-tandem-float', 'raft')] }, 'owned'],
    ['decor I have', { visible: [own('a', 'decor-fog-bell', 'me')] }, 'owned'],
    ['another of it', { another: true, visible: [own('a', 'decor-fog-bell', 'me')] }, 'ok'],
    ['decor I have, for the Raft', { for: 'raft', visible: [own('a', 'decor-fog-bell', 'me')] }, 'ok'],
    ['no signal', { online: false }, 'offline'],
    ['owned beats offline', { online: false, visible: [own('a', 'decor-fog-bell', 'me')] }, 'owned'],
    ['Pearls in ask-first', { def: duo, pearlMode: 'ask-first' }, 'needs-partner-ok'],
    ['Pearls in an unknown mode', { def: duo, pearlMode: undefined }, 'needs-partner-ok'],
    ['Pearls with a yes', { def: duo, pearlMode: 'ask-first', approved: true }, 'ok'],
    ['Shells in ask-first', { pearlMode: 'ask-first' }, 'ok'],
    ['an empty purse', { wallet: { shells: 5, pearls: 0 } }, 'funds'],
  ])('%s', (_name, c, want) => { expect(reason(c)).toBe(want); });
  it('counts what is short and what a sheet may offer', () => {
    expect(shortBy({ shells: 45 }, { shells: 33, pearls: 9 })).toBe(12);
    expect(shortBy({ pearls: 8 }, { shells: 0, pearls: 9 })).toBe(0);
    expect(affordable({ pearls: 8 }, { shells: 999, pearls: 7 })).toBe(false);
    expect(buyTargets(hat, true)).toEqual(['me', 'gift']);
    expect(buyTargets(CATALOG['decor-fog-bell'], true)).toEqual(['me', 'raft', 'gift']);
    expect(buyTargets(CATALOG['decor-fog-bell'], false)).toEqual(['me', 'raft']);
    expect(buyTargets(duo, true)).toEqual(['raft']);
    expect(buyTargets(CATALOG['keep-echo-shell'], true)).toEqual([]);
  });
});

describe('gift state', () => {
  const g = (id: string, deliver: GiftDoc['deliver'], sentAt = T, more: Partial<GiftDoc> = {}): Row<GiftDoc> =>
    ({ id, data: { from: 'you', to: 'me', ownedIds: ['o'], wrap: 'wrap-kelp-ribbon', deliver, sentAt, ...more } });
  const key = (ts: number) => new Date(ts).toISOString().slice(0, 10);
  const pockets = (o: Record<string, PocketDoc> = {}) => new Map(Object.entries(o));
  it('knows when a parcel arrives', () => {
    expect(arrival(g('a', 'now').data, undefined, T)).toBe(T);
    expect(arrival(g('a', { at: T + 60 }).data, undefined, T + 59)).toBeNull();
    expect(arrival(g('a', { at: T + 60 }).data, undefined, T + 60)).toBe(T + 60);
    expect(arrival(g('a', 'rainy-day').data, undefined, T + 29 * DAY_MS)).toBeNull();
    expect(arrival(g('a', 'rainy-day').data, undefined, T + 30 * DAY_MS)).toBe(T + 30 * DAY_MS);
    expect(nextArrivalAt([g('a', { at: T + 60 }), g('b', { at: T + 30 }), g('c', 'now')], pockets(), 'me', T)).toBe(T + 30);
  });
  it('never tells the sender anything', () => {
    const open: PocketDoc = { arrivedAt: T, openedAt: T + 1, trigger: 'now' };
    expect(giftState('you', g('a', 'now').data, open, T)).toBe('sent');
    expect(toGift(g('a', 'now'), 'you', open, T)).not.toHaveProperty('openedAt');
    expect(giftState('me', g('a', 'now').data, open, T)).toBe('opened');
    expect(giftState('me', g('a', 'rainy-day').data, undefined, T)).toBe('wrapped');
  });
  it('holds three, rainy ones first', () => {
    const gifts = [g('a', 'now', T - 4), g('b', 'now', T - 3), g('c', 'now', T - 2), g('d', 'now', T - 1), g('r', 'rainy-day', T - 9)];
    expect(pocketOf(gifts, pockets(), 'me', T).map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(pocketOf(gifts, pockets({ r: { arrivedAt: T, trigger: 'rainy' } }), 'me', T).map((r) => r.id)).toEqual(['r', 'a', 'b']);
    expect(pocketOf(gifts, pockets({ a: { arrivedAt: T, openedAt: T, trigger: 'now' } }), 'me', T).map((r) => r.id)).toEqual(['b', 'c', 'd']);
    expect(pocketOf(gifts, pockets(), 'you', T)).toEqual([]);
  });
  it('lets one rainy-day parcel through a day, the oldest first', () => {
    expect(nextRainyGift([g('b', 'rainy-day', T), g('a', 'rainy-day', T - 5)], pockets(), 'me')?.id).toBe('a');
    expect(rainyReleasedToday([{ arrivedAt: T, trigger: 'rainy' }], '2026-03-10', key)).toBe(true);
    expect(rainyReleasedToday([{ arrivedAt: T, trigger: 'time' }], '2026-03-10', key)).toBe(false);
    expect(rainyReleasedToday([{ arrivedAt: T - DAY_MS, trigger: 'rainy' }], '2026-03-10', key)).toBe(false);
  });
  it('checks a parcel before it goes', () => {
    const rows: Record<string, Row<OwnedDoc>> = {
      ok: own('ok', 'decor-fog-bell', 'me'), raft: own('raft', 'decor-fog-bell', 'raft'), used: own('used', 'decor-fog-bell', 'me', { inUse: 'holt' }),
      got: own('got', 'decor-fog-bell', 'me', { giftedBy: 'you', wrappedIn: 'z' }), stone: own('stone', 'stone-drum', 'me'), hers: own('hers', 'decor-fog-bell', 'you'),
      duo: own('duo', 'duo-raft-knot', 'me'),
    };
    const ctx = { me: 'me', partner: 'you' as string | null, now: T, sentToday: 0, owned: (id: string) => rows[id], catalog: CATALOG };
    const check = (over: object, c: object = {}) => checkGift({ to: 'you', ownedIds: ['ok'], deliver: 'now', ...over }, { ...ctx, ...c });
    expect(check({})).toBeNull();
    expect(check({}, { partner: null })).toBe('unpaired');
    expect(check({ to: 'me' })).toBe('unpaired');
    expect(check({ ownedIds: [] })).toBe('too-many');
    expect(check({ ownedIds: ['ok', 'a', 'b', 'c'] })).toBe('too-many');
    expect(check({ ownedIds: ['hers'] })).toBe('not-yours');
    expect(check({ ownedIds: ['gone'] })).toBe('not-yours');
    for (const id of ['used', 'got', 'stone', 'duo']) expect(check({ ownedIds: [id] }), id).toBe('not-giftable');
    expect(check({ note: 'x'.repeat(141) })).toBe('note-too-long');
    expect(check({ note: ` ${'x'.repeat(140)} ` })).toBeNull();
    expect(check({ wrap: 'keep-echo-shell' })).toBe('unknown-item');
    expect(check({ deliver: { at: T + MINUTE } })).toBe('bad-time');
    expect(check({ deliver: { at: T + 2 * MINUTE } })).toBeNull();
    expect(check({ deliver: { at: T + 367 * DAY_MS } })).toBe('bad-time');
    expect(check({}, { sentToday: 3 })).toBe('daily-limit');
  });
});

describe('wishes', () => {
  const w = (itemId: string, at: number, more: Partial<WishDoc> = {}): Row<WishDoc> => ({ id: `me.${itemId}`, data: { by: 'me', itemId, at, ...more } });
  const bell = CATALOG['decor-fog-bell'];
  it('caps at three that nobody has granted', () => {
    const three = [w('a', 1), w('b', 2), w('c', 3)];
    expect(wishAction(three, 'decor-fog-bell', bell)).toBe('full');
    expect(wishAction(three, 'a', bell)).toBe('remove');
    expect(wishAction([w('a', 1), w('b', 2), w('c', 3, { grantedBy: 'g' })], 'decor-fog-bell', bell)).toBe('add');
    const granted = [w('decor-fog-bell', 1, { grantedBy: 'g' })];
    expect(wishAction(granted, 'decor-fog-bell', bell)).toBe('remove');
    expect(wishAction(granted, 'decor-fog-bell', bell, new Set(['g']))).toBe('add');
    expect(wishAction([], 'keep-echo-shell', CATALOG['keep-echo-shell'])).toBe('not-wishable');
  });
  it('keeps a parcel on its way a secret from the one who wished', () => {
    const rows = [w('b', 2, { grantedBy: 'g1', grantedAt: 5 }), w('a', 1)];
    expect(shownWishes(rows, 'me', 'me', none)).toEqual(['a', 'b']);
    expect(shownWishes(rows, 'me', 'me', new Set(['g1']))).toEqual(['a']);
    expect(shownWishes(rows, 'me', 'you', none)).toEqual(['a']);
  });
  it('tidies up', () => {
    const rows = [w('a', 1), w('b', 2), w('c', 3), w('d', 4), w('e', 0, { grantedBy: 'g', grantedAt: T - 31 * DAY_MS })];
    expect(wishHousekeeping(rows, 'me', T).sort()).toEqual(['me.d', 'me.e']);
    expect(wishHousekeeping(rows, 'you', T)).toEqual(['me.e']);
  });
});

describe('asks', () => {
  const a = (id: string, more: Partial<AskDoc> = {}): Row<AskDoc> => ({ id, data: { by: 'you', itemId: 'duo-raft-knot', for: 'raft', pearls: 5, at: T, state: 'open', ...more } });
  it('lapses, recovers and shows the right people', () => {
    expect(askState(a('x').data, T + 15 * DAY_MS)).toBe('lapsed');
    expect(askState(a('x', { state: 'approving', stateAt: T }).data, T + 11 * MINUTE)).toBe('open');
    expect(askState(a('x', { state: 'approving', stateAt: T }).data, T + MINUTE)).toBe('approving');
    const rows = [a('x'), a('y', { by: 'me', state: 'later', stateAt: T }), a('z', { state: 'withdrawn' })];
    expect(askLists(rows, 'me', T + 1)).toMatchObject({ incoming: [{ id: 'x' }], outgoing: [{ id: 'y', state: 'later' }] });
    expect(askLists(rows, 'me', T + 25 * 3600_000).outgoing).toEqual([]);
    expect(nextAskChange(rows, T + 1)).toBe(T + DAY_MS + 1);
    expect(nextAskChange([], T)).toBeNull();
  });
  it('are answered by the thing itself, when there is only one of it', () => {
    const ask = (itemId: string, more: Partial<AskDoc> = {}) => a('x', { itemId, ...more }).data;
    const shelf = [own('1', 'duo-raft-knot', 'raft'), own('2', 'hat-limpet', 'me'), own('3', 'decor-fog-bell', 'you'), own('4', 'blanket-kelp-weave', 'raft')];
    expect(isAnswered(ask('duo-raft-knot'), shelf, CATALOG)).toBe(true);
    expect(isAnswered(ask('duo-tandem-float'), shelf, CATALOG)).toBe(false);
    expect(isAnswered(ask('hat-limpet', { for: 'me' }), shelf, CATALOG)).toBe(false);
    expect(isAnswered(ask('hat-limpet', { for: 'me', by: 'me' }), shelf, CATALOG)).toBe(true);
    expect(isAnswered(ask('decor-fog-bell', { for: 'me' }), shelf, CATALOG)).toBe(false);
    expect(isAnswered(ask('blanket-kelp-weave'), shelf, CATALOG)).toBe(true);
  });
});

describe('colour', () => {
  it('mixes', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(mix('#112233', '#FFFFFF', 0)).toBe('#112233');
    expect(mix('#112233', '#445566', 1)).toBe('#445566');
    expect(mix('#112233', '#445566', 9)).toBe('#445566');
  });
});
