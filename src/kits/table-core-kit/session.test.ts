import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeServer, pass } from './fixtures/fakePort';
import type { FakePhone } from './fixtures/fakePort';
import { ROBIN, SAM, T0 } from './fixtures/match';
import { CARD_BASE, peekDraw } from './fixtures/peekDraw';
import { both, pebbles } from './fixtures/pebbles';
import type { AnyTableGame } from './machine';
import { createMatchOn, tidyMatches } from './matches';
import { summarize } from './matches.logic';
import { settleResults } from './results';
import { MatchSession } from './session';
import type { IndexDoc, ResultRecord, SessionOptions, TableMatchDoc } from './types';

let server: FakeServer;
let sam: FakePhone;
let robin: FakePhone;
let open: (() => void)[] = [];
const take = (n: number) => ({ take: n });

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  server = new FakeServer();
  sam = server.phone(SAM);
  robin = server.phone(ROBIN);
  open = [];
});
afterEach(async () => {
  for (const close of open) close();
  await pass(5000);
  vi.useRealTimers();
});

async function create(game: AnyTableGame, rules: unknown, first: 0 | 1 = 0): Promise<string> {
  const made = createMatchOn(sam, game, { mode: 'partner', rules, first });
  await pass();
  return (await made).matchId;
}
async function enter(phone: FakePhone, game: AnyTableGame, id: string, opts?: SessionOptions<any, any, any>): Promise<MatchSession & { leave(): void }> {
  const s = new MatchSession(phone, game, id, opts) as MatchSession & { leave(): void };
  s.leave = s.mount();
  open.push(s.leave);
  await pass(20);
  return s;
}
const see = (s: MatchSession) => s.getSnapshot();
/** Starts something and lets time pass until it is done. */
async function run<T>(p: Promise<T>, ms = 100): Promise<T> {
  await pass(ms);
  return p;
}
const inbox = (who: string) => [...server.inbox.values()].filter((n) => n.to === who);
const docOf = (game: AnyTableGame, id: string) => server.doc<TableMatchDoc>(`${game.id}.matches`, id)!;

/** Plays alternately until the pile is empty; both sessions must be open. */
async function playOut(a: MatchSession, b: MatchSession, moves: number[]): Promise<void> {
  for (const [i, n] of moves.entries()) {
    const s = i % 2 ? b : a;
    see(s).markSeen();
    const r = await run(see(s).play(take(n)));
    expect(r).toMatchObject({ ok: true });
  }
}

describe('starting', () => {
  it('stores the match and its row, and tells the partner when they start', async () => {
    const id = await create(pebbles, { pile: 9 }, 1);
    expect(docOf(pebbles, id).players).toEqual([SAM, ROBIN]);
    expect(server.doc<IndexDoc>('table-core-kit.index', id)).toMatchObject({ awaiting: [ROBIN], commitNo: 0 });
    expect(inbox(ROBIN)).toEqual([expect.objectContaining({ kind: 'turn', key: `turn:${id}`, title: 'Your turn in Four in a Row', body: 'Sam set up a new game.', link: `/f/table-four-in-a-row/?m=${id}` })]);
    await create(pebbles, { pile: 9 }, 0);
    expect(server.sent).toHaveLength(1);
  });
  it('rejects with a reason', async () => {
    const no = (o: object) => expect(createMatchOn(sam, pebbles, { mode: 'partner', rules: { pile: 3 }, ...o } as never)).rejects;
    await no({ mode: 'team' }).toMatchObject({ reason: 'unavailable' });
    await no({ mode: 'solo' }).toMatchObject({ reason: 'unavailable' });
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    await no({ rules: { pile: 0 } }).toMatchObject({ reason: 'setup' });
    sam.setOnline(false);
    await no({}).toMatchObject({ reason: 'offline' });
    sam.setOnline(true);
    server.members.pop();
    await no({}).toMatchObject({ reason: 'unpaired' });
  });
  it('opens as loading, then missing when there is no such match', async () => {
    const s = new MatchSession(sam, pebbles, 'nope');
    expect(see(s).phase).toBe('loading');
    open.push(s.mount());
    await pass();
    expect(see(s).phase).toBe('missing');
  });
});

