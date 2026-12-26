import { describe, expect, it, vi } from 'vitest';
import { createEngine, marksCollection, sealedCollection, type ActionResult } from './engine';
import { FakePhone, FakeServer } from './fakes';
import { lanternRelay, pebbles, tideToss, type TossMove, type TossState } from './fixtures';
import { defineGame, type MatchDoc } from './game';
import { rematchSpec, turnKey } from './logic';

const A = { id: 'ana', name: 'Ana' };
const B = { id: 'bo', name: 'Bo' };

function raft() {
  const server = new FakeServer();
  const phoneA = new FakePhone(server, A.id, B.id);
  const phoneB = new FakePhone(server, B.id, A.id);
  return { server, phoneA, phoneB, a: createEngine(phoneA.deps()), b: createEngine(phoneB.deps()) };
}

function ok(result: ActionResult): Extract<ActionResult, { ok: true }> {
  if (!result.ok) throw new Error(`expected success, got ${result.reason}: ${result.message}`);
  return result;
}
function doc(server: FakeServer, coll: string, id: string): MatchDoc {
  return server.docs.get(`${coll}/${id}`)!.data as MatchDoc;
}

describe('create', () => {
  it('creates a match with me in seat 0 by default and stays quiet until there is a move to answer', async () => {
    const { server, a } = raft();
    const made = ok(await a.create(pebbles, A, B, { vs: 'partner' }));
    const m = doc(server, pebbles.collection, made.id);
    expect(m.players).toEqual([A.id, B.id]);
    expect(m).toMatchObject({ v: 1, game: pebbles.id, status: 'active', turn: 0, moveCount: 0, aiLevel: null, seriesId: made.id, seriesGame: 1 });
    expect(m.state).toEqual({ left: 10, next: 0, winner: null });
    expect(server.notices).toHaveLength(0);
  });

  it("notifies the partner straight away when they move first, and honours config", async () => {
    const { server, a } = raft();
    const made = ok(await a.create(pebbles, A, B, { vs: 'partner', first: 'partner', config: { pebbles: 5 } }));
    const m = doc(server, pebbles.collection, made.id);
    expect(m.players).toEqual([B.id, A.id]);
    expect((m.state as { left: number }).left).toBe(5);
    expect(server.notices).toHaveLength(1);
    expect(server.notices[0]).toMatchObject({ to: B.id, notice: { kind: 'turn', key: turnKey(made.id), feature: 'meta-fixture-pebbles' } });
    expect(server.notices[0].notice.link).toBe(`/f/meta-fixture-pebbles/m/${made.id}`);
  });

  it('refuses a partner match before pairing and an AI match for a game without ai()', async () => {
    const { a } = raft();
    expect(await a.create(pebbles, A, null, { vs: 'partner' })).toMatchObject({ ok: false, reason: 'unpaired' });
    expect(await a.create(lanternRelay, A, B, { vs: 'ai' })).toMatchObject({ ok: false, reason: 'no-ai' });
  });

  it('needs a connection', async () => {
    const { phoneA, a, server } = raft();
    phoneA.online = false;
    expect(await a.create(pebbles, A, B, { vs: 'partner' })).toMatchObject({ ok: false, reason: 'offline' });
    expect(server.docs.size).toBe(0);
  });
});

