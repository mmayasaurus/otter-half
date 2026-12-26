// Bad connections, phones that die at the wrong moment, and what each partner may see before the server agrees.
import { describe, expect, it, vi } from 'vitest';
import { MESSAGES } from './copy';
import { pass } from './fixtures/fakePort';
import { ROBIN, SAM, T0 } from './fixtures/match';
import { peekDraw } from './fixtures/peekDraw';
import { both, pebbles } from './fixtures/pebbles';
import { create, docOf, enter, inbox, playOut, robin, run, sam, see, server, take } from './fixtures/twoPhones';
import { catchUpOnChores } from './effects';
import { createMatchOn, rematchOn, tidyMatches } from './matches';
import { settleResults } from './results';
import type { IndexDoc, ResultRecord, TableSession, TableMatchDoc } from './types';

const DAY = 86_400_000;
const row = (id: string): IndexDoc => server.doc<IndexDoc>('table-core-kit.index', id)!;
const titles = (who: string): string[] => inbox(who).map((n) => n.key.split(':')[0]!).sort();

describe('the "your turn" item', () => {
  it('stays with a partner who may still move when I have moved', async () => {
    const id = await create(both, {});
    const a = await enter(sam, both, id);
    expect(titles(ROBIN)).toEqual(['turn']);
    const { sent } = server;
    const before = sent.length;
    server.inbox.set(`${SAM}|turn:${id}`, { feature: both.id, kind: 'turn', key: `turn:${id}`, title: 'mine', to: SAM } as never);
    await run(see(a).play({ v: 2 }));
    expect(titles(SAM)).toEqual([]);
    expect(titles(ROBIN)).toEqual(['turn']);
    expect(sent).toHaveLength(before); // the item they have, read or unread, is not sent a second time
  });
  it('stays through a draw offer, a take-back request and their answers', async () => {
    const id = await create(pebbles, { pile: 40 });
    const a = await enter(sam, pebbles, id);
    await run(see(a).play(take(1)));
    const b = await enter(robin, pebbles, id);
    see(b).markSeen();
    await pass(50);
    await run(see(a).offerDraw());
    expect(titles(ROBIN)).toEqual(['ask', 'turn']);
    await run(see(b).answerDraw(false));
    expect(titles(ROBIN)).toEqual(['turn']);
    await run(see(a).askTakeback());
    expect(titles(ROBIN)).toEqual(['ask', 'turn']);
    await run(see(b).answerTakeback(false));
    expect(titles(ROBIN)).toEqual(['turn']);
    expect(row(id)).not.toHaveProperty('chores');
  });
});

describe('a connection that is still opening', () => {
  it('is not called offline, and a move waits for it', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    sam.setLine('opening');
    expect(see(a).online).toBe(true);
    const p = see(a).play(take(2));
    await pass(3000);
    expect(see(a)).toMatchObject({ busy: true, view: { pile: 18 }, notice: null });
    sam.setLine('open');
    expect(await run(p)).toMatchObject({ ok: true, commitNo: 1 });
    expect(titles(ROBIN)).toEqual(['turn']);
  });
  it('gives the move back when it never opens', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    sam.setLine('opening');
    const p = see(a).play(take(2));
    expect(await run(p, 16_000)).toMatchObject({ ok: false, reason: 'offline' });
    expect(see(a)).toMatchObject({ busy: false, view: { pile: 20 }, justPlayed: null, notice: { kind: 'offline' } });
  });
  it('still pays when a match is looked at before it has opened', async () => {
    const id = await create(pebbles, { pile: 10 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await playOut(a, b, [1, 1, 1, 1, 1, 1, 1]);
    a.leave();
    sam.setLine('gone');
    see(b).markSeen();
    await run(see(b).play(take(3)));
    await b.idle();
    sam.setLine('open');
    sam.setLine('opening');
    const late = await enter(sam, pebbles, id);
    await pass(1000);
    expect(see(late).phase).toBe('over');
    expect(server.grants.has(`table:${id}:shells:${SAM}`)).toBe(false);
    sam.setLine('open');
    await pass(500);
    expect(server.grants.has(`table:${id}:shells:${SAM}`)).toBe(true);
  });
  it('takes the offline line away when it is back', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    sam.setOnline(false);
    await run(see(a).shelve());
    expect(see(a).notice).toMatchObject({ kind: 'offline', text: MESSAGES.offlineAction });
    expect(await run(see(a).play(take(1)))).toMatchObject({ ok: false, reason: 'offline', message: MESSAGES.offline });
    sam.setOnline(true);
    await pass(20);
    expect(see(a).notice).toBeNull();
  });
});