describe('a move', () => {
  it('shows at once, then everywhere', async () => {
    const id = await create(pebbles, { pile: 9 });
    const a = await enter(sam, pebbles, id);
    expect(see(a)).toMatchObject({ phase: 'active', me: 0, myTurn: true, commitNo: 0, busy: false, legal: [take(1), take(2), take(3)] });
    const p = see(a).play(take(2), { note: 'For you' });
    expect(see(a)).toMatchObject({ busy: true, myTurn: false, toMove: 1, commitNo: 1, view: { pile: 7 }, legal: [], justPlayed: { by: 'me', events: [{ t: 'take', count: 2 }] } });
    const key = see(a).justPlayed!.key;
    expect(await run(see(a).play(take(1)))).toMatchObject({ ok: false, reason: 'busy' });
    expect(await run(p)).toEqual({ ok: true, commitNo: 1, events: [{ t: 'take', seat: 0, count: 2 }], finished: false });
    expect(see(a)).toMatchObject({ busy: false, commitNo: 1, scores: [2, 0], justPlayed: { key } });
    expect(inbox(ROBIN)).toHaveLength(1);
    expect(inbox(ROBIN)[0]!.body).toBe('Sam made a move and left a postcard.');
    expect(server.all('table-four-in-a-row.turns')).toEqual([{ matchId: id, n: 1, seat: 0, by: SAM, move: '2', at: expect.any(Number), note: 'For you' }]);
  });
  it('keeps the identity of the snapshot and the view between changes', async () => {
    const id = await create(pebbles, { pile: 9 });
    const a = await enter(sam, pebbles, id);
    expect(see(a)).toBe(see(a));
    const { view, legal } = see(a);
    await run(sam.merge('table-four-in-a-row.matches', id, { rematchId: 'z' }));
    expect(see(a).view).toBe(view);
    expect(see(a).legal).toBe(legal);
  });
  it('explains refusals', async () => {
    const id = await create(pebbles, { pile: 9 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    expect(await run(see(a).play(take(8)))).toEqual({ ok: false, reason: 'illegal', message: 'Take one, two or three pebbles.' });
    expect(await run(see(b).play(take(1)))).toEqual({ ok: false, reason: 'not-your-turn', message: "Hold on — it's Sam's go." });
    sam.setOnline(false);
    expect(see(a).online).toBe(false);
    expect(await run(see(a).play(take(1)))).toMatchObject({ reason: 'offline' });
    expect(see(a)).toMatchObject({ commitNo: 0, justPlayed: null });
  });
  it('tells the partner once per flip, however many commits it took', async () => {
    const id = await create(pebbles, { pile: 20, again: 1 });
    const a = await enter(sam, pebbles, id);
    for (const n of [1, 1, 2]) await run(see(a).play(take(n)));
    expect(server.sent).toHaveLength(1);
    const b = await enter(robin, pebbles, id);
    expect(see(b).catchUp).toMatchObject({ key: `${id}:1-3`, by: SAM, live: false, lines: ['Sam takes 1.', 'Sam takes 1.', 'Sam takes 2.'] });
  });
});

describe('conflicts', () => {
  it('retries over a seen marker that got there first', async () => {
    const id = await create(pebbles, { pile: 20, again: 1 });
    const a = await enter(sam, pebbles, id);
    await run(see(a).play(take(1)));
    sam.beforeCas = () => server.broadcast(server.apply([{ op: 'merge', coll: 'table-four-in-a-row.matches', id, patch: { table: { seen: { [ROBIN]: 1 } } } }], ROBIN)!);
    expect(await run(see(a).play(take(2)))).toMatchObject({ ok: true, commitNo: 2 });
    expect(docOf(pebbles, id).table.seen).toEqual({ [SAM]: 2, [ROBIN]: 1 });
  });
  it('waits for its own seen marker before it commits', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    await run(see(a).play(take(1)));
    await pass(30_000);
    const b = await enter(robin, pebbles, id);
    see(b).markSeen();
    expect(await run(see(b).play(take(1)))).toMatchObject({ ok: true, commitNo: 2 });
    expect(robin.batches).toBe(2); // the marker and one commit: no failed attempt in between
  });
  it('lets both partners act at the same moment', async () => {
    const id = await create(both, {});
    const a = await enter(sam, both, id);
    const b = await enter(robin, both, id);
    const [x, y] = await run(Promise.all([see(a).play({ v: 3 }), see(b).play({ v: 1 })]), 300);
    expect(x).toMatchObject({ ok: true });
    expect(y).toMatchObject({ ok: true });
    for (const s of [a, b]) expect(see(s)).toMatchObject({ phase: 'over', view: { set: [3, 1] }, outcome: { winner: 0 }, notice: null });
    expect(server.all('table-mancala.turns').map((t) => t.n).sort()).toEqual([1, 2]);
  });
  it('gives way when the partner called it first', async () => {
    const id = await create(pebbles, { pile: 60 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await playOut(a, b, [1, 1, 1, 1, 1, 1, 1, 1]);
    see(a).markSeen();
    server.latency = 20;
    const mine = see(a).play(take(1));
    await pass(1); // Sam's write is on its way, slowly
    server.latency = 1;
    const theirs = see(b).resign();
    const [r] = await run(Promise.all([mine, theirs]), 400);
    expect(r).toMatchObject({ ok: false, reason: 'stale' });
    expect(see(a)).toMatchObject({ phase: 'over', outcome: { kind: 'win', winner: 0, reason: 'called' }, notice: { kind: 'stale' }, justPlayed: null });
    expect(server.all('table-four-in-a-row.turns')).toHaveLength(8);
  });
});

describe('catch-up and undo across two phones', () => {
  it('shows only the final move, and leaves one item in the inbox', async () => {
    const id = await create(pebbles, { pile: 20 });
    robin.setOnline(false);
    const a = await enter(sam, pebbles, id);
    await run(see(a).play(take(1)));
    expect(see(a).canUndo).toBe('free');
    expect(await run(see(a).undo())).toBe(true);
    expect(see(a)).toMatchObject({ myTurn: true, commitNo: 1, view: { pile: 20 }, justPlayed: null, canUndo: 'no' });
    expect(inbox(ROBIN)).toHaveLength(0);
    await run(see(a).play(take(3)));
    expect(inbox(ROBIN)).toHaveLength(1);
    expect(server.all('table-four-in-a-row.turns').map((t) => t.n)).toEqual([2]);

    robin.setOnline(true);
    const b = await enter(robin, pebbles, id);
    expect(see(b).catchUp).toMatchObject({ key: `${id}:2-2`, events: [{ t: 'take', count: 3 }], live: false });
    const { catchUp } = see(b);
    expect(see(b).catchUp).toBe(catchUp);
    see(b).markSeen();
    expect(see(b).catchUp).toBeNull();
    await pass();
    expect(docOf(pebbles, id).table.seen[ROBIN]).toBe(2);
    expect(see(a).canUndo).toBe('ask');

    await run(see(b).play(take(2)));
    expect(inbox(ROBIN)).toHaveLength(0);
    expect(inbox(SAM)).toHaveLength(1);
    expect(see(a).catchUp).toMatchObject({ key: `${id}:3-3`, live: true, lines: ['Robin takes 2.'] });
  });
  it('holds the seen marker of a live move back for the undo window', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    expect(see(a).partnerHere).toBe(true);
    await run(see(a).play(take(1)));
    expect(see(a).canUndo).toBe('live');
    see(b).markSeen();
    expect(see(b).catchUp).toBeNull();
    await pass(1000);
    expect(docOf(pebbles, id).table.seen[ROBIN]).toBeUndefined();
    expect(await run(see(a).undo())).toBe(true);
    expect(see(b)).toMatchObject({ catchUp: null, view: { pile: 20 }, notice: { kind: 'retracted', text: 'Sam took that one back.' } });
    see(b).dismissNotice();
    expect(see(b).notice).toBeNull();
    await pass(5000);
    expect(docOf(pebbles, id).table.seen[ROBIN]).toBeUndefined();

    await run(see(a).play(take(2)));
    expect(see(b).catchUp).toMatchObject({ key: `${id}:2-2`, live: true });
    see(b).markSeen();
    await pass(3000);
    expect(see(a).canUndo).toBe('free');
    await pass(1000);
    expect(docOf(pebbles, id).table.seen[ROBIN]).toBe(2);
    expect(see(a).canUndo).toBe('ask');
    expect(await run(see(a).undo())).toBe(false);
  });
  it('loses the race when the partner looks first', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    await run(see(a).play(take(1)));
    sam.beforeCas = () => server.broadcast(server.apply([{ op: 'merge', coll: 'table-four-in-a-row.matches', id, patch: { table: { seen: { [ROBIN]: 1 } } } }], ROBIN)!);
    expect(await run(see(a).undo())).toBe(false);
    expect(see(a)).toMatchObject({ canUndo: 'ask', asking: null, view: { pile: 19 } });
  });
  it('replays only the new part of a run I am watching live', async () => {
    const id = await create(pebbles, { pile: 20, again: 1 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await run(see(a).play(take(1)));
    expect(see(b).catchUp!.key).toBe(`${id}:1-1`);
    see(b).markSeen();
    await run(see(a).play(take(2)));
    expect(see(b).catchUp).toMatchObject({ key: `${id}:2-2`, events: [{ count: 2 }] });
  });
  it('stores the marker when the partner leaves early', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await run(see(a).play(take(1)));
    see(b).markSeen();
    b.leave();
    await pass();
    expect(docOf(pebbles, id).table.seen[ROBIN]).toBe(1);
    expect(see(a).partnerHere).toBe(false);
  });
});

describe('a hidden game', () => {
  it('never shows a card that is not mine', async () => {
    const id = await create(peekDraw, {});
    const a = await enter(sam, peekDraw, id);
    const b = await enter(robin, peekDraw, id);
    const mine = await run(see(a).play({ t: 'draw' }));
    expect(mine).toMatchObject({ ok: true, events: [{ t: 'draw', seat: 0, secret: { card: expect.any(Number) } }] });
    expect(see(a).canUndo).toBe('no');
    if (!mine.ok) throw new Error(mine.message);
    expect(see(a).describe(mine.events[0]!)).toMatch(/^Sam draws card 7\d\d\.$/);
    const leaks = (x: unknown) => JSON.stringify(x).match(/7\d\d/g)?.filter((n) => Number(n) >= CARD_BASE && Number(n) < CARD_BASE + 12) ?? [];
    expect(leaks(see(b).view)).toEqual([]);
    expect(leaks(see(b).catchUp)).toEqual([]);
    expect(see(b).catchUp!.lines).toEqual(['Sam draws a card.']);
    expect(leaks(await run(see(b).history()))).toEqual([]);
    expect((await run(see(b).history()))[0]).toMatchObject({ n: 1, move: null, by: SAM });
    expect(leaks(await run(see(b).stateAt(1)))).toEqual([]);
    expect(see(b).fair).not.toHaveProperty('finalState');
    const stored = JSON.stringify(docOf(peekDraw, id));
    expect(stored).toContain('$sealed');
    expect(stored).not.toMatch(/hands|stock/);

    see(b).markSeen();
    await run(see(b).play({ t: 'draw' }));
    expect(leaks(see(b).view)).toHaveLength(1);
    see(a).markSeen();
    await run(see(a).play({ t: 'stop' }));
    see(b).markSeen();
    await run(see(b).play({ t: 'stop' }));
    expect(see(a)).toMatchObject({ phase: 'over', toMove: null });
    expect(see(a).fair.finalState).toEqual(see(b).fair.finalState);
    expect((await run(see(b).history())).map((t) => t.move)).toEqual([{ t: 'draw' }, { t: 'draw' }, { t: 'stop' }, { t: 'stop' }]);
    expect(await run(see(a).fair.verify())).toEqual({ ok: true, commitsChecked: 4 });
  });
});

describe('history', () => {
  it('replays the log with notes, reactions and gaps from undone moves', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await run(see(a).play(take(3)));
    await run(see(a).undo());
    await run(see(a).play(take(1), { note: 'hello' }));
    see(b).markSeen();
    await run(see(b).play(take(2)));
    await run(see(b).react(2, 'heart'));
    const log = await run(see(a).history());
    expect(log.map((t) => [t.n, t.by, t.move, t.note, t.reactions])).toEqual([
      [2, SAM, take(1), 'hello', { [ROBIN]: 'heart' }], [3, ROBIN, take(2), undefined, undefined],
    ]);
    expect(log[1]!.events).toEqual([{ t: 'take', seat: 1, count: 2 }]);
    await run(see(b).react(2, 'heart'));
    expect((await run(see(a).history()))[0]).not.toHaveProperty('reactions');
    const piles = await Promise.all([0, 1, 2, 3].map((n) => run(see(a).stateAt(n), 1)));
    expect(piles.map((s) => s.pile)).toEqual([20, 20, 19, 17]);
    expect(await run(see(a).fair.verify())).toEqual({ ok: true, commitsChecked: 2 });
  });
  it('notices a position that does not follow from its moves', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    await run(see(a).play(take(3)));
    await run(sam.merge('table-four-in-a-row.matches', id, { table: { game: { pile: 4 } } }));
    expect(await run(see(a).fair.verify())).toMatchObject({ ok: false, commitsChecked: 1 });
    await run(sam.merge('table-four-in-a-row.turns', `${id}.0001`, { move: '9' }));
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    expect(await run(see(a).fair.verify())).toMatchObject({ ok: false, firstBad: 1 });
  });
});