describe('play', () => {
  it('alternates turns with compare-and-set, notifies the partner and clears my own turn item', async () => {
    const { server, a, b } = raft();
    const { id } = ok(await a.create(pebbles, A, B, { vs: 'partner' }));
    ok(await a.play(pebbles, id, A, { take: 3 }));
    let m = doc(server, pebbles.collection, id);
    expect(m).toMatchObject({ turn: 1, moveCount: 1, lastMove: { n: 1, seat: 0, move: { take: 3 }, by: A.id } });
    expect(server.notices.at(-1)).toMatchObject({ to: B.id, notice: { kind: 'turn', key: turnKey(id), title: 'Your turn in Pebbles' } });
    expect(server.cleared.at(-1)).toEqual({ member: A.id, key: turnKey(id) });

    ok(await b.play(pebbles, id, B, { take: 2 }));
    m = doc(server, pebbles.collection, id);
    expect(m).toMatchObject({ turn: 0, moveCount: 2 });
    expect(m.history.map((h) => h.seat)).toEqual([0, 1]);
    expect(server.notices.at(-1)).toMatchObject({ to: A.id, notice: { kind: 'turn' } });
    expect(server.docs.get(`${pebbles.collection}/${id}`)!.rev).toBe(3);
  });

  it('reports illegal moves and moves out of turn without writing', async () => {
    const { server, a, b } = raft();
    const { id } = ok(await a.create(pebbles, A, B, { vs: 'partner' }));
    expect(await a.play(pebbles, id, A, { take: 7 })).toEqual({ ok: false, reason: 'illegal', message: 'Take one, two or three pebbles' });
    expect(await b.play(pebbles, id, B, { take: 1 })).toMatchObject({ ok: false, reason: 'not-your-turn' });
    expect(await a.play(pebbles, 'nope', A, { take: 1 })).toMatchObject({ ok: false, reason: 'missing' });
    expect(await a.play(pebbles, id, { id: 'stranger', name: 'X' }, { take: 1 })).toMatchObject({ ok: false, reason: 'not-player' });
    expect(doc(server, pebbles.collection, id).moveCount).toBe(0);
  });

  it('surfaces a conflict when the board changed underneath, and reloads the latest version', async () => {
    const { server, phoneA, a } = raft();
    const { id } = ok(await a.create(pebbles, A, B, { vs: 'partner' }));
    // A second device of the same member, working from a stale cache.
    const stale = new FakePhone(server, A.id, B.id);
    stale.live = false;
    await stale.load(pebbles.collection);
    const a2 = createEngine(stale.deps());
    ok(await a.play(pebbles, id, A, { take: 1 }));
    const second = await a2.play(pebbles, id, A, { take: 3 });
    expect(second).toMatchObject({ ok: false, reason: 'conflict' });
    expect(doc(server, pebbles.collection, id).moveCount).toBe(1);
    expect((stale.get(pebbles.collection, id)!.data as MatchDoc).moveCount).toBe(1);
    expect(phoneA.get(pebbles.collection, id)!.rev).toBe(2);
  });

  it('does not queue moves while offline', async () => {
    const { server, phoneA, a } = raft();
    const { id } = ok(await a.create(pebbles, A, B, { vs: 'partner' }));
    await phoneA.load(pebbles.collection);
    phoneA.online = false;
    expect(await a.play(pebbles, id, A, { take: 1 })).toMatchObject({ ok: false, reason: 'offline' });
    expect(doc(server, pebbles.collection, id).moveCount).toBe(0);
  });
});

describe('the AI seat', () => {
  it('moves once even when two devices of the same member have the match open', async () => {
    const { server, a } = raft();
    const { id } = ok(await a.create(pebbles, A, null, { vs: 'ai', aiLevel: 'hard' }));
    expect(doc(server, pebbles.collection, id)).toMatchObject({ players: [A.id, 'ai'], aiLevel: 'hard' });
    ok(await a.play(pebbles, id, A, { take: 1 }));

    const other = new FakePhone(server, A.id, null);
    other.live = false;
    await other.load(pebbles.collection);
    const a2 = createEngine(other.deps());
    const [first, second] = await Promise.all([a.aiTurn(pebbles, id, A), a2.aiTurn(pebbles, id, A)]);
    expect(first.ok && second.ok).toBe(true);
    const m = doc(server, pebbles.collection, id);
    expect(m.moveCount).toBe(2);
    expect(m.turn).toBe(0);
    expect(m.lastMove).toMatchObject({ seat: 1, move: { take: 1 }, by: A.id }); // 9 left → perfect play takes 1
    expect(server.notices).toHaveLength(0);
    // Nothing happens when it is not the AI's turn.
    ok(await a.aiTurn(pebbles, id, A));
    expect(doc(server, pebbles.collection, id).moveCount).toBe(2);
  });

  it('opens the game when it sits in seat 0', async () => {
    const { server, a } = raft();
    const { id } = ok(await a.create(pebbles, A, null, { vs: 'ai', first: 'partner' }));
    expect(doc(server, pebbles.collection, id).players).toEqual(['ai', A.id]);
    ok(await a.aiTurn(pebbles, id, A));
    expect(doc(server, pebbles.collection, id)).toMatchObject({ moveCount: 1, turn: 1 });
  });
});