describe('a phone that dies at the wrong moment', () => {
  it('tells the partner on the next visit when the app closed right after the move', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    vi.spyOn(sam, 'clearNotice').mockImplementation(() => new Promise(() => undefined));
    await run(see(a).play(take(1)));
    expect(inbox(ROBIN)).toEqual([]);
    expect(row(id).chores).toMatchObject({ by: SAM, n: 1, do: ['drop-turn', 'turn'] });
    a.leave();
    const relaunched = server.phone(SAM);
    relaunched.setOnline(true);
    await enter(relaunched, pebbles, id);
    await pass(200);
    expect(inbox(ROBIN)).toEqual([expect.objectContaining({ key: `turn:${id}`, body: 'Sam made a move · 1 – 0' })]);
    expect(row(id).chores ?? null).toBeNull();
    expect(server.sent).toHaveLength(1);
  });
  it('does not nudge a partner who has been here since', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    vi.spyOn(sam, 'clearNotice').mockImplementation(() => new Promise(() => undefined));
    await run(see(a).play(take(1)));
    a.leave();
    const b = await enter(robin, pebbles, id);
    see(b).markSeen();
    await pass(50);
    const relaunched = server.phone(SAM);
    relaunched.setOnline(true);
    await enter(relaunched, pebbles, id);
    await pass(200);
    expect(inbox(ROBIN)).toEqual([]);
    expect(row(id).chores ?? null).toBeNull();
  });
  it('counts a move whose answer got lost, and tells the partner', async () => {
    const id = await create(pebbles, { pile: 20 });
    const a = await enter(sam, pebbles, id);
    sam.loseAnswer = true;
    expect(await run(see(a).play(take(2)), 500)).toMatchObject({ ok: true, commitNo: 1 });
    expect(see(a)).toMatchObject({ view: { pile: 18 }, commitNo: 1, notice: null, justPlayed: { by: 'me' } });
    sam.setLine('open');
    await pass(200);
    expect(titles(ROBIN)).toEqual(['turn']);
    expect(row(id).chores ?? null).toBeNull();
  });
  it('finishes the record and pays when the last answer got lost', async () => {
    const id = await create(pebbles, { pile: 10 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await playOut(a, b, [1, 1, 1, 1, 1, 1, 1]);
    see(b).markSeen();
    await pass(50);
    robin.loseAnswer = true;
    expect(await run(see(b).play(take(3)), 500)).toMatchObject({ ok: true, finished: true });
    robin.setLine('open');
    await pass(10_000);
    expect(server.doc<ResultRecord>('table-core-kit.results', id)!.featsDone).toBe(true);
    for (const who of [SAM, ROBIN]) expect(server.grants.has(`table:${id}:shells:${who}`)).toBe(true);
    expect(titles(SAM)).toEqual(['over']);
  });
});

describe('a move that reveals something', () => {
  it('changes nothing on the table until the server has it', async () => {
    const id = await create(peekDraw, {});
    const a = await enter(sam, peekDraw, id);
    const view = see(a).view;
    server.latency = 400;
    const shown: TableSession<any, any, any>[] = [];
    a.subscribe(() => shown.push(see(a)));
    const p = see(a).play({ t: 'draw' });
    await pass(300);
    expect(see(a)).toMatchObject({ busy: true, legal: [], commitNo: 0, justPlayed: null, toMove: 0 });
    for (const s of shown) expect(s.view).toEqual(view);
    expect(await run(p, 800)).toMatchObject({ ok: true });
    expect(see(a)).toMatchObject({ busy: false, commitNo: 1, justPlayed: { events: [{ t: 'draw', secret: {} }] } });
    // the new view and its events come in one step
    const first = shown.find((s) => s.justPlayed)!;
    expect(first).toMatchObject({ busy: false, commitNo: 1 });
  });
  it('shows no card when the connection breaks', async () => {
    const id = await create(peekDraw, {});
    const a = await enter(sam, peekDraw, id);
    server.latency = 400;
    const p = see(a).play({ t: 'draw' });
    await pass(100);
    sam.setOnline(false);
    expect(await run(p, 600)).toMatchObject({ ok: false, reason: 'offline' });
    expect(see(a)).toMatchObject({ busy: false, justPlayed: null, commitNo: 0, view: { hands: [[], []] } });
    expect(see(a).legal).toHaveLength(2);
  });
  it('holds the hands back when the last move opens them', async () => {
    const id = await create(peekDraw, {});
    const a = await enter(sam, peekDraw, id);
    const b = await enter(robin, peekDraw, id);
    await run(see(a).play({ t: 'draw' }));
    see(b).markSeen();
    await run(see(b).play({ t: 'draw' }));
    see(a).markSeen();
    await run(see(a).play({ t: 'stop' }));
    see(b).markSeen();
    await pass(50);
    server.latency = 400;
    const p = see(b).play({ t: 'stop' });
    await pass(200);
    expect(see(b)).toMatchObject({ phase: 'active', outcome: null });
    expect(JSON.stringify(see(b).justPlayed)).not.toContain('show');
    expect(see(b).view.hands[0][0]).toBeLessThan(0);
    server.latency = 5;
    await run(p, 800);
    expect(see(b)).toMatchObject({ phase: 'over', justPlayed: { by: 'me' } });
  });
});