describe('forced moves', () => {
  it('are played for me after a moment, once, with a notice', async () => {
    // the follow-up is skipped because Robin's phone has turned auto-play on only after Sam's move
    await run(robin.set('table-core-kit.comfort', ROBIN, { autoForced: false }));
    const id = await create(pebbles, { pile: 20, blocks: 3 });
    const a = await enter(sam, pebbles, id);
    await run(see(a).play(take(3)));
    const b = await enter(robin, pebbles, id);
    see(b).markSeen();
    await pass(2000);
    expect(see(b)).toMatchObject({ myTurn: true, commitNo: 1 });
    await run(robin.merge('table-core-kit.comfort', ROBIN, { autoForced: true }));
    expect(see(b).commitNo).toBe(1);
    await pass(700);
    expect(see(b)).toMatchObject({ commitNo: 2, myTurn: false, justPlayed: { by: 'auto' }, notice: { kind: 'forced' } });
    expect(docOf(pebbles, id).table.liveBy).toEqual({ [SAM]: 1 });
    // taking it back does not start it again
    expect(await run(see(b).undo())).toBe(true);
    await pass(3000);
    expect(see(b)).toMatchObject({ commitNo: 2, myTurn: true });
  });
  it('travel with the move that causes them', async () => {
    const id = await create(pebbles, { pile: 20, blocks: 3 });
    const a = await enter(sam, pebbles, id);
    expect(await run(see(a).play(take(3)))).toMatchObject({ commitNo: 2, events: [{ t: 'take' }, { t: 'pass', seat: 1 }] });
    expect(see(a).myTurn).toBe(true);
    expect(server.sent).toHaveLength(0);
  });
});

