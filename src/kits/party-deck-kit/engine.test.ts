// Dealing, tides, marks, comfort and bottles over an in-memory Raft (spec section 10).
import { describe, expect, it, vi } from 'vitest';
import { DeckEngine } from './engine';
import { orderForCycle } from './logic/order';
import { guardFrom } from './logic/seen';
import { addBottle, bottleCounts, bottleShelf, removeBottle, updateBottle } from './store/customStore';
import { FENCES, keepReconciled, readMyFences, reconcileOps, setAvoid, setFence } from './store/fenceStore';
import { CYCLES, SEEN } from './store/keys';
import { countOurs } from './store/marksStore';
import { DeckLoadError } from './store/packStore';
import { clearTonight, readTonight, setFacts, setPackToggle, setTonight } from './store/raftStore';
import { countFinished, readSeen } from './store/seenStore';
import { A, B, DAY, SPACE, TestRaft, cardOf, idsOf, lineCard, lineCards, pack, testDeck, type Line, type TestPhone } from './testing/fixtures';
import { wildcardDeck } from './packs';
import type { Dealt, Deck, DealFilter } from './types';

vi.setConfig({ testTimeout: 60_000 }); // a full deck, dealt card by card, on a machine that many share

/** Deals in fives until `total` entries are out. */
async function dealMany<P>(e: DeckEngine<P>, total: number, filter?: DealFilter, by = 5): Promise<Dealt<P>[]> {
  const out: Dealt<P>[] = [];
  while (out.length < total) {
    const got = await e.deal(Math.min(by, total - out.length), filter);
    if (got.length === 0) break;
    out.push(...got);
  }
  return out;
}
const bottle = (p: TestPhone, r: TestRaft, deck: Deck<Line>, id: string, text: string, extra = {}) =>
  addBottle(p.db, { id, deckId: deck.def.id, me: p.me, now: r.time++, text, ...extra });
const self = (p: TestPhone) => ({ spaceId: SPACE.id, me: p.me });

describe('tides', () => {
  it('deals 300 distinct cards, then turns, with the last twenty away from both ends', async () => {
    const r = new TestRaft();
    const p = r.phone(A);
    const cards = lineCards(300);
    const deck = testDeck([pack(cards)]);
    const e = p.engine(deck);
    const first = idsOf(await dealMany(e, 300));
    expect(new Set(first).size).toBe(300);
    expect(e.view(p.inputs)).toMatchObject({ cycle: 2, progress: 0, seen: 0, total: 300, justCompletedCycle: true });
    expect(p.finished).toEqual([`${deck.def.id}:1`]);
    const last = new Set(first.slice(-20));
    const order = orderForCycle(cards.map((c) => c.id), `${SPACE.id}:${deck.def.id}`, 2, guardFrom(readSeen(p.db, deck.def.id, 1)));
    expect(order.slice(0, 20).concat(order.slice(-20)).filter((id) => last.has(id))).toEqual([]);
    const second = idsOf(await dealMany(e, 300));
    expect(new Set(second).size).toBe(300);
    expect(second.slice(0, 20).filter((id) => last.has(id))).toEqual([]);
    expect(second).not.toEqual(first);
    await dealMany(e, 300);
    // Two tides are kept at most: the finished one and the running one.
    expect(new Set(r.raft.dump(SEEN).map(({ row }) => row.data.cycle))).toEqual(new Set([3]));
  });

  it('is not held open by Dive cards, and brings them first next time', async () => {
    const r = new TestRaft();
    const p = r.phone(A);
    const deck = testDeck([pack([...lineCards(50), ...lineCards(10, () => ({ depth: 4 }), 'dv')])]);
    const e = p.engine(deck);
    const shallow = await dealMany(e, 50, { depth: [1, 3] });
    expect(new Set(idsOf(shallow)).size).toBe(50);
    expect(e.view(p.inputs).cycle).toBe(2);
    const next = idsOf(await dealMany(e, 25));
    // Dives never sit side by side, so they alternate with the others until all ten are out.
    expect(next.slice(0, 20).filter((id) => id.startsWith('dv'))).toHaveLength(10);
  });

  it('repeats the longest unseen when only the filter is exhausted', async () => {
    const r = new TestRaft();
    const p = r.phone(A);
    const deck = testDeck([pack(lineCards(120))]);
    const e = p.engine(deck);
    const splash = idsOf(await dealMany(e, 40, { depth: [1, 1] }));
    expect(e.remaining({ depth: [1, 1] })).toBe(0);
    expect(e.available({ depth: [1, 1] })).toBe(40);
    const again = await e.deal(5, { depth: [1, 1] });
    expect(again.map((d) => 'again' in d && d.again)).toEqual(Array(5).fill(true));
    expect(again.every((d) => cardOf(d).depth === 1)).toBe(true);
    expect(idsOf(again).filter((id) => splash.slice(-20).includes(id))).toEqual([]);
    // Oldest first, but for the odd card that waits a turn for spacing.
    expect(idsOf(again).every((id) => splash.slice(0, 8).includes(id))).toBe(true);
    expect(idsOf(again)[0]).toBe(splash[0]);
    expect(e.view(p.inputs).cycle).toBe(1);
  });

  it('keeps categories and Dives apart across deals', async () => {
    const p = new TestRaft().phone(A);
    const deck = testDeck([pack(lineCards(280, (i) => ({ depth: ((i % 4) + 1) as 1 | 2 | 3 | 4 })))]);
    const dealt = (await dealMany(p.engine(deck), 240, undefined, 3)).map(cardOf);
    for (let i = 1; i < dealt.length; i++) {
      expect(dealt[i].category).not.toBe(dealt[i - 1].category);
      expect(dealt[i].depth === 4 && dealt[i - 1].depth === 4).toBe(false);
    }
    const dives = await new TestRaft().phone(A).engine(deck).deal(5, { depth: [4, 4] });
    expect(dives.map((d) => cardOf(d).depth)).toEqual([4, 4, 4, 4, 4]);
  });

  it('never deals short of what a tiny deck holds', async () => {
    const p = new TestRaft().phone(A);
    const e = p.engine(testDeck([pack(lineCards(6))]));
    for (let i = 0; i < 6; i++) {
      const ids = idsOf(await e.deal(6));
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBeGreaterThan(0);
    }
    expect(await e.deal(30)).toHaveLength(6);
    expect(p.finished).toEqual([]); // under 40 cards nothing is celebrated
  });

  it.each([1, 2, 8, 12, 20, 21])('keeps dealing full rounds from a filtered pool of %i', async (size) => {
    const p = new TestRaft().phone(A);
    // The rest of the deck stays fresh, so the tide cannot turn and give the pool back.
    const e = p.engine(testDeck([pack([...lineCards(size, () => ({ depth: 1 })), ...lineCards(30, () => ({ depth: 2 }), 'dp')])]));
    const splash = { depth: [1, 1] as [1, 1] };
    const dealt: string[] = [];
    for (let i = 0; i < 9; i++) {
      const ids = idsOf(await e.deal(5, splash));
      expect(ids).toHaveLength(Math.min(5, size));
      expect(new Set(ids).size).toBe(ids.length);
      dealt.push(...ids);
      if (i % 3 === 2) await e.deal(4, { depth: [2, 2] }); // other rounds in between do not get in the way
    }
    expect(await e.deal(30, splash)).toHaveLength(size);
    expect(e.view(p.inputs).cycle).toBe(1);
    // Nothing comes back before half of the pool has had another turn.
    dealt.forEach((id, i) => {
      const next = dealt.indexOf(id, i + 1);
      if (next >= 0) expect(next - i).toBeGreaterThan(size >> 1);
    });
  });

  it('counts a small finished pile only once per member and per tide', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(45))]);
    a.db.setOnline(false);
    await dealMany(a.engine(deck), 45);
    await dealMany(b.engine(deck), 45);
    a.db.setOnline(true);
    expect([a.finished, b.finished]).toEqual([[`${deck.def.id}:1`], [`${deck.def.id}:1`]]); // same key, paid once by the platform
    for (const p of [a, b]) {
      const e = p.engine(deck);
      expect(e.view(p.inputs)).toMatchObject({ cycle: 2, justCompletedCycle: true });
      await e.closeCeremony();
      expect(e.view(p.inputs).justCompletedCycle).toBe(false);
    }
    expect(countFinished(a.db)).toBe(1);
  });

  it('rolls over silently without a ceremony', async () => {
    const p = new TestRaft().phone(A);
    const e = p.engine(testDeck([pack(lineCards(45))], { ceremony: false }));
    await dealMany(e, 45);
    expect(e.view(p.inputs)).toMatchObject({ cycle: 2, justCompletedCycle: false });
    expect(p.finished).toEqual([]);
    expect(countFinished(p.db)).toBe(0);
  });

  it('refuses silly sizes', async () => {
    const e = new TestRaft().phone(A).engine(testDeck([pack(lineCards(5))]));
    for (const n of [0, 31, 1.5]) await expect(e.deal(n)).rejects.toThrow(RangeError);
  });

  it('does not hand the same card to two quick deals', async () => {
    const e = new TestRaft().phone(A).engine(testDeck([pack(lineCards(100))]));
    const all = (await Promise.all([e.deal(10), e.deal(10), e.deal(10)])).flatMap(idsOf);
    expect(new Set(all).size).toBe(30);
  });
});