async function playOut(r: ReturnType<typeof raft>, id: string): Promise<void> {
  // 10 pebbles: A 3, B 3, A 3, B 1 → Bo takes the last pebble and wins.
  ok(await r.a.play(pebbles, id, A, { take: 3 }));
  ok(await r.b.play(pebbles, id, B, { take: 3 }));
  ok(await r.a.play(pebbles, id, A, { take: 3 }));
  ok(await r.b.play(pebbles, id, B, { take: 1 }));
}

describe('finishing', () => {
  it('records each perspective exactly once, pays keyed rewards and posts one feed item', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner' }));
    await playOut(r, id);
    const m = doc(r.server, pebbles.collection, id);
    expect(m).toMatchObject({ status: 'finished', turn: null, result: { winner: 1, reason: 'last-pebble' } });
    expect(r.server.notices.at(-1)).toMatchObject({ to: A.id, notice: { kind: 'info', key: `over:${id}`, title: 'Bo won Pebbles' } });

    // Both phones settle at the same time, each twice, plus a second device of Ana.
    const extra = createEngine(new FakePhone(r.server, A.id, B.id).deps());
    const results = await Promise.all([
      r.b.settle(pebbles, id, B, 'Ana'),
      r.a.settle(pebbles, id, A, 'Bo'),
      extra.settle(pebbles, id, A, 'Bo'),
    ]);
    expect(results.filter((s) => s.status === 'settled')).toHaveLength(2);
    expect((await r.a.settle(pebbles, id, A, 'Bo')).status).toBe('already');

    expect(r.server.stats).toHaveLength(2);
    expect(r.server.stats.find((s) => s.member === B.id)!.entry).toEqual({ result: 'win', vs: 'partner', key: `match:${pebbles.id}:${id}` });
    expect(r.server.stats.find((s) => s.member === A.id)!.entry).toEqual({ result: 'loss', vs: 'partner', key: `match:${pebbles.id}:${id}` });

    const keys = r.server.grants.map((g) => g.grant.key).sort();
    expect(keys).toEqual([
      `meta-fixture-pebbles:match:${id}:finish:ana`,
      `meta-fixture-pebbles:match:${id}:finish:bo`,
    ]);
    expect(r.server.grants.find((g) => g.member === B.id)).toMatchObject({ grant: { shells: 10, reason: 'Won a game' } });
    expect(results.find((s) => s.status === 'settled' && s.granted.shells === 10)).toBeTruthy();

    expect(r.server.posts).toHaveLength(1);
    expect(r.server.posts[0].key).toBe(`meta-fixture-pebbles:match:${id}:result`);
    expect(r.server.posts[0].link).toBe(`/f/meta-fixture-pebbles/m/${id}`);
    expect(r.server.docs.has(`${marksCollection(pebbles)}/${id}.ana`)).toBe(true);
  });

  it('does not settle while offline and catches up later', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner' }));
    await playOut(r, id);
    await r.phoneA.load(pebbles.collection);
    r.phoneA.online = false;
    expect((await r.a.settle(pebbles, id, A, 'Bo')).status).toBe('offline');
    expect(r.server.stats).toHaveLength(0);
    r.phoneA.online = true;
    expect((await r.a.settle(pebbles, id, A, 'Bo')).status).toBe('settled');
    expect(r.server.stats).toHaveLength(1);
  });

  it('records AI matches with the level as mode and keeps them out of the feed unless hard was beaten', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(pebbles, A, null, { vs: 'ai', aiLevel: 'easy', config: { pebbles: 2 } }));
    ok(await r.a.play(pebbles, id, A, { take: 2 }));
    expect((await r.a.settle(pebbles, id, A, 'the otter')).status).toBe('settled');
    expect(r.server.stats[0].entry).toEqual({ result: 'win', vs: 'ai', mode: 'easy', key: `match:${pebbles.id}:${id}` });
    expect(r.server.posts).toHaveLength(0);
    expect(r.server.grants).toHaveLength(0); // one move: below the reward threshold
  });

  it('settles co-op wins as a together moment', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(lanternRelay, A, B, { vs: 'partner' }));
    for (let i = 0; i < 5; i++) ok(await (i % 2 === 0 ? r.a : r.b).play(lanternRelay, id, i % 2 === 0 ? A : B, { spark: true }));
    expect(doc(r.server, lanternRelay.collection, id).result).toMatchObject({ winner: 'both' });
    await r.a.settle(lanternRelay, id, A, 'Bo');
    await r.b.settle(lanternRelay, id, B, 'Ana');
    expect(r.server.stats.map((s) => s.entry)).toEqual([
      { result: 'done', vs: 'partner', mode: 'coop-win', score: 5, key: `match:${lanternRelay.id}:${id}` },
      { result: 'done', vs: 'partner', mode: 'coop-win', score: 5, key: `match:${lanternRelay.id}:${id}` },
    ]);
    expect(r.server.grants.filter((g) => g.grant.pearls === 1)).toHaveLength(1);
    expect(r.server.posts).toHaveLength(1);
    expect(r.server.posts[0].together).toBe(true);
  });
});