describe('requests and the shelf', () => {
  it('offers, declines and accepts a draw', async () => {
    const id = await create(pebbles, { pile: 60 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await playOut(a, b, [1, 1, 1, 1, 1, 1, 1, 1]);
    expect(see(a).canOfferDraw).toBe(true);
    await run(see(a).offerDraw());
    expect(see(a)).toMatchObject({ asking: { kind: 'draw', mine: true }, canOfferDraw: false });
    expect(see(b).asking).toEqual({ kind: 'draw', mine: false });
    expect(inbox(ROBIN).find((n) => n.key === `ask:${id}`)!.title).toBe('Sam suggests calling Four in a Row a draw');
    await run(see(b).answerDraw(false));
    expect(see(a)).toMatchObject({ asking: null, canOfferDraw: false, notice: { kind: 'declined' } });
    expect(inbox(ROBIN).find((n) => n.key === `ask:${id}`)).toBeUndefined();
    await run(see(b).offerDraw());
    await run(see(a).answerDraw(true));
    for (const s of [a, b]) expect(see(s)).toMatchObject({ phase: 'over', outcome: { kind: 'draw', reason: 'agreed' } });
    expect(server.doc<ResultRecord>('table-core-kit.results', id)).toMatchObject({ outcome: { kind: 'draw' }, rewarded: true });
  });
  it('shelves on both phones and tells whoever is to move when it returns', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await run(see(a).play(take(1)));
    expect(inbox(ROBIN)).toHaveLength(1);
    await run(see(a).shelve());
    expect(see(a)).toMatchObject({ phase: 'shelved', myTurn: false, notice: null });
    expect(see(b)).toMatchObject({ phase: 'shelved', notice: { kind: 'shelved' }, view: { pile: 19 } });
    expect(inbox(ROBIN)).toHaveLength(0);
    expect(await run(see(b).play(take(1)))).toMatchObject({ reason: 'shelved' });
    server.sent = [];
    await run(see(a).unshelve());
    expect(server.sent).toEqual([expect.objectContaining({ kind: 'turn', to: ROBIN, body: 'Sam brought this one back to the table.' })]);
    expect(see(b).phase).toBe('active');
  });
  it('starts the quiet days again when a match comes back', async () => {
    const day = 86_400_000;
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    const quiet = () => summarize(id, server.doc<IndexDoc>('table-core-kit.index', id)!, SAM, sam.now()).quiet;
    vi.setSystemTime(T0 + 15 * day);
    expect(quiet()).toBe(true);
    await run(see(a).shelve());
    vi.setSystemTime(T0 + 40 * day);
    expect(quiet()).toBe(false);
    await run(see(a).unshelve());
    expect(quiet()).toBe(false);
    vi.setSystemTime(T0 + 55 * day);
    expect(quiet()).toBe(true);
  });
  it('lets a seen move be taken back by request', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    await expect(see(a).askTakeback()).resolves.toBeUndefined(); // nothing to ask about yet
    expect(see(a).asking).toBeNull();
    await run(see(a).play(take(3)));
    await pass(5000);
    const b = await enter(robin, pebbles, id);
    see(b).markSeen();
    await pass(50);
    expect(see(a).canUndo).toBe('ask');
    expect(await run(see(a).undo())).toBe(false);
    expect(see(a)).toMatchObject({ asking: { kind: 'takeback', mine: true }, view: { pile: 17 } });
    expect(see(b).asking).toEqual({ kind: 'takeback', mine: false });
    expect(inbox(ROBIN).find((n) => n.key === `ask:${id}`)!.title).toBe('Sam asks: may I take that last move back?');

    await run(see(b).answerTakeback(false));
    expect(see(a)).toMatchObject({ asking: null, view: { pile: 17 }, notice: { kind: 'declined' } });
    expect(see(a).notice!.text).not.toMatch(/draw/i);

    await run(see(a).askTakeback());
    await run(see(b).answerTakeback(true));
    for (const s of [a, b]) expect(see(s)).toMatchObject({ asking: null, view: { pile: 20 }, toMove: 0, catchUp: null, notice: null });
    expect(docOf(pebbles, id).table.oops).toEqual({ [SAM]: 1 });
    expect(server.all('table-four-in-a-row.turns')).toEqual([]);
    expect(inbox(SAM).map((n) => n.kind)).toEqual(['turn']);
    expect(inbox(ROBIN)).toEqual([]);
    expect(await run(see(a).play(take(1)))).toMatchObject({ ok: true, commitNo: 2 });
  });
});