describe('wildcards', () => {
  const spacing = { wildcardEvery: [6, 8] as [number, number] };

  it('come every 5 to 7 cards', async () => {
    const p = new TestRaft().phone(A);
    const e = p.engine(testDeck([pack(lineCards(400))], { spacing }));
    const dealt = await dealMany(e, 200);
    let gap = 0;
    const gaps: number[] = [];
    for (const d of dealt) {
      if (d.source === 'wildcard') { gaps.push(gap); gap = 0; expect(d.id).toMatch(/^wild-\d{4}$/); } else gap++;
    }
    expect(gaps.length).toBeGreaterThan(25);
    expect(gaps.every((g) => g >= 5 && g <= 7)).toBe(true);
    // Their own tide too: nothing repeats before it has to.
    const wild = dealt.filter((d) => d.source === 'wildcard').map((d) => d.id);
    expect(new Set(wild).size).toBe(wild.length);
    expect((await dealMany(e, 40, { include: { wildcards: false } })).some((d) => d.source === 'wildcard')).toBe(false);
  });

  it('keep their marks in their own deck, whichever game they came up in', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(100))], { spacing });
    const e = a.engine(deck);
    const wild = (await dealMany(e, 12)).find((d) => d.source === 'wildcard')!;
    await e.retire(wild.id);
    expect(b.engine(wildcardDeck).available()).toBe(a.engine(wildcardDeck).available());
    expect((await b.engine(deck).resolve([wild.id]))[0].source).toBe('resting');
    expect(await b.engine(deck).resolve(['wild-0001'])).toMatchObject([{ source: 'wildcard' }]);
    expect(await b.engine(deck).resolve(['wild-9999'])).toEqual([{ id: 'wild-9999', source: 'resting', stale: true }]);
    await e.retire(wild.id, false);
    expect((await b.engine(deck).resolve([wild.id]))[0].source).toBe('wildcard');
  });
});