describe('settling robustly', () => {
  async function finishedMatch() {
    const r = raft();
    const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner' }));
    await playOut(r, id);
    return { r, id };
  }

  it('gives two callers on one phone the same answer (React StrictMode mounts effects twice)', async () => {
    const { r, id } = await finishedMatch();
    const [x, y] = await Promise.all([r.b.settle(pebbles, id, B, 'Ana'), r.b.settle(pebbles, id, B, 'Ana')]);
    expect(x).toEqual({ status: 'settled', granted: { shells: 10, pearls: 0, xp: 5 } });
    expect(y).toEqual(x);
    expect(r.server.stats).toHaveLength(1);
  });

  it('waits until a move is confirmed before the otter answers or a result is paid', async () => {
    const { r, id } = await finishedMatch();
    const deps = r.phoneB.deps();
    let answered = false;
    // The winning move is on screen, but the server has not accepted it yet.
    const slow = createEngine({
      ...deps,
      db: {
        get: (coll, docId) => {
          const doc = deps.db.get(coll, docId);
          return doc && coll === pebbles.collection && !answered ? { ...doc, pending: true, rev: doc.rev - 1 } : doc;
        },
        list: (coll) => deps.db.list(coll),
        load: (coll) => deps.db.load(coll),
          refresh: (coll) => deps.db.refresh(coll),
        set: (...args) => deps.db.set(...args),
        del: (...args) => deps.db.del(...args),
      },
    });
    const run = slow.settle(pebbles, id, B, 'Ana');
    await new Promise((resolve) => setTimeout(resolve, 120));
    expect(r.server.grants).toHaveLength(0);
    answered = true;
    expect((await run).granted.shells).toBe(10);
  });

  it('reports what was earned without waiting for the statistics and the feed', async () => {
    const { r, id } = await finishedMatch();
    const deps = r.phoneB.deps();
    let release = () => {};
    const slow = new Promise<void>((resolve) => (release = resolve));
    const engine = createEngine({ ...deps, stats: { record: async (...args) => (await slow, deps.stats.record(...args)) } });
    let done = false;
    const heard: number[] = [];
    const paid = new Promise<void>((resolve) => {
      const hear = (g: { shells: number }) => (heard.push(g.shells), resolve());
      void engine.settle(pebbles, id, B, 'Ana', hear).then(() => (done = true));
      void engine.settle(pebbles, id, B, 'Ana', (g) => heard.push(g.shells));
    });
    await paid;
    expect(heard).toEqual([10, 10]);
    expect(done).toBe(false);
    release();
    expect((await engine.settle(pebbles, id, B, 'Ana')).status).toBe('settled');
  });

  it('finishes the job later when a side effect failed or the phone died halfway', async () => {
    const { r, id } = await finishedMatch();
    const deps = r.phoneA.deps();
    let broken = true;
    const flaky = createEngine({
      ...deps,
      rewards: { grant: (g) => (broken ? Promise.reject(new Error('lost the connection')) : deps.rewards.grant(g)) },
    });
    expect((await flaky.settle(pebbles, id, A, 'Bo')).granted.shells).toBe(0);
    const mark = () => r.server.docs.get(`${marksCollection(pebbles)}/${id}.ana`)!.data;
    expect(mark()).toMatchObject({ done: false });
    // Too soon: another device may still be on it.
    expect((await flaky.settle(pebbles, id, A, 'Bo')).status).toBe('already');
    broken = false;
    r.server.clock += 5 * 60 * 1000;
    expect(await flaky.settle(pebbles, id, A, 'Bo')).toMatchObject({ status: 'settled', granted: { shells: 5 } });
    expect(mark()).toMatchObject({ done: true });
    r.server.clock += 5 * 60 * 1000;
    expect((await flaky.settle(pebbles, id, A, 'Bo')).status).toBe('already');
  });

  it('leaves stats, rewards and the feed alone when the game opts out', async () => {
    const quiet = defineGame({ ...pebbles, id: 'meta-fixture-quiet', rewards: false, feed: false, stats: false });
    const r = raft();
    const { id } = ok(await r.a.create(quiet, A, B, { vs: 'partner', config: { pebbles: 4 } }));
    ok(await r.a.play(quiet, id, A, { take: 1 }));
    ok(await r.b.play(quiet, id, B, { take: 3 }));
    expect((await r.b.settle(quiet, id, B, 'Ana')).status).toBe('settled');
    expect([r.server.stats, r.server.grants, r.server.posts]).toEqual([[], [], []]);
  });
});