describe('both at once', () => {
  it('still shows the move that slipped in under mine', async () => {
    const id = await create(both, {});
    const a = await enter(sam, both, id);
    const b = await enter(robin, both, id);
    const [x, y] = await run(Promise.all([see(a).play({ v: 1 }), see(b).play({ v: 3 })]), 500);
    expect([x.ok, y.ok]).toEqual([true, true]);
    const last = docOf(both, id).table.lastRun!.by === SAM ? a : b;
    const first = last === a ? b : a;
    expect(see(last).catchUp).toMatchObject({ by: last === a ? ROBIN : SAM, events: [{ t: 'set' }] });
    expect(see(first).catchUp).toMatchObject({ by: last === a ? SAM : ROBIN });
    for (const s of [a, b]) see(s).markSeen();
    await pass(100);
    for (const s of [a, b]) expect(see(s).catchUp).toBeNull();
  });
});

describe('a forced move that was taken back', () => {
  it('is not played again after a break in the connection or a new visit', async () => {
    await run(robin.set('table-core-kit.comfort', ROBIN, { autoForced: false }));
    const id = await create(pebbles, { pile: 20, blocks: 3 });
    const a = await enter(sam, pebbles, id);
    await run(see(a).play(take(3)));
    const b = await enter(robin, pebbles, id);
    see(b).markSeen();
    await run(robin.merge('table-core-kit.comfort', ROBIN, { autoForced: true }));
    await pass(1500);
    expect(see(b).commitNo).toBe(2);
    expect(await run(see(b).undo())).toBe(true);
    robin.setOnline(false);
    robin.setOnline(true);
    await pass(3000);
    expect(see(b).myTurn).toBe(true);
    b.leave();
    const again = await enter(robin, pebbles, id);
    await pass(3000);
    expect(see(again).myTurn).toBe(true);
  });
});