describe('bottles', () => {
  it('one waiting bottle washes up within eleven cards and never beside a wildcard', async () => {
    for (let run = 0; run < 8; run++) {
      const r = new TestRaft();
      const p = r.phone(A);
      const deck = testDeck([pack(lineCards(200))], { spacing: { wildcardEvery: [6, 8] } });
      const e = p.engine(deck);
      await dealMany(e, run);
      await bottle(p, r, deck, 'note', 'What did we have for lunch?');
      const dealt = await dealMany(e, 14, undefined, 4);
      const at = dealt.findIndex((d) => d.id === 'btl_note');
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThanOrEqual(11);
      expect(dealt[at]).toMatchObject({ source: 'custom', authorId: A });
      expect(dealt[at - 1]?.source).not.toBe('wildcard');
      expect(dealt[at + 1]?.source).not.toBe('wildcard');
    }
  });

  it('mix in at the rate, faster in the second tide', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(400))]);
    for (let i = 0; i < 30; i++) for (const p of [a, b]) await bottle(p, r, deck, `${p.me}-${i}`, `bottle number ${i} from ${p.me}`);
    const dealt = await dealMany(a.engine(deck), 320);
    const n = dealt.filter((d) => d.source === 'custom').length;
    expect(n).toBeGreaterThanOrEqual(30);
    expect(n).toBeLessThanOrEqual(54);

    const r2 = new TestRaft();
    const p2 = r2.phone(A);
    const small = testDeck([pack(lineCards(60))]);
    const e2 = p2.engine(small);
    await dealMany(e2, 60);
    expect(e2.view(p2.inputs).cycle).toBe(2);
    for (let i = 0; i < 12; i++) await bottle(p2, r2, small, `b${i}`, `second tide bottle ${i}`);
    const spots = (await dealMany(e2, 50)).flatMap((d, i) => (d.source === 'custom' ? [i] : []));
    for (let i = 1; i < spots.length; i++) {
      expect(spots[i] - spots[i - 1] - 1).toBeGreaterThanOrEqual(3);
      expect(spots[i] - spots[i - 1] - 1).toBeLessThanOrEqual(7);
    }
    expect(spots.length).toBeGreaterThan(5);
  });

  it('stay sealed until dealt, then belong to both', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(60))]);
    await bottle(a, r, deck, 'note', 'A very secret question');
    await bottle(a, r, deck, 'open', 'A question in plain sight', { sealed: false });
    const shelf = () => bottleShelf(b.db, deck.def.id, B);
    expect(shelf()).toMatchObject({ mine: [], partnerWaiting: 2, shared: [{ id: 'open' }] });
    expect(JSON.stringify(shelf())).not.toContain('secret');
    expect(bottleCounts(b.db, B)).toEqual({ written: 0, forMe: 2 });
    expect(bottleShelf(a.db, deck.def.id, A).mine.map((c) => c.id)).toEqual(['open', 'note']);
    const dealt = await dealMany(b.engine(deck), 20);
    expect(dealt.filter((d) => d.source === 'custom').map((d) => d.id)).toEqual(['btl_note', 'btl_open']);
    expect(shelf()).toMatchObject({ partnerWaiting: 0, shared: [{ id: 'open' }, { id: 'note' }] });
    for (const p of [a, b]) expect(await p.engine(deck).resolve(['btl_note'])).toMatchObject([{ source: 'custom', authorId: A, card: { text: 'A very secret question' } }]);
    // It comes round again in later tides.
    const later = await dealMany(b.engine(deck), 110);
    expect(idsOf(later)).toContain('btl_note');
    await removeBottle(b.db, deck.def.id, 'note', B); // not the author: nothing happens
    expect((await a.engine(deck).resolve(['btl_note']))[0].source).toBe('custom');
    await removeBottle(a.db, deck.def.id, 'note', A);
    expect(await b.engine(deck).resolve(['btl_note'])).toEqual([{ id: 'btl_note', source: 'resting' }]);
  });

  it('wait for the second partner before they wash up', async () => {
    const r = new TestRaft();
    const p = r.phone(A, [A]);
    const deck = testDeck([pack(lineCards(200))]);
    await bottle(p, r, deck, 'hello', 'For when you get here: tea or coffee?');
    await bottle(p, r, deck, 'open', 'This one is no secret', { sealed: false });
    const e = p.engine(deck);
    expect((await dealMany(e, 40)).filter((d) => d.source === 'custom')).toEqual([]);
    expect(bottleShelf(p.db, deck.def.id, A).mine.map((c) => c.dealtAt)).toEqual([undefined, undefined]);
    // The partner joins, and either phone may deal them now.
    p.inputs = { ...p.inputs, memberIds: [A, B] };
    expect((await dealMany(e, 24)).filter((d) => d.source === 'custom').map((d) => d.id)).toEqual(['btl_hello', 'btl_open']);
  });

  it('are limited to thirty waiting per author, and only their author edits them', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(60))]);
    for (let i = 0; i < 30; i++) await bottle(a, r, deck, `n${i}`, `note ${i} from the shore`);
    await expect(bottle(a, r, deck, 'n30', 'one too many')).rejects.toThrow(new RangeError('too-many'));
    await expect(bottle(a, r, deck, 'x', 'x'.repeat(141))).rejects.toThrow('too-long');
    await bottle(b, r, deck, 'mine', 'there is room for mine', { extra: { a: 'one', b: 'two' } });
    await updateBottle(b.db, { deckId: deck.def.id, id: 'mine', me: B, text: 'edited text', extra: { a: 'three' } });
    expect(bottleShelf(b.db, deck.def.id, B).mine[0]).toMatchObject({ text: 'edited text', extra: { a: 'three' } });
    await updateBottle(b.db, { deckId: deck.def.id, id: 'n1', me: B, text: 'meddling' });
    expect(bottleShelf(a.db, deck.def.id, A).mine.find((c) => c.id === 'n1')?.text).toBe('note 1 from the shore');
  });

  it('respect the topics their author tagged', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(60))]);
    await bottle(a, r, deck, 'cash', 'How do we split the bill?', { tags: { topics: ['money'] } });
    await setFence(b.db, self(b), 'money', true);
    expect(idsOf(await dealMany(a.engine(deck), 30))).not.toContain('btl_cash');
  });
});