describe('callOff', () => {
  it('closes a match without a winner however far it got', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner' }));
    ok(await r.a.play(pebbles, id, A, { take: 1 }));
    ok(await r.b.play(pebbles, id, B, { take: 1 }));
    ok(await r.b.callOff(pebbles, id, B));
    expect(doc(r.server, pebbles.collection, id)).toMatchObject({ status: 'abandoned', result: null });
    expect((await r.a.settle(pebbles, id, A, 'Bo')).status).toBe('skipped');
  });
});

describe('resign', () => {
  it('calls a barely started match off without stats', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner' }));
    ok(await r.a.play(pebbles, id, A, { take: 1 }));
    ok(await r.b.resign(pebbles, id, B));
    expect(doc(r.server, pebbles.collection, id)).toMatchObject({ status: 'abandoned', result: null, turn: null });
    expect((await r.b.settle(pebbles, id, B, 'Ana')).status).toBe('skipped');
    expect(r.server.stats).toHaveLength(0);
    expect(r.server.notices.at(-1)!.notice.title).toBe('Bo called off Pebbles');
  });

  it('gives the win to the other seat once the match is under way, even out of turn', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner' }));
    ok(await r.a.play(pebbles, id, A, { take: 1 }));
    ok(await r.b.play(pebbles, id, B, { take: 1 }));
    ok(await r.b.resign(pebbles, id, B)); // it is Ana's turn
    expect(doc(r.server, pebbles.collection, id)).toMatchObject({ status: 'finished', result: { winner: 0, reason: 'resign' } });
    expect(await r.a.resign(pebbles, id, A)).toMatchObject({ ok: false, reason: 'finished' });
    expect(r.server.notices.at(-1)!.notice.title).toBe('Bo bowed out — Pebbles is yours');
  });
});

describe('rematch', () => {
  it('lands both phones in the same new match with the seats swapped', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner' }));
    await playOut(r, id);
    const old = doc(r.server, pebbles.collection, id);
    const [ra, rb] = await Promise.all([r.a.rematch(pebbles, id, A), r.b.rematch(pebbles, id, B)]);
    const spec = rematchSpec(id, old);
    expect(ok(ra).id).toBe(spec.id);
    expect(ok(rb).id).toBe(spec.id);
    const next = doc(r.server, pebbles.collection, spec.id);
    expect(next).toMatchObject({ players: [B.id, A.id], status: 'active', moveCount: 0, seriesId: id, seriesGame: 2, config: { pebbles: 10 } });
    expect(next.seed).not.toBe(old.seed);
    expect(doc(r.server, pebbles.collection, id).rematchId).toBe(spec.id);
    expect([...r.server.docs.keys()].filter((k) => k.startsWith(`${pebbles.collection}/`))).toHaveLength(2);
    // A third game of the series swaps back.
    ok(await r.b.resign(pebbles, spec.id, B));
    const third = ok(await r.a.rematch(pebbles, spec.id, A));
    expect(third.id).toBe(`${id}-r3`);
    expect(third.match.players).toEqual([A.id, B.id]);
  });

  it('is refused while the match is running', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner' }));
    expect(await r.a.rematch(pebbles, id, A)).toMatchObject({ ok: false });
  });
});