describe('the end', () => {
  const finish = [1, 1, 1, 1, 1, 1, 1, 3];
  it('writes one record and settles each side once', async () => {
    const id = await create(pebbles, { pile: 10 });
    const feats = vi.fn(() => [{ id: 'triple', line: 'A triple to finish', feed: true }, { id: 'quiet', line: 'x', feed: false }]);
    const a = await enter(sam, pebbles, id, { feats });
    const b = await enter(robin, pebbles, id, { feats });
    await playOut(a, b, finish);
    await pass(500);
    await Promise.all([a.idle(), b.idle()]);
    const record = server.doc<ResultRecord>('table-core-kit.results', id)!;
    expect(record).toMatchObject({ rewarded: true, passport: true, feats: ['triple', 'quiet'], featLines: ['A triple to finish'], featsDone: true, outcome: { winner: 1 } });
    expect(Object.keys(record.settled!).sort()).toEqual([ROBIN, SAM]);
    expect(feats).toHaveBeenCalledTimes(1);
    expect((feats.mock.calls[0] as unknown[])[1]).toHaveLength(8);
    const shells = [...server.grants.values()].filter((g) => g.key.includes(':shells:'));
    expect(shells.map((g) => [g.key, g.shells, g.xp]).sort()).toEqual([[`table:${id}:shells:${ROBIN}`, 4, 0], [`table:${id}:shells:${SAM}`, 4, 0]]);
    expect([...server.grants.keys()].filter((k) => k.endsWith(':bond'))).toEqual([`table:${id}:bond`]);
    expect([...server.grants.keys()].filter((k) => k.startsWith('table:passport')).sort()).toEqual(
      ['table:passport:table-four-in-a-row', `table:passport:table-four-in-a-row:${ROBIN}`, `table:passport:table-four-in-a-row:${SAM}`]);
    expect([...server.feed.values()]).toEqual([
      'finished Four in a Row — this one goes to Robin, 6 – 4 · A triple to finish', 'stamped Four in a Row in the Table Passport',
    ]);
    expect(inbox(SAM)).toEqual([expect.objectContaining({ kind: 'info', key: `over:${id}`, title: 'Four in a Row goes to Robin' })]);
    expect(inbox(ROBIN)).toEqual([]);

    const paid = server.grants.size;
    const grant = vi.spyOn(sam, 'grant');
    await run(settleResults(sam));
    const other = server.phone(SAM); // a second device of the same member
    other.setOnline(true);
    await run(settleResults(other));
    expect(grant).not.toHaveBeenCalled();
    expect(server.grants.size).toBe(paid);
  });
  it('settles my side when I open the match later', async () => {
    const id = await create(pebbles, { pile: 10 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await playOut(a, b, finish.slice(0, 7));
    a.leave();
    sam.setOnline(false);
    see(b).markSeen();
    await run(see(b).play(take(3)));
    await b.idle();
    expect(server.grants.has(`table:${id}:shells:${SAM}`)).toBe(false);
    sam.setOnline(true);
    await sam.load();
    await pass(50);
    const again = await enter(sam, pebbles, id);
    await pass(100);
    await again.idle();
    expect(see(again)).toMatchObject({ phase: 'over', outcome: { winner: 1 } });
    expect(server.grants.get(`table:${id}:shells:${SAM}`)!.shells).toBe(4);
    expect(see(again).catchUp).toMatchObject({ by: ROBIN, live: false });
  });
  it('settles without feats when the finishing phone never came back', async () => {
    const id = await create(pebbles, { pile: 10 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await playOut(a, b, finish.slice(0, 7));
    vi.spyOn(robin, 'merge').mockImplementation(() => new Promise(() => undefined));
    see(b).markSeen();
    const last = see(b).play(take(3));
    await pass(1000);
    expect(await last).toMatchObject({ ok: true, finished: true });
    expect(server.grants.size).toBe(0);
    await pass(61_000);
    expect([...server.grants.keys()]).toContain(`table:${id}:shells:${SAM}`);
  });
  it('is only put away when it is called early', async () => {
    const id = await create(pebbles, { pile: 60 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await playOut(a, b, [1, 1]);
    await run(see(a).resign());
    await pass(70_000);
    expect(see(b)).toMatchObject({ phase: 'over', calledOff: true, outcome: null });
    expect(docOf(pebbles, id).status).toBe('abandoned');
    expect(server.all('table-core-kit.results')).toEqual([]);
    expect([server.grants.size, server.feed.size, server.plays.size]).toEqual([0, 0, 0]);
    expect(inbox(ROBIN)[0]!.title).toBe('Sam put Four in a Row away');
  });
  it('counts when it is called late, without a feed line about the game', async () => {
    const id = await create(pebbles, { pile: 60 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await playOut(a, b, [1, 1, 1, 1, 1, 1, 1, 1]);
    await run(see(b).resign());
    await pass(500);
    expect(server.doc<ResultRecord>('table-core-kit.results', id)).toMatchObject({ called: true, outcome: { winner: 0 } });
    expect(server.grants.get(`table:${id}:shells:${SAM}`)!.shells).toBe(server.grants.get(`table:${id}:shells:${ROBIN}`)!.shells);
    expect(server.feed.has(`table:${id}:result`)).toBe(false);
    expect(inbox(SAM)[0]!.title).toBe('Robin called it — Four in a Row is yours');
  });
  it('lands both partners in one rematch, the loser starting', async () => {
    const id = await create(pebbles, { pile: 10 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await expect(see(a).rematch()).rejects.toMatchObject({ reason: 'unavailable' });
    await playOut(a, b, finish);
    await pass(500);
    const [x, y] = await run(Promise.all([see(a).rematch(), see(b).rematch()]), 300);
    expect(x).toEqual({ matchId: `${id}-r2` });
    expect(y).toEqual(x);
    expect(see(a).rematchId).toBe(x.matchId);
    const next = docOf(pebbles, x.matchId);
    expect(next).toMatchObject({ seriesId: id, seriesGame: 2, turn: 0, table: { firstSeat: 0, rules: { pile: 10 } } });
    // the second result of the same game does not stamp the passport again
    const c = await enter(sam, pebbles, x.matchId);
    const d = await enter(robin, pebbles, x.matchId);
    await playOut(c, d, finish);
    await pass(500);
    expect(server.doc<ResultRecord>('table-core-kit.results', x.matchId)).not.toHaveProperty('passport');
  });
});

describe('trouble', () => {
  it('opens an older version as an error that can be put away', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, { ...pebbles, version: 4 }, id);
    expect(see(a)).toMatchObject({ phase: 'error', errorKind: 'version', view: undefined, legal: [], myTurn: false });
    expect(await run(see(a).play(take(1)))).toMatchObject({ ok: false });
    await run(see(a).resign());
    expect(docOf(pebbles, id).status).toBe('abandoned');
  });
  it('survives damaged documents and failing engines', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const id = await create(peekDraw, {});
    await run(sam.merge('table-deciders.matches', id, { table: { game: { $sealed: 'aZZZZ' } } }));
    const a = await enter(sam, peekDraw, id);
    expect(see(a)).toMatchObject({ phase: 'error', errorKind: 'corrupt' });
    await run(sam.set('table-deciders.matches', 'bad', { players: [SAM, ROBIN], status: 'active', table: 3 }));
    const c = await enter(sam, peekDraw, 'bad');
    expect(see(c)).toMatchObject({ phase: 'error', errorKind: 'corrupt' });
    await run(see(c).resign());
    expect(docOf(peekDraw, 'bad').status).toBe('abandoned');
    const ok = await create(pebbles, { pile: 20 });
    const b = await enter(sam, { ...pebbles, legalMoves: () => { throw new Error('bug'); } }, ok);
    expect(see(b)).toMatchObject({ phase: 'error', errorKind: 'engine' });
    quiet.mockRestore();
  });
  it('comes back from losing the connection in the middle of a move', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    const p = see(a).play(take(1));
    sam.setOnline(false);
    expect(await run(p)).toMatchObject({ ok: false, reason: 'offline' });
    expect(see(a)).toMatchObject({ busy: false, commitNo: 0, view: { pile: 20 }, notice: { kind: 'offline' } });
    sam.setOnline(true);
    expect(await run(see(a).play(take(1)))).toMatchObject({ ok: true, commitNo: 1 });
  });
});

describe('ghost moves', () => {
  it('show what the partner is lining up, for a while', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    see(a).sendGhost(take(1));
    see(a).sendGhost(take(2));
    see(a).sendGhost(take(3));
    expect(see(b).ghost).toEqual(take(1));
    await pass(250);
    expect(see(b).ghost).toEqual(take(3));
    await pass(4100);
    expect(see(b).ghost).toBeNull();
    see(a).sendGhost(take(2));
    await run(see(a).play(take(2)));
    expect(see(b).ghost).toBeNull();
  });
  it('are never sent in hidden games', async () => {
    const id = await create(peekDraw, {});
    const a = await enter(sam, peekDraw, id);
    const b = await enter(robin, peekDraw, id);
    see(a).sendGhost({ t: 'stop' });
    await pass(300);
    expect(see(b).ghost).toBeNull();
  });
});

describe('housekeeping', () => {
  it('removes finished matches after 60 days and keeps everything else', async () => {
    const day = 86_400_000;
    const id = await create(pebbles, { pile: 10 });
    const kept = await create(pebbles, { pile: 10 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await playOut(a, b, [1, 1, 1, 1, 1, 1, 1, 3]);
    a.leave();
    b.leave();
    await pass(1000);
    expect(await run(tidyMatches(sam))).toBe(0);
    vi.setSystemTime(T0 + 61 * day);
    expect(await run(tidyMatches(sam))).toBe(10);
    expect(server.all('table-four-in-a-row.turns')).toEqual([]);
    expect(docOf(pebbles, id)).toBeUndefined();
    expect(docOf(pebbles, kept)).toBeDefined();
    expect(server.doc('table-core-kit.results', id)).toBeDefined();
  });
});