describe('a quiet skip', () => {
  const shared = (r: TestRaft) => JSON.stringify(r.raft.dump().map(({ key, row }) => [key, row.data]));
  const each = (n: number) => testDeck([pack(lineCards(n, (i) => ({ category: `only-${i}` })))]);

  it('leaves no id behind, and only the one who passed waits for the card', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = each(50);
    const e = a.engine(deck);
    await e.deal(3);
    const [card] = await e.deal(1);
    expect(shared(r)).toContain(card.id);
    await e.skip(card.id, { quiet: true });
    expect(shared(r)).not.toContain(card.id);
    expect(shared(r)).not.toContain(A);
    expect(b.engine(deck).remaining()).toBe(47);
    // Every other card comes first on this phone, then this one, once; a second pass lets the tide end.
    const rest = idsOf(await dealMany(e, 46));
    expect(new Set(rest).size).toBe(46);
    expect(rest).not.toContain(card.id);
    expect(idsOf(await e.deal(1))).toEqual([card.id]);
    expect(e.view(a.inputs).cycle).toBe(2);
  });

  it('counts the second time, so that two people who both pass can still finish the deck', async () => {
    const r = new TestRaft();
    const e = r.phone(A).engine(testDeck([pack(lineCards(9, (i) => ({ depth: i <= 3 ? 1 : 2 })))]));
    const splash = { depth: [1, 1] as [1, 1] };
    const [first] = await e.deal(3, splash);
    await e.skip(first.id, { quiet: true });
    expect(e.remaining(splash)).toBe(1);
    expect(await e.deal(1, splash)).toMatchObject([{ id: first.id }]);
    await e.skip(first.id, { quiet: true });
    expect(e.remaining(splash)).toBe(0);
    // A card that had its turn and came round again keeps that turn.
    const [again] = await e.deal(1, splash);
    expect(again).toMatchObject({ again: true });
    await e.skip(again.id, { quiet: true });
    expect(e.remaining(splash)).toBe(0);
  });

  it('lets a bottle read as unfound for its author, and does not bring it straight back', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(80))]);
    await bottle(b, r, deck, 'note', 'Dance in the kitchen for a minute');
    const before = bottleShelf(b.db, deck.def.id, B);
    const e = a.engine(deck);
    expect(idsOf(await dealMany(e, 12, undefined, 1))).toContain('btl_note');
    expect(bottleShelf(b.db, deck.def.id, B)).not.toEqual(before);
    await e.skip('btl_note', { quiet: true });
    expect(bottleShelf(b.db, deck.def.id, B)).toEqual(before);
    expect(bottleCounts(a.db, A).forMe).toBe(1);
    expect(shared(r)).not.toContain('btl_note');
    expect(idsOf(await dealMany(e, 40, undefined, 1))).not.toContain('btl_note');
    // The next tide offers it again. Found for good by then, a later pass does not throw it back into the water.
    const later = await dealMany(e, 60, undefined, 1);
    expect(idsOf(later)).toContain('btl_note');
    while (e.view(a.inputs).cycle < 3) await e.deal(1);
    while (!idsOf(await e.deal(1)).includes('btl_note')) { /* until it comes round */ }
    await e.skip('btl_note', { quiet: true });
    expect(bottleShelf(b.db, deck.def.id, B).mine[0].dealtAt).toBeDefined();
  });
});

describe('a quiet skip of a bottle', () => {
  type Found = Awaited<ReturnType<typeof found>>;
  const next = async (e: DeckEngine<Line>, filter?: DealFilter) => {
    for (let i = 0; i < 300; i++) if (idsOf(await e.deal(1, filter)).includes('btl_note')) return;
    throw new Error('the bottle never came');
  };
  /** B wrote it, A has just found it. */
  async function found(online = true) {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(60))]);
    await bottle(b, r, deck, 'note', 'Dance in the kitchen for a minute');
    if (!online) a.db.setOnline(false);
    const e = a.engine(deck);
    await next(e);
    return { r, a, b, deck, e };
  }
  const restarted = ({ r, a, deck }: Found, db = a.db) =>
    new DeckEngine<Line>({ db, me: A, space: SPACE, now: () => r.time, inputs: () => a.inputs }, deck);
  const dealtAt = ({ b, deck }: Found) => bottleShelf(b.db, deck.def.id, B).mine[0]?.dealtAt;

  it('undoes the deal that found it, also after a restart in between', async () => {
    const s = await found();
    await restarted(s).skip('btl_note', { quiet: true });
    expect(dealtAt(s)).toBeUndefined();
  });

  it.each(['ours', 'saved', 'again'])('does not unfind one that came back from: %s', async (from) => {
    const s = await found();
    if (from === 'ours') for (const p of [s.a, s.b]) await p.engine(s.deck).heart('btl_note', true);
    if (from === 'saved') await s.e.saveForLater('btl_note', true);
    await next(s.e, from === 'again' ? { depth: [2, 2] } : { include: { [from]: true } });
    // A repeat is told apart even when the app was closed with the card in hand.
    await (from === 'again' ? restarted(s) : s.e).skip('btl_note', { quiet: true });
    expect(dealtAt(s)).toBeDefined();
  });

  it('leaves nothing to count when its author removed it meanwhile', async () => {
    const s = await found(false);
    await removeBottle(s.b.db, s.deck.def.id, 'note', B);
    await s.e.skip('btl_note', { quiet: true });
    s.a.db.setOnline(true);
    for (const p of [s.a, s.b]) expect(bottleCounts(p.db, p.me)).toEqual({ written: 0, forMe: 0 });
  });

  it.each([true, false])('waits for the documents on a cold start (quiet: %s)', async (quiet) => {
    const s = await found();
    const [card] = await s.e.deal(1);
    const left = s.b.engine(s.deck).remaining();
    let read = false;
    const subs = new Set<() => void>();
    const real = s.a.db;
    const cold: TestPhone['db'] = Object.assign(Object.create(real), {
      get: (coll: string, id: string) => (read ? real.get(coll, id) : undefined),
      list: (coll: string) => (read ? real.list(coll) : []),
      isLoading: () => !read,
      load: async () => { setTimeout(() => { read = true; subs.forEach((cb) => cb()); }, 20); },
      subscribe: (_: string, cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; },
      batch: (ops: Parameters<typeof real.batch>[0]) => real.batch(ops),
    });
    await restarted(s, cold).skip(card.id, { quiet });
    expect(s.b.engine(s.deck).remaining()).toBe(left + 1);
  });
});