describe('simultaneous turns', () => {
  it('seals each half, applies them once in seat order and cleans up', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(tideToss, A, B, { vs: 'partner' }));
    expect(doc(r.server, tideToss.collection, id).turn).toBe('both');

    const first = ok(await r.b.play(tideToss, id, B, { pick: 'kelp' }));
    expect(first.waiting).toBe(true);
    expect(doc(r.server, tideToss.collection, id).moveCount).toBe(0);
    expect(r.b.mySealedMove(tideToss, id, first.match, 1)).toEqual({ pick: 'kelp' });
    // Ana sees that Bo has moved, but not what.
    const hidden = r.phoneA.list(sealedCollection(tideToss));
    expect(hidden).toHaveLength(1);
    expect(hidden[0]).toMatchObject({ locked: true, data: null });
    expect(await r.b.play(tideToss, id, B, { pick: 'wave' })).toMatchObject({ ok: false, reason: 'not-your-turn' });
    expect(r.server.notices.at(-1)).toMatchObject({ to: A.id, notice: { kind: 'turn' } });

    const second = ok(await r.a.play(tideToss, id, A, { pick: 'shell' }));
    expect(second.waiting).toBeUndefined();
    const m = doc(r.server, tideToss.collection, id);
    expect(m.moveCount).toBe(1);
    expect((m.state as { scores: number[] }).scores).toEqual([1, 0]); // shell beats kelp
    expect(m.history).toMatchObject([
      { n: 1, seat: 0, move: { pick: 'shell' } },
      { n: 1, seat: 1, move: { pick: 'kelp' } },
    ]);
    expect(r.phoneA.list(sealedCollection(tideToss))).toHaveLength(0);
    // Resolving again from either phone changes nothing.
    ok(await r.b.resolveSealed(tideToss, id, B));
    expect(doc(r.server, tideToss.collection, id).moveCount).toBe(1);
  });

  it('tells me too when my phone ends the match from the lobby, where I cannot see it', async () => {
    const quick = defineGame<TossState, TossMove>({ ...tideToss, id: 'meta-fixture-quick', setup: () => ({ scores: [0, 0], held: null, rounds: [], target: 1 }) });
    for (const away of [false, true]) {
      const r = raft();
      const { id } = ok(await r.a.create(quick, A, B, { vs: 'partner' }));
      ok(await r.a.play(quick, id, A, { pick: 'shell' }));
      // Bo's half arrives without his phone putting the step together.
      await r.phoneB.set(sealedCollection(quick), `${id}.0.s1`, { match: id, n: 0, seat: 1, move: { pick: 'kelp' } }, { sealed: `${id}.0` });
      ok(await r.a.resolveSealed(quick, id, A, { away }));
      expect(doc(r.server, quick.collection, id).status).toBe('finished');
      const over = r.server.notices.filter((n) => n.notice.key === `over:${id}`);
      expect(over.map((n) => n.to).sort()).toEqual(away ? [A.id, B.id].sort() : [B.id]);
      if (away) expect(over.find((n) => n.to === A.id)!.notice).toMatchObject({ kind: 'info', title: 'You won Tide Toss!', link: `/f/${quick.feature}/m/${id}` });
    }
  });

  it('applies a step once when both phones resolve at the same moment', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(tideToss, A, B, { vs: 'partner' }));
    const stale = new FakePhone(r.server, B.id, A.id);
    stale.live = false;
    const b2 = createEngine(stale.deps());
    ok(await r.a.play(tideToss, id, A, { pick: 'wave' }));
    await r.phoneB.set(sealedCollection(tideToss), `${id}.0.s1`, { match: id, n: 0, seat: 1, move: { pick: 'wave' } }, { sealed: `${id}.0` });
    await stale.load(tideToss.collection);
    await stale.load(sealedCollection(tideToss));
    const [x, y] = await Promise.all([r.a.resolveSealed(tideToss, id, A), b2.resolveSealed(tideToss, id, B)]);
    expect(x.ok && y.ok).toBe(true);
    expect(doc(r.server, tideToss.collection, id).moveCount).toBe(1);
  });

  it('plays the AI half on the spot without peeking', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(tideToss, A, null, { vs: 'ai' }));
    const done = ok(await r.a.play(tideToss, id, A, { pick: 'shell' }));
    expect(done.waiting).toBeUndefined();
    expect(done.match.moveCount).toBe(1);
    expect(done.match.history).toHaveLength(2);
  });
});