describe('matches that are old, broken or gone', () => {
  const finished = async (): Promise<string> => {
    const id = await create(pebbles, { pile: 10 });
    const a = await enter(sam, pebbles, id);
    const b = await enter(robin, pebbles, id);
    await playOut(a, b, [1, 1, 1, 1, 1, 1, 1, 3]);
    await pass(1000);
    a.leave();
    b.leave();
    await pass(1000);
    return id;
  };
  it('keep their result in a version that cannot read them', async () => {
    const id = await finished();
    const a = await enter(sam, { ...pebbles, version: 9 }, id);
    expect(see(a)).toMatchObject({ phase: 'error', errorKind: 'version', outcome: { kind: 'win', winner: 1 } });
    await run(see(a).resign());
    expect(docOf(pebbles, id).status).toBe('finished');
  });
  it('are not called tampered with while their moves are being tidied away', async () => {
    const id = await finished();
    server.broadcast(server.apply([7, 8].map((n) => ({ op: 'del' as const, coll: 'table-four-in-a-row.turns', id: `${id}.000${n}` })), SAM)!);
    const a = await enter(sam, pebbles, id);
    expect((await run(see(a).fair.verify())).ok).toBe(false); // too early for that: something is missing
    vi.setSystemTime(T0 + 61 * DAY);
    expect(await run(see(a).fair.verify())).toEqual({ ok: true, commitsChecked: 0 });
  });
  it('lose their row when the match is gone, but only on the server\'s word', async () => {
    const id = await create(pebbles, { pile: 10 });
    server.broadcast(server.apply([{ op: 'del', coll: 'table-four-in-a-row.matches', id }], ROBIN)!);
    sam.deaf = true;
    expect(await run(tidyMatches(sam))).toBe(0);
    sam.deaf = false;
    expect(await run(tidyMatches(sam))).toBe(1);
    expect(server.all('table-core-kit.index')).toEqual([]);
  });
  it('go on from the newest match of the chain', async () => {
    const id = await finished();
    const from = docOf(pebbles, id);
    const again = (): Promise<{ matchId: string }> => run(rematchOn(sam, pebbles, id, docOf(pebbles, id)), 200);
    expect(await again()).toEqual({ matchId: `${id}-r2` });
    expect(await again()).toEqual({ matchId: `${id}-r2` });
    const r2 = docOf(pebbles, `${id}-r2`);
    await run(sam.set('table-four-in-a-row.matches', `${id}-r2`, { ...r2, status: 'finished', turn: null, result: from.result } as TableMatchDoc));
    expect(await again()).toEqual({ matchId: `${id}-r3` });
  });
  it.each([
    ['the loser', { winner: 1, reason: 'last pebble' }, 1, 0],
    ['the other starter after a draw', { winner: 'draw', reason: 'level' }, 0, 1],
  ] as const)('let %s of the match that has just ended start, however short it was', async (_who, result, firstSeat, starts) => {
    // the newest counted result would say the opposite
    await run(sam.set('table-core-kit.results', 'old', {
      matchId: 'old', game: 'table-four-in-a-row', mode: 'partner', seats: [SAM, ROBIN], commits: 9, feats: [], tags: {}, rewarded: true, weight: 1, featsDone: true,
      settled: { [SAM]: 1, [ROBIN]: 1 }, outcome: { kind: 'win', winner: starts, reason: 'last pebble' }, finishedAt: T0 - 5, firstSeat,
    }));
    const id = await create(pebbles, { pile: 9 }, firstSeat);
    const doc = docOf(pebbles, id);
    const ended = { ...doc, status: 'finished', turn: null, result, finishedAt: T0, table: { ...doc.table, toMove: null } } as TableMatchDoc;
    const { matchId } = await run(rematchOn(sam, pebbles, id, ended), 200);
    expect(docOf(pebbles, matchId).table.firstSeat).toBe(starts);
  });
});

describe('starting a match', () => {
  it('finds the match when only the answer got lost', async () => {
    sam.loseAnswer = true;
    const made = createMatchOn(sam, pebbles, { mode: 'partner', rules: { pile: 9 }, first: 1 });
    const { matchId } = await run(made, 500);
    expect(docOf(pebbles, matchId).status).toBe('active');
    sam.setLine('open');
    await run(catchUpOnChores(sam), 200);
    expect(titles(ROBIN)).toEqual(['turn']);
  });
  it('lets the other one start after a duet', async () => {
    const base = {
      game: 'table-four-in-a-row', mode: 'partner', seats: [SAM, ROBIN], commits: 9, feats: [], tags: {}, rewarded: true, weight: 1, featsDone: true,
      settled: { [SAM]: 1, [ROBIN]: 1 }, outcome: { kind: 'together', reason: 'done', tier: 1 },
    };
    await run(sam.set('table-core-kit.results', 'd1', { ...base, matchId: 'd1', finishedAt: T0 - 5, firstSeat: 0 }));
    const { matchId } = await run(createMatchOn(sam, pebbles, { mode: 'partner', rules: { pile: 9 } }));
    expect(docOf(pebbles, matchId).table.firstSeat).toBe(1);
  });
});

describe('settling', () => {
  it('goes on past records it cannot settle', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const base: ResultRecord = {
      matchId: 'ok', game: 'table-reversi', mode: 'partner', finishedAt: T0, outcome: { kind: 'win', winner: 0, reason: 'x' }, seats: [SAM, ROBIN],
      firstSeat: 0, commits: 20, feats: [], tags: {}, rewarded: true, weight: 2, featsDone: true,
    };
    await run(sam.set('table-core-kit.results', 'a-new', { ...base, matchId: 'a-new', game: 'table-from-the-future' }));
    await run(sam.set('table-core-kit.results', 'b-bad', { ...base, matchId: 'b-bad' }));
    await run(sam.set('table-core-kit.results', 'ok', base));
    const grant = sam.grant;
    vi.spyOn(sam, 'grant').mockImplementation((g) => (g.key.includes('b-bad') ? Promise.reject(new Error('no')) : grant(g)));
    await run(settleResults(sam), 500);
    expect(server.grants.has(`table:ok:shells:${SAM}`)).toBe(true);
    expect(server.doc<ResultRecord>('table-core-kit.results', 'a-new')).not.toHaveProperty('settled');
    expect(server.doc<ResultRecord>('table-core-kit.results', 'b-bad')).not.toHaveProperty('settled');
    quiet.mockRestore();
  });
});