it('a skip marks the pile the card was dealt from', async () => {
  const r = new TestRaft();
  const [a, b] = [r.phone(A), r.phone(B)];
  const deck = testDeck([pack(lineCards(30))]);
  const e = a.engine(deck);
  const [card] = await e.deal(1); // last in the deck's own trail, and in a moment last in that of the Ours pile
  for (const p of [a, b]) await p.engine(deck).heart(card.id, true);
  expect(idsOf(await e.deal(1, { include: { ours: true } }))).toEqual([card.id]);
  await e.skip(card.id);
  expect(e.remaining()).toBe(29);
});

it('a deal can ask for the partner\'s bottles only', async () => {
  const r = new TestRaft();
  const [a, b] = [r.phone(A), r.phone(B)];
  const deck = testDeck([pack(lineCards(60))]);
  for (let i = 0; i < 3; i++) for (const p of [a, b]) await bottle(p, r, deck, `${p.me}-${i}`, `number ${i} from ${p.me}`);
  const theirs = { include: { custom: 'partner' as const } };
  const e = a.engine(deck);
  const authors = (dealt: Dealt<Line>[]) => dealt.flatMap((d) => (d.source === 'custom' ? [d.authorId] : []));
  expect(authors(await dealMany(e, 40, theirs, 1))).toEqual([B, B, B]);
  expect(bottleShelf(a.db, deck.def.id, A).mine.every((c) => c.dealtAt === undefined)).toBe(true);
  // Mine wash up for the partner; found by now, they still never come to me with this filter.
  expect(authors(await dealMany(b.engine(deck), 60, theirs, 1))).toContain(A);
  expect(authors(await dealMany(e, 80, theirs, 1))).not.toContain(A);
  expect(e.available()).toBeGreaterThan(e.available(theirs));
});

describe('skips and marks', () => {
  it('a skipped card waits for every fresh one, returns once, and names nobody', async () => {
    const r = new TestRaft();
    const p = r.phone(A);
    // A category each: spacing would otherwise be free to put the skipped card before the very last fresh one.
    const e = p.engine(testDeck([pack(lineCards(50, (i) => ({ category: `only-${i}` })))]));
    const [first] = await e.deal(1);
    await e.skip(first.id);
    await e.skip(first.id);
    const rest = idsOf(await dealMany(e, 49));
    expect(rest).not.toContain(first.id);
    expect(e.remaining()).toBe(1);
    expect(e.view(p.inputs).cycle).toBe(1);
    expect(idsOf(await e.deal(1))).toEqual([first.id]);
    expect(e.view(p.inputs).cycle).toBe(2);
    expect(JSON.stringify(r.raft.dump().map(({ row }) => row.data))).not.toContain(A);
  });

  it('a returned card ignores further skips', async () => {
    const e = new TestRaft().phone(A).engine(testDeck([pack(lineCards(9, (i) => ({ depth: i <= 5 ? 1 : 2 })))]));
    const splash = { depth: [1, 1] as [1, 1] };
    const [first] = await e.deal(5, splash);
    await e.skip(first.id);
    expect(e.remaining(splash)).toBe(1);
    expect(await e.deal(1, splash)).toMatchObject([{ id: first.id }]);
    await e.skip(first.id);
    expect(e.remaining(splash)).toBe(0);
    await e.skip('tt-9999'); // never dealt: nothing to do
    expect(e.remaining(splash)).toBe(0);
  });

  it('hearts: mine only on my phone, ours on both', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(60))]);
    await a.engine(deck).heart('tt-0005', true);
    expect(a.engine(deck).view(a.inputs).hearts.mine).toEqual(new Set(['tt-0005']));
    expect(b.engine(deck).view(b.inputs).hearts).toEqual({ mine: new Set(), ours: new Set() });
    await b.engine(deck).heart('tt-0005', true);
    for (const p of [a, b]) {
      expect(p.engine(deck).view(p.inputs).hearts.ours).toEqual(new Set(['tt-0005']));
      expect(countOurs(p.db, [A, B])).toBe(1);
    }
    expect(await a.engine(deck).deal(3, { include: { ours: true } })).toMatchObject([{ id: 'tt-0005', source: 'ours' }]);
    // A pile of one still deals again, and never touches the deck's own tide.
    expect(await b.engine(deck).deal(3, { include: { ours: true } })).toMatchObject([{ id: 'tt-0005', source: 'ours' }]);
    expect(a.engine(deck).view(a.inputs).progress).toBe(0);
    await a.engine(deck).heart('tt-0005', false);
    expect(await b.engine(deck).deal(3, { include: { ours: true } })).toEqual([]);
  });

  it('nobody alone makes an Ours pile', async () => {
    const p = new TestRaft().phone(A, [A]);
    const e = p.engine(testDeck([pack(lineCards(10))]));
    await e.heart('tt-0005', true);
    expect(e.view(p.inputs).hearts.ours.size).toBe(0);
  });

  it('saved cards are dealt in order and leave the pile', async () => {
    const r = new TestRaft();
    const p = r.phone(A);
    const deck = testDeck([pack(lineCards(30))]);
    const e = p.engine(deck);
    for (const id of ['tt-0009', 'tt-0002', 'tt-0020']) { r.time++; await e.saveForLater(id, true); }
    expect(e.view(p.inputs).saved).toEqual(new Set(['tt-0009', 'tt-0002', 'tt-0020']));
    expect(await e.deal(2, { include: { saved: true } })).toMatchObject([{ id: 'tt-0009', source: 'saved' }, { id: 'tt-0002', source: 'saved' }]);
    expect(e.view(p.inputs).saved).toEqual(new Set(['tt-0020']));
    expect(r.raft.dump(CYCLES)).toEqual([]);
  });

  it('retiring takes a card from both phones, undo brings it back, nobody is named', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(30))]);
    const total = b.engine(deck).view(b.inputs).total;
    await b.engine(deck).deal(1);
    const before = b.engine(deck).available();
    await a.engine(deck).retire('tt-0003');
    expect(b.engine(deck).available()).toBe(before - 1);
    expect(await b.engine(deck).resolve(['tt-0003'])).toEqual([{ id: 'tt-0003', source: 'resting' }]);
    expect(b.engine(deck).view(b.inputs).total).toBe(total);
    expect(JSON.stringify(r.raft.dump('party-deck-kit.marks').map(({ row }) => row.data))).not.toContain(A);
    await a.engine(deck).retire('tt-0003', false);
    expect(b.engine(deck).available()).toBe(before);
  });
});