describe('cleanup', () => {
  it('puts stale matches away, prunes old finished ones with their markers and stray sealed moves', async () => {
    const r = raft();
    const fresh = ok(await r.a.create(pebbles, A, B, { vs: 'partner' })).id;
    const old = ok(await r.a.create(pebbles, A, B, { vs: 'partner' })).id;
    const day = 24 * 60 * 60 * 1000;
    r.server.clock += 22 * day;
    ok(await r.a.play(pebbles, fresh, A, { take: 1 }));
    // 41 finished matches: the oldest one falls off the end.
    const finished: string[] = [];
    for (let i = 0; i < 41; i++) {
      const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner', config: { pebbles: 1 } }));
      ok(await r.a.play(pebbles, id, A, { take: 1 }));
      await r.a.settle(pebbles, id, A, 'Bo');
      await r.b.settle(pebbles, id, B, 'Ana');
      finished.push(id);
    }
    await r.phoneA.set(sealedCollection(pebbles), 'gone.0.s0', { match: 'gone', n: 0, seat: 0, move: {} });
    const out = await r.a.cleanup(pebbles, A);
    expect(out).toEqual({ abandoned: 1, removed: 1 });
    expect(doc(r.server, pebbles.collection, old).status).toBe('abandoned');
    expect(doc(r.server, pebbles.collection, fresh).status).toBe('active');
    expect(r.server.docs.has(`${pebbles.collection}/${finished[0]}`)).toBe(false);
    expect(r.server.docs.has(`${marksCollection(pebbles)}/${finished[0]}.ana`)).toBe(false);
    expect(r.server.docs.has(`${marksCollection(pebbles)}/${finished[1]}.ana`)).toBe(true);
    expect(r.phoneA.list(sealedCollection(pebbles))).toHaveLength(0);
  });
});

describe('nudge', () => {
  it('words a friendly reminder that links to the match', () => {
    const { a } = raft();
    expect(a.nudgeNotice(pebbles, 'm1', A)).toMatchObject({ feature: pebbles.feature, title: 'Ana waves from Pebbles', link: '/f/meta-fixture-pebbles/m/m1' });
  });
});

describe('notices in the words of the game', () => {
  const events: string[] = [];
  const worded = defineGame({
    ...tideToss,
    id: 'meta-fixture-worded',
    notice: ({ event, from, toSeat, standard }) => {
      events.push(`${event}:${toSeat}`);
      if (event === 'over') return null;
      return { title: `${from.name} is at the shore`, ...(event === 'half' ? { link: '/f/meta-fixture-worded/elsewhere' } : { body: standard.body }) };
    },
  });

  it('asks the game, keeps the key, and sends nothing for null', async () => {
    events.length = 0;
    const r = raft();
    const { id } = ok(await r.a.create(worded, A, B, { vs: 'partner' }));
    expect(r.server.notices.at(-1)!.notice).toMatchObject({ title: 'Ana is at the shore', kind: 'turn', key: turnKey(id), link: `/f/meta-fixture-worded/m/${id}` });
    ok(await r.a.play(worded, id, A, { pick: 'shell' }));
    expect(r.server.notices.at(-1)!.notice).toMatchObject({ title: 'Ana is at the shore', key: turnKey(id), link: '/f/meta-fixture-worded/elsewhere' });
    ok(await r.b.play(worded, id, B, { pick: 'kelp' }));
    const sent = r.server.notices.length;
    ok(await r.a.resign(worded, id, A));
    expect(events).toEqual(['start:1', 'half:1', 'turn:0', 'over:1']);
    expect(r.server.notices).toHaveLength(sent);
    expect(r.server.cleared.at(-1)).toEqual({ member: A.id, key: turnKey(id) });
  });

  it('falls back to its own words when notice() throws', async () => {
    const broken = defineGame({ ...pebbles, id: 'meta-fixture-broken', notice: () => { throw new Error('oops'); } });
    const r = raft();
    const { id } = ok(await r.a.create(broken, A, B, { vs: 'partner' }));
    ok(await r.a.play(broken, id, A, { take: 1 }));
    expect(r.server.notices.at(-1)!.notice.title).toBe('Your turn in Pebbles');
  });
});

describe('rematch from an older game', () => {
  it('joins the running game of the series, and starts the next one after the last', async () => {
    const r = raft();
    const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner' }));
    await playOut(r, id);
    const second = ok(await r.a.rematch(pebbles, id, A)).id;
    ok(await r.a.resign(pebbles, second, A)); // barely started: called off
    const third = ok(await r.b.rematch(pebbles, id, B)); // asked from the first game
    expect(third.id).toBe(`${id}-r3`);
    expect(third.match).toMatchObject({ status: 'active', seriesGame: 3, players: [A.id, B.id] });
    expect(doc(r.server, pebbles.collection, second).rematchId).toBe(third.id);
    expect(ok(await r.a.rematch(pebbles, id, A)).id).toBe(third.id);
  });
});

describe('a write the server never answers', () => {
  it('is reported as being offline, not as a missing game', async () => {
    vi.useFakeTimers();
    try {
      const r = raft();
      const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner' }));
      const deps = r.phoneA.deps();
      const db = Object.create(deps.db) as typeof deps.db;
      db.get = (coll, docId) => ({ ...deps.db.get(coll, docId)!, pending: true });
      const run = createEngine({ ...deps, db }).play(pebbles, id, A, { take: 1 });
      await vi.advanceTimersByTimeAsync(20_000);
      expect(await run).toMatchObject({ ok: false, reason: 'offline' });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('careful cleanup', () => {
  async function many(settleBoth: boolean) {
    const r = raft();
    const ids: string[] = [];
    for (let i = 0; i < 42; i++) {
      const { id } = ok(await r.a.create(pebbles, A, B, { vs: 'partner', config: { pebbles: 1 } }));
      ok(await r.a.play(pebbles, id, A, { take: 1 }));
      await r.a.settle(pebbles, id, A, 'Bo');
      if (settleBoth || i === 1) await r.b.settle(pebbles, id, B, 'Ana');
      ids.push(id);
    }
    return { r, ids };
  }

  it('keeps an old game until the partner who was away has recorded it, for up to 60 days', async () => {
    const { r, ids } = await many(false);
    expect(await r.a.cleanup(pebbles, A)).toEqual({ abandoned: 0, removed: 1 });
    expect(r.server.docs.has(`${pebbles.collection}/${ids[0]}`)).toBe(true);
    expect(r.server.docs.has(`${pebbles.collection}/${ids[1]}`)).toBe(false);
    expect((await r.b.settle(pebbles, ids[0], B, 'Ana')).status).toBe('settled');
    r.server.clock += 61 * 24 * 60 * 60 * 1000;
    expect((await r.a.cleanup(pebbles, A)).removed).toBe(1);
  });

  it('touches nothing when the server cannot be asked', async () => {
    const { r } = await many(true);
    await r.phoneA.load(pebbles.collection);
    r.phoneA.online = false;
    expect(await r.a.cleanup(pebbles, A)).toEqual({ abandoned: 0, removed: 0 });
  });

  it('leaves the locked-in move of a match alone that was started while it ran', async () => {
    const r = raft();
    const deps = r.phoneA.deps();
    let started = '';
    const db = Object.create(deps.db) as typeof deps.db;
    let reads = 0;
    db.list = (coll) => {
      const docs = deps.db.list(coll);
      if (coll !== tideToss.collection || reads++ > 0) return docs;
      // Right after the list was read, a new match and its first half arrive.
      const { data } = r.server.write(tideToss.collection, 'late', template, A.id);
      started = (data as MatchDoc).game;
      r.server.write(sealedCollection(tideToss), 'late.0.s0', { match: 'late', n: 0, seat: 0, move: { pick: 'wave' } }, A.id, { sealed: 'late.0' });
      return docs;
    };
    const { id } = ok(await r.a.create(tideToss, A, B, { vs: 'partner' }));
    const template = doc(r.server, tideToss.collection, id);
    await createEngine({ ...deps, db }).cleanup(tideToss, A);
    expect(started).toBe(tideToss.id);
    expect(r.server.docs.has(`${sealedCollection(tideToss)}/late.0.s0`)).toBe(true);
  });
});