describe('tonight, facts and packs', () => {
  it('decides which settings are dealt, and lapses by itself', async () => {
    const r = new TestRaft();
    const p = r.phone(A);
    const deck = testDeck([pack([...lineCards(20), ...lineCards(20, () => ({ setting: 'together' }), 'tg'), ...lineCards(20, () => ({ setting: 'apart' }), 'ap')])]);
    const e = p.engine(deck);
    await e.deal(1);
    expect(e.available()).toBe(20);
    await setTonight(p.db, { setting: 'apart' }, r.time);
    const apart = idsOf(await dealMany(e, 25));
    expect(e.available()).toBe(40);
    expect(apart.some((id) => id.startsWith('ap'))).toBe(true);
    expect(apart.some((id) => id.startsWith('tg'))).toBe(false);
    const writes = p.db.log.length;
    r.time += 8 * 3_600_000;
    expect(e.available()).toBe(20);
    expect(readTonight(p.db, r.time)).toBeNull();
    expect(p.db.log.length).toBe(writes);
    await setTonight(p.db, { setting: 'together' }, r.time);
    expect(e.available()).toBe(40);
    await clearTonight(p.db);
    expect(e.available()).toBe(20);
  });

  it('a mood changes the order, not the pool', async () => {
    const r = new TestRaft();
    const p = r.phone(A);
    const deck = testDeck([pack(lineCards(60, (i) => ({ mood: [i % 6 === 0 ? 'cozy' : 'silly'] })))]);
    const e = p.engine(deck);
    await e.deal(1);
    const before = e.available();
    await setTonight(p.db, { mood: 'cozy' }, r.time);
    expect(e.available()).toBe(before);
    expect((await e.deal(5)).every((d) => cardOf(d).mood?.includes('cozy'))).toBe(true);
  });

  it('facts open cards, and an old Raft has history', async () => {
    const r = new TestRaft();
    r.time = 10 * DAY;
    const p = r.phone(A);
    const e = p.engine(testDeck([pack([lineCard(1), lineCard(2, { needs: ['cohabiting'] }), lineCard(3, { needs: ['shared-history'] })])]));
    await e.deal(1);
    expect(e.available()).toBe(1);
    await setFacts(p.db, { home: true });
    expect(e.available()).toBe(2);
    r.time = 180 * DAY;
    expect(e.available()).toBe(3);
  });

  it('toggles, opt-in packs and unlocks change what is dealt and counted', async () => {
    const r = new TestRaft();
    const p = r.phone(A);
    const snow = vi.fn(async () => lineCards(10, undefined, 'sn'));
    const deck = testDeck([pack(lineCards(20)), pack([], { id: 'snow', kind: 'season', optIn: true, count: 10, load: snow }),
      pack(lineCards(5, undefined, 'bd'), { id: 'bond', kind: 'bond', unlock: { bondLevel: 5 } })]);
    const e = p.engine(deck);
    await e.deal(1);
    expect(snow).not.toHaveBeenCalled();
    expect(e.view(p.inputs).total).toBe(20);
    await setPackToggle(p.db, deck.def.id, 'snow', true);
    expect(e.view(p.inputs)).toMatchObject({ total: 30, status: 'loading' });
    expect(idsOf(await e.deal(20)).some((id) => id.startsWith('sn'))).toBe(true);
    p.inputs = { ...p.inputs, bondLevel: 5 };
    await e.deal(1);
    expect(e.view(p.inputs).total).toBe(35);
    expect(idsOf(await e.deal(5, { packs: ['bond'] })).every((id) => id.startsWith('bd'))).toBe(true);
    for (const id of ['core', 'snow', 'bond']) await setPackToggle(p.db, deck.def.id, id, false);
    expect(await e.deal(5)).toEqual([]);
    expect(e.available()).toBe(0);
    // A card dealt before its pack was switched off still resolves.
    expect((await e.resolve(['tt-0001']))[0].source).toBe('pack');
  });

  it('a pack that fails to load is an error until retried', async () => {
    const p = new TestRaft().phone(A);
    let broken = true;
    const e = p.engine(testDeck([pack(lineCards(5), { load: async () => { if (broken) throw new Error('offline'); return lineCards(5); } })]));
    await expect(e.deal(1)).rejects.toBeInstanceOf(DeckLoadError);
    expect(e.view(p.inputs).status).toBe('error');
    broken = false;
    e.retry();
    expect((await e.deal(1)).length).toBe(1);
    expect(e.view(p.inputs).status).toBe('ready');
  });
});

describe('comfort', () => {
  const money = (i: number) => (i % 4 === 0 ? { topics: ['money' as const] } : {});

  it('a fence works at once at home, and on the other phone after sync', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(40, money))]);
    for (const p of [a, b]) await p.engine(deck).deal(1);
    const total = a.engine(deck).view(a.inputs).total;
    b.db.setOnline(false);
    await setFence(b.db, self(b), 'money', true);
    expect(b.engine(deck).available()).toBe(30);
    expect(a.engine(deck).available()).toBe(40);
    b.db.setOnline(true);
    expect(a.engine(deck).available()).toBe(30);
    expect(a.engine(deck).view(a.inputs).total).toBe(total);
    expect(readMyFences(a.db, A).topics.size).toBe(0);
    expect(r.raft.dump(FENCES).every(({ row }) => row.private)).toBe(true);
    expect(a.db.list(FENCES)).toEqual([]);
  });

  it('one partner can never lift what the other still fences, in any order', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(40, money))]);
    for (const p of [a, b]) await p.engine(deck).deal(1);
    const fenced = () => [a, b].map((p) => p.engine(deck).available());
    await setFence(a.db, self(a), 'money', true);
    await setFence(b.db, self(b), 'money', true);
    for (const [first, second] of [[a, b], [b, a]]) {
      first.db.setOnline(false);
      await setFence(first.db, self(first), 'money', false);
      expect(fenced()).toEqual([30, 30]);
      first.db.setOnline(true);
      expect(fenced()).toEqual([30, 30]);
      await setFence(first.db, self(first), 'money', true);
      expect(fenced()).toEqual([30, 30]);
      expect(reconcileOps(second.db, self(second))).toEqual([]);
    }
    await setFence(a.db, self(a), 'money', false);
    await setFence(b.db, self(b), 'money', false);
    expect(fenced()).toEqual([40, 40]);
  });

  it('every write to the private documents says so', async () => {
    const r = new TestRaft();
    const a = r.phone(A);
    await setFence(a.db, self(a), 'loss', true);
    await setFence(a.db, self(a), 'loss', false);
    await setAvoid(a.db, self(a), 'camera', true);
    const writes = a.db.log.filter((op) => op.coll === FENCES);
    expect(writes).toHaveLength(3);
    for (const op of writes) expect(op).toMatchObject({ op: 'merge', opts: { private: true } });
  });

  it('kinds to leave out hide cards for both, even while together', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const deck = testDeck([pack(lineCards(20, (i) => (i <= 5 ? { needs: ['movement'], setting: 'together' } : {})))]);
    for (const p of [a, b]) await p.engine(deck).deal(1);
    await setTonight(a.db, { setting: 'together' }, r.time);
    expect(a.engine(deck).available()).toBe(20);
    await setAvoid(b.db, self(b), 'movement', true);
    expect(a.engine(deck).available()).toBe(15);
    expect(await a.engine(deck).resolve(['tt-0001'])).toEqual([{ id: 'tt-0001', source: 'resting' }]);
  });

  it('the reconciler repairs only my own mark', async () => {
    vi.useFakeTimers();
    try {
      const r = new TestRaft();
      const [a, b] = [r.phone(A), r.phone(B)];
      await setFence(b.db, self(b), 'faith', true);
      await setFence(a.db, self(a), 'money', true);
      const union = a.db.log.find((op) => op.coll !== FENCES)!;
      const shared = () => r.raft.dump(union.coll)[0].row.data as { t: Record<string, Record<string, true>> };
      const [mark] = Object.keys(shared().t.money);
      await a.db.batch([{ op: 'merge', coll: union.coll, id: union.id, patch: { t: { money: { [mark]: null }, work: { [mark]: true } } } }]);
      const stops = [keepReconciled(a.db, self(a), () => a.db.online), keepReconciled(a.db, self(a), () => a.db.online)];
      await vi.advanceTimersByTimeAsync(2000);
      expect(Object.keys(shared().t.money)).toEqual([mark]);
      expect(Object.keys(shared().t.work)).toEqual([]);
      expect(Object.keys(shared().t.faith)).toHaveLength(1);
      stops.forEach((stop) => stop());
      // A device that has not received my private document yet must not touch anything.
      const fresh = new TestRaft().phone(A);
      expect(reconcileOps(fresh.db, self(fresh))).toEqual([]);
    } finally { vi.useRealTimers(); }
  });

  it('warm cards need both, load only then, and rest again at once', async () => {
    const r = new TestRaft();
    const p = r.phone(A);
    const load = vi.fn(async () => lineCards(20, () => ({ heat: 2, topics: ['intimacy'] }), 'wm'));
    const deck = testDeck([pack(lineCards(20)), pack([], { id: 'warm', kind: 'warm', maxHeat: 2, count: 20, load })]);
    const e = p.engine(deck);
    await e.deal(5);
    await e.resolve(['wm-0001', 'tt-0001', 'zz-0001']);
    expect(load).not.toHaveBeenCalled();
    expect(e.view(p.inputs).total).toBe(20);
    expect((await e.resolve(['wm-0001']))[0]).toEqual({ id: 'wm-0001', source: 'resting' });
    p.inputs = { ...p.inputs, heatCap: 2 };
    const warm = (await dealMany(e, 20)).filter((d) => d.id.startsWith('wm'));
    expect(load).toHaveBeenCalledTimes(1);
    expect(warm.length).toBeGreaterThan(0);
    expect(e.view(p.inputs).total).toBe(40);
    p.inputs = { ...p.inputs, heatCap: 1 };
    expect((await e.resolve([warm[0].id]))[0]).toEqual({ id: warm[0].id, source: 'resting' });
    expect((await dealMany(e, 10)).some((d) => d.id.startsWith('wm'))).toBe(false);
  });

  it('a milder card of a warm pack rests on both phones too, whether or not this one had loaded the file', async () => {
    const r = new TestRaft();
    const [a, b] = [r.phone(A), r.phone(B)];
    const mild = pack(lineCards(4, () => ({ heat: 1 }), 'wm'), { id: 'warm', kind: 'warm', maxHeat: 2 });
    // The same bundle on two devices: each has its own pack object, so nothing is shared through the loader.
    const deckOf = () => ({ def: { ...deck.def, packs: deck.def.packs.map((x) => ({ ...x })) } });
    const deck = testDeck([pack(lineCards(10)), mild]);
    const [ea, eb] = [a.engine(deckOf()), b.engine(deckOf())];
    a.inputs = { ...a.inputs, heatCap: 2 };
    expect((await ea.resolve(['wm-0001']))[0].source).toBe('pack');
    a.inputs = { ...a.inputs, heatCap: 1 };
    expect(await ea.resolve(['wm-0001'])).toEqual([{ id: 'wm-0001', source: 'resting' }]);
    expect(await eb.resolve(['wm-0001'])).toEqual(await ea.resolve(['wm-0001']));
  });

  it('a pack that cannot be fetched does not blank the cards that can', async () => {
    const p = new TestRaft().phone(A);
    const e = p.engine(testDeck([pack(lineCards(5)), pack([], { id: 'snow', kind: 'season', optIn: true, load: async () => { throw new Error('gone'); } })]));
    expect((await e.resolve(['tt-0001']))[0].source).toBe('pack');
    expect(e.resolvable(['tt-0001'], p.inputs)).toBe('ready');
    await expect(e.resolve(['tt-0001', 'sn-0001'])).rejects.toBeInstanceOf(DeckLoadError);
    expect(e.resolvable(['sn-0001'], p.inputs)).toBe('error');
  });

  it('a card this version does not know is stale, not an error', async () => {
    const e = new TestRaft().phone(A).engine(testDeck([pack(lineCards(5))]));
    expect(await e.resolve(['zz-0001', 'btl_gone'])).toEqual([{ id: 'zz-0001', source: 'resting', stale: true }, { id: 'btl_gone', source: 'resting' }]);
  });
});

it('two phones: the whole evening of acceptance item 20', async () => {
  const r = new TestRaft();
  const [a, b] = [r.phone(A), r.phone(B)];
  const deck = testDeck([pack(lineCards(120, (i) => (i % 3 === 0 ? { topics: ['money'] } : {})))]);
  const [ea, eb] = [a.engine(deck), b.engine(deck)];
  b.db.setOnline(false);
  const rounds = [await ea.deal(5), await ea.deal(5)];
  const ten = rounds.flat();
  expect(new Set(idsOf(ten)).size).toBe(10);
  await a.db.batch(rounds.map((d, i) => ({ op: 'set' as const, coll: 'party-test.rounds', id: `r${i}`, data: { ids: idsOf(d) } })));
  const loved = ten.find((d) => !cardOf(d).topics)!;
  await ea.heart(loved.id, true);
  await bottle(a, r, deck, 'note', 'Where did we lose the umbrella?');
  await setFence(b.db, self(b), 'money', true);
  const five = await eb.deal(5);
  expect(five).toHaveLength(5);
  expect(five.some((d) => cardOf(d).topics)).toBe(false);
  b.db.setOnline(true);

  const stored = b.db.list<{ ids: string[] }>('party-test.rounds').flatMap((d) => d.data.ids);
  expect(stored).toEqual(idsOf(ten));
  const [onA, onB] = [await ea.resolve(stored), await eb.resolve(stored)];
  expect(onB).toEqual(onA);
  expect(ten.some((d) => cardOf(d).topics)).toBe(true);
  onB.forEach((d, i) => {
    if (cardOf(ten[i]).topics) expect(d).toEqual({ id: ten[i].id, source: 'resting' });
    else expect(cardOf(d)).toEqual(cardOf(ten[i]));
  });
  expect(idsOf(five).filter((id) => stored.includes(id))).toEqual([]);
  expect(bottleShelf(b.db, deck.def.id, B)).toEqual({ mine: [], partnerWaiting: 1, shared: [] });
  expect(readMyFences(a.db, A)).toEqual({ topics: new Set(), avoids: new Set() });
  const [va, vb] = [ea.view(a.inputs), eb.view(b.inputs)];
  expect([va.seen, va.total, va.progress]).toEqual([vb.seen, vb.total, vb.progress]);
  expect(va.seen).toBeGreaterThan(0);
  await eb.heart(loved.id, true);
  expect([ea.view(a.inputs).hearts.ours, eb.view(b.inputs).hearts.ours]).toEqual([new Set([loved.id]), new Set([loved.id])]);
  const washed = (await dealMany(eb, 12)).find((d) => d.source === 'custom');
  expect(washed).toMatchObject({ id: 'btl_note', authorId: A, card: { text: 'Where did we lose the umbrella?' } });
});
