// The two-phone flows of the acceptance checklist, on simulated phones (spec 10 and 11).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shiftDay } from '../logic/seeds';
import type { ChallengeInput, RunResult } from '../types';
import { onePhone, twoPhones } from '../testing/phones';
import type { Phone, World } from '../testing/phones';

const NOON = '2026-12-23T12:00:00Z'; // a Wednesday
const GAME = 'arcade-tidestack';

afterEach(() => {
  vi.useRealTimers();
});

let runs = 0;
const run = (score: number, over: Partial<RunResult> = {}): RunResult => ({
  gameId: GAME, variantId: 'sprint', seed: 5, rulesVersion: 1, score, durationMs: 60_000, comfort: 'rolling',
  context: { kind: 'free' }, runId: `run${++runs}`, ...over,
});
const settled = async <T,>(w: { pass(ms: number): Promise<void> }, work: Promise<T>): Promise<T> => {
  // Attach a handler first: a rejection while the clock is moving must not count as unhandled.
  const result = work.then((value) => ({ value }), (error: unknown) => ({ error }));
  await w.pass(4000);
  const r = await result;
  if ('error' in r) throw r.error;
  return r.value;
};
const send = (w: World, p: Phone, over: Partial<ChallengeInput> = {}) =>
  settled(w, p.createChallenge({ gameId: GAME, variantId: 'sprint', style: 'blind', rulesVersion: 1, seed: 5, ...over }));
const answer = (w: World, p: Phone, challengeId: string, score: number, over: Partial<RunResult> = {}) =>
  settled(w, p.submitRun(run(score, { context: { kind: 'challenge', challengeId }, ...over })));
const first = (score: number) => ({ score, durationMs: 60_000, comfort: 'rolling' as const });

/** Everything that counts: the rope, the rivalry, the couple's wallet. */
function books(w: World) {
  const sum = (coll: string, field: string) => w.server.ids(coll).reduce((n, id) => n + (w.server.data<Record<string, number>>(coll, id)?.[field] ?? 0), 0);
  return {
    knots: sum('arcade-kit.weeks', 'knots'), together: sum('arcade-kit.weeks', 'together'),
    wins: sum('arcade-kit.rivalry', 'wins'), ties: sum('arcade-kit.rivalry', 'ties'), coop: sum('arcade-kit.rivalry', 'coop'),
  };
}
const inbox = (w: World) => w.server.ids('core.inbox').map((id) => w.server.data<Record<string, unknown>>('core.inbox', id)!);
const noErrors = (w: World) => expect([...w.a.phone.errors, ...w.b.phone.errors]).toEqual([]);

describe('a finished run', () => {
  it('keeps the best, counts runs and pays the first dip of the day once', async () => {
    const w = await twoPhones(NOON);
    const one = await settled(w, w.a.submitRun(run(500)));
    expect(one).toMatchObject({ personalBest: true, raftBest: true, countedAs: 'free' });
    expect(one.previousBest).toBeUndefined();
    expect(one.rewards.map((r) => [r.moment, r.shells])).toEqual([['run.first-of-day', 3]]);
    const two = await settled(w, w.a.submitRun(run(400)));
    expect(two).toMatchObject({ personalBest: false, previousBest: 500, rewards: [] });
    const three = await settled(w, w.a.submitRun(run(900)));
    expect(three.rewards.map((r) => r.moment)).toEqual(['run.personal-best']);
    expect(w.server.data('arcade-kit.bests', `${GAME}.sprint.memberA`)).toMatchObject({ score: 900, runs: 3 });
    noErrors(w);
  });

  it('counts the same runId once', async () => {
    const w = await twoPhones(NOON);
    const result = run(500);
    const [x, y] = await settled(w, Promise.all([w.a.submitRun(result), w.a.submitRun({ ...result })]));
    expect(y).toBe(x);
    await settled(w, w.a.submitRun(result));
    expect(w.server.data('arcade-kit.bests', `${GAME}.sprint.memberA`)).toMatchObject({ runs: 1 });
  });

  it('works without a connection and catches up afterwards', async () => {
    const w = await twoPhones(NOON);
    w.a.phone.setOnline(false);
    const outcome = await settled(w, w.a.submitRun(run(700)));
    expect(outcome).toMatchObject({ personalBest: true, countedAs: 'free' });
    expect(w.server.ids('arcade-kit.bests')).toEqual([]);
    w.a.phone.setOnline(true);
    await w.pass(4000);
    expect(w.server.data('arcade-kit.bests', `${GAME}.sprint.memberA`)).toMatchObject({ score: 700, runs: 1 });
    noErrors(w);
  });

  it('rejects nonsense', async () => {
    const w = await twoPhones(NOON);
    await expect(settled(w, w.a.submitRun(run(NaN)))).rejects.toMatchObject({ code: 'bad-score' });
    await expect(settled(w, w.a.submitRun(run(1, { variantId: 'nope' })))).rejects.toMatchObject({ code: 'unknown-variant' });
  });

  it('keeps the ghost of the best run', async () => {
    const w = await twoPhones(NOON);
    const ghost = (score: number) => ({ v: 1 as const, seed: 5, rulesVersion: 1, score, inputs: 'AAE' });
    await settled(w, w.a.submitRun(run(500, { ghost: ghost(500) })));
    await settled(w, w.a.submitRun(run(300, { ghost: ghost(300) })));
    expect(w.server.data('arcade-kit.ghosts', `best.${GAME}.sprint.memberA`)).toMatchObject({ score: 500, inputs: 'AAE' });
  });

  it('works alone on the raft', async () => {
    const w = await onePhone(NOON);
    const outcome = await settled(w, w.a.submitRun(run(500)));
    expect(outcome).toMatchObject({ personalBest: true, raftBest: true });
    await expect(settled(w, w.a.createChallenge({ gameId: GAME, variantId: 'sprint', style: 'blind', rulesVersion: 1 })))
      .rejects.toMatchObject({ code: 'not-paired' });
  });
});

describe('blind duel (checklist 9)', () => {
  it('stays sealed, reveals on both phones and moves everything exactly once', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { first: first(900), note: 'winner picks the film' });
    const seen = w.b.readChallenge(id)!;
    expect(seen).toMatchObject({ role: 'answerer', theirsIn: true, canPlay: true, note: 'winner picks the film' });
    expect(seen.theirs).toBeUndefined();
    expect(JSON.stringify(w.b.phone.sdk().db.list('arcade-kit.sealed'))).not.toContain('900');
    expect(inbox(w)).toHaveLength(1);
    expect(inbox(w)[0]).toMatchObject({ kind: 'turn' });

    const outcome = await answer(w, w.b, id, 400);
    expect(outcome.countedAs).toBe('challenge');
    await w.pass(4000);
    const [a, b] = [w.a.readChallenge(id)!, w.b.readChallenge(id)!];
    for (const v of [a, b]) expect(v).toMatchObject({ status: 'revealed', winner: 'memberA', payout: { shellsEach: 5, pearls: 1, xp: 6 } });
    expect([a.mine?.score, a.theirs?.score, b.mine?.score, b.theirs?.score]).toEqual([900, 400, 400, 900]);
    expect(books(w)).toEqual({ knots: 1, together: 0, wins: 1, ties: 0, coop: 0 });
    expect(w.server.applied.filter((x) => x.ops.some((op) => op.op === 'merge' && (op.patch as { status?: string }).status === 'revealed'))).toHaveLength(1);

    // Each phone claims its own Shells when it opens the shells; the same amount for both, once.
    for (const [p, v] of [[w.a, a], [w.b, b]] as const) {
      await settled(w, p.claimReveal(v));
      await settled(w, p.claimReveal(v));
      p.markChallengeSeen(id);
    }
    await w.pass(1000);
    expect(w.a.readChallenge(id)!.seen && w.b.readChallenge(id)!.seen).toBe(true);
    noErrors(w);
  });

  it('settles once when both phones race for it', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a);
    await Promise.all([answer(w, w.a, id, 700), answer(w, w.b, id, 700)]);
    await Promise.all([w.a.kit.sweepNow(), w.b.kit.sweepNow(), w.pass(5000)]);
    expect(w.a.readChallenge(id)).toMatchObject({ status: 'revealed', winner: 'tie' });
    expect(books(w)).toEqual({ knots: 0, together: 1, wins: 0, ties: 1, coop: 0 });
    noErrors(w);
  });

  it('takes one dip only, and only on its own seed', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { first: first(900) });
    expect((await answer(w, w.a, id, 9000)).countedAs).toBe('free');
    expect(w.a.readChallenge(id)!.mine?.score).toBe(900);
    await expect(answer(w, w.b, id, 1, { seed: 6 })).rejects.toMatchObject({ code: 'context-mismatch' });
  });

  it('settles after the answer came in while offline', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { first: first(900) });
    w.b.phone.setOnline(false);
    expect((await answer(w, w.b, id, 950)).countedAs).toBe('challenge');
    expect(w.b.readChallenge(id)!.theirs).toBeUndefined();
    w.b.phone.setOnline(true);
    await w.pass(6000);
    expect(w.a.readChallenge(id)).toMatchObject({ status: 'revealed', winner: 'memberB' });
    expect(books(w).knots).toBe(1);
  });

  it('allows three open per game', async () => {
    const w = await twoPhones(NOON);
    for (let i = 0; i < 3; i++) await send(w, w.a);
    await expect(send(w, w.a)).rejects.toMatchObject({ code: 'too-many' });
    await expect(send(w, w.a, { gameId: 'arcade-pearl-volley', variantId: 'x' })).rejects.toMatchObject({ code: 'unknown-variant' });
    expect((await send(w, w.b)).role).toBe('setter');
  });
});

describe('a best set by a sealed dip', () => {
  const partnerSees = (p: Phone, whose: string) => p.readPartnerBest(GAME, 'sprint', whose)?.score;
  const feedText = (w: World) => w.server.ids(`core.activity.${NOON.slice(0, 7)}`).map((id) => w.server.data<{ text: string }>(`core.activity.${NOON.slice(0, 7)}`, id)!.text);

  it('stays quiet on the other phone until the blind pair opens', async () => {
    const w = await twoPhones(NOON);
    await settled(w, w.a.submitRun(run(500)));
    await settled(w, w.b.submitRun(run(600)));
    const before = { feed: feedText(w).length, inbox: inbox(w).length };
    const { id } = await send(w, w.a);
    const mine = await answer(w, w.a, id, 9100);
    expect(mine).toMatchObject({ personalBest: true, raftBest: true, countedAs: 'challenge' });
    await w.pass(4000);

    expect(partnerSees(w.b, 'memberA')).toBe(500);
    expect(feedText(w)).toHaveLength(before.feed);
    expect(inbox(w).filter((i) => i.kind !== 'turn')).toHaveLength(before.inbox);
    const shared = [`core.activity.${NOON.slice(0, 7)}`, 'core.inbox', 'core.stats'].flatMap((coll) => w.server.ids(coll).map((d) => w.server.data(coll, d)));
    expect(JSON.stringify(shared)).not.toMatch(/9,?100/);
    // A run of their own is measured against what they can see.
    expect(await settled(w, w.b.submitRun(run(700)))).toMatchObject({ raftBest: true });

    await answer(w, w.b, id, 400);
    await w.pass(4000);
    expect(partnerSees(w.b, 'memberA')).toBe(9100);
    expect(feedText(w)).not.toEqual([]);
    expect(feedText(w).join(' ')).not.toMatch(/9,?100/);
    noErrors(w);
  });

  it('waits for the day as well, keeps one stand-in through two sealed dips, and lets a free best through', async () => {
    const w = await twoPhones(NOON);
    const today = NOON.slice(0, 10);
    const pick = w.a.readDaily(today)!;
    const dip = (score: number) => run(score, { gameId: pick.gameId, variantId: pick.variantId, seed: pick.seed });
    const lower = pick.variantId === 'solo10';
    const [start, sealed, twice, open] = lower ? [900, 800, 700, 600] : [100, 200, 300, 400];
    const sees = () => w.b.readPartnerBest(pick.gameId, pick.variantId, 'memberA')?.score;
    await settled(w, w.a.submitRun(dip(start!)));
    await settled(w, w.a.submitRun({ ...dip(sealed!), context: { kind: 'daily', raftDay: today } }));
    await w.pass(2000);
    expect(sees()).toBe(start);
    const { id } = await send(w, w.a, { gameId: pick.gameId, variantId: pick.variantId });
    await settled(w, w.a.submitRun({ ...dip(twice!), seed: 5, context: { kind: 'challenge', challengeId: id } }));
    await w.pass(2000);
    expect(sees()).toBe(start);
    await settled(w, w.a.submitRun(dip(open!)));
    await w.pass(2000);
    expect(sees()).toBe(open);
    const doc = w.server.data<Record<string, unknown>>('arcade-kit.bests', `${pick.gameId}.${pick.variantId}.memberA`)!;
    expect(Object.keys(doc)).not.toContain('hold');
    expect(Object.keys(doc)).not.toContain('prev');
  });

  it('shows no first best at all while it is sealed, and shares no ghost of it', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a);
    const ghost = { v: 1 as const, seed: 5, rulesVersion: 1, score: 800, inputs: 'AAE' };
    await answer(w, w.a, id, 800, { ghost });
    await w.pass(2000);
    expect(partnerSees(w.b, 'memberA')).toBeUndefined();
    // A better free run without a ghost of its own must not set the old one free.
    await settled(w, w.a.submitRun(run(900)));
    await w.pass(2000);
    expect(partnerSees(w.b, 'memberA')).toBe(900);
    expect(w.server.data('arcade-kit.ghosts', `best.${GAME}.sprint.memberA`)).toBeUndefined();
  });

  it('is not told by the stand-in of the next best while the partner has not opened the shells', async () => {
    const w = await twoPhones(NOON);
    const best = () => w.server.data<{ score: number; prev?: { score: number }; before?: { score: number } }>('arcade-kit.bests', `${GAME}.sprint.memberA`)!;
    const duel = async (score: number, seed: number) => {
      const { id } = await send(w, w.a, { seed });
      await answer(w, w.a, id, score, { seed });
      return id;
    };
    await settled(w, w.a.submitRun(run(500)));
    const one = await duel(800, 5);
    await answer(w, w.b, one, 400);
    await duel(900, 6);
    expect(best()).toMatchObject({ score: 900, prev: { score: 500 } }); // 800 is still under Jo's unopened shell
    w.b.markChallengeSeen(one);
    await w.pass(1000);

    // Once they have opened it, the result is no secret any more.
    const two = await duel(1000, 7);
    await answer(w, w.b, two, 400, { seed: 7 });
    await settled(w, w.a.submitRun(run(1100)));
    expect(best()).toMatchObject({ score: 1100, before: { score: 500 } });
    w.b.markChallengeSeen(two);
    await w.pass(1000);
    await duel(1200, 8);
    expect(best()).toMatchObject({ score: 1200, prev: { score: 1100 } });
  });

  it('comes out when the challenge drifts', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a);
    await answer(w, w.a, id, 800);
    await w.pass(73 * 3_600_000);
    await w.pass(10_000);
    expect(partnerSees(w.b, 'memberA')).toBe(800);
  });
});

describe('a blind duel sent with my best run', () => {
  const month = NOON.slice(0, 7);
  const partnerSees = (w: World) => w.b.readPartnerBest(GAME, 'sprint', 'memberA')?.score;
  /** Everything the other phone could read a score from, apart from the best itself (read through the kit) and the sealed dip. */
  const shared = (w: World) => JSON.stringify([`core.activity.${month}`, 'core.inbox', 'core.stats', 'arcade-kit.challenges']
    .flatMap((coll) => w.server.ids(coll).map((d) => w.server.data(coll, d))));
  const both = async (w: World) => {
    await settled(w, w.a.submitRun(run(500)));
    await settled(w, w.b.submitRun(run(600)));
  };

  it('tucks the score back in: best, feed, ping and statistics', async () => {
    const w = await twoPhones(NOON);
    await both(w);
    const close = w.a.keepQuiet(); // the results screen is open
    const mine = await settled(w, w.a.submitRun(run(9123)));
    expect(mine).toMatchObject({ personalBest: true, raftBest: true });
    expect(partnerSees(w)).toBe(500);
    expect(shared(w)).not.toMatch(/9,?123/);
    const { id } = await send(w, w.a, { first: first(9123) });
    close();
    await w.pass(20 * 60_000);
    expect(partnerSees(w)).toBe(500);
    expect(shared(w)).not.toMatch(/9,?123/);
    expect(w.a.services.stats.get(GAME).me.plays).toBe(2);

    await answer(w, w.b, id, 700);
    await w.pass(4000);
    expect(partnerSees(w)).toBe(9123);
    noErrors(w);
  });

  it('shows no best at all when it was my first', async () => {
    const w = await twoPhones(NOON);
    const close = w.a.keepQuiet();
    await settled(w, w.a.submitRun(run(9123)));
    await send(w, w.a, { first: first(9123) });
    close();
    await w.pass(3000);
    expect(partnerSees(w)).toBeUndefined();
  });

  it('takes it back as far as it can when the news was already out', async () => {
    const w = await twoPhones(NOON);
    await both(w);
    await settled(w, w.a.submitRun(run(9123)));
    await w.pass(5000);
    expect(partnerSees(w)).toBe(9123);
    expect(shared(w)).toMatch(/9,123/);
    await send(w, w.a, { first: first(9123) });
    await w.pass(3000);
    expect(partnerSees(w)).toBe(500);
    expect(JSON.stringify([...w.server.ids(`core.activity.${month}`).map((d) => w.server.data(`core.activity.${month}`, d)), ...inbox(w)])).not.toMatch(/9,?123/);
  });

  it('tells everything once the results are left without a sealed duel, or a chase goes out', async () => {
    for (const how of ['leave', 'chase'] as const) {
      const w = await twoPhones(NOON);
      await both(w);
      const close = w.a.keepQuiet();
      await settled(w, w.a.submitRun(run(9123)));
      expect(partnerSees(w)).toBe(500);
      if (how === 'leave') close();
      else await send(w, w.a, { style: 'chase', first: first(9123) });
      await w.pass(3000);
      expect(partnerSees(w)).toBe(9123);
      expect(shared(w)).toMatch(/9,123/);
      expect(w.a.services.stats.get(GAME).me).toMatchObject({ plays: 2, bestScore: 9123 });
      expect(inbox(w).some((i) => i.kind === 'info')).toBe(true);
    }
  });

  it('comes out by itself when the phone dies on the results screen', async () => {
    const w = await twoPhones(NOON);
    await both(w);
    w.a.keepQuiet();
    await settled(w, w.a.submitRun(run(9123)));
    w.a.phone.setOnline(false);
    expect(partnerSees(w)).toBe(500);
    await w.pass(11 * 60_000);
    expect(partnerSees(w)).toBe(9123);
  });

  it('leaves a better, older best alone', async () => {
    const w = await twoPhones(NOON);
    await settled(w, w.a.submitRun(run(900)));
    await settled(w, w.a.submitRun(run(700)));
    await send(w, w.a, { first: first(700) });
    await w.pass(3000);
    expect(partnerSees(w)).toBe(900);
  });
});

describe('the Pearl of a duel', () => {
  const pearls = (w: World) => w.server.data<{ pearls?: number }>('core.wallet', 'wallet')?.pearls ?? 0;

  it('is on the payout even when the phone that paid it closed at once', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { first: first(777) });
    w.a.phone.setOnline(false);
    void w.b.submitRun(run(400, { context: { kind: 'challenge', challengeId: id } }));
    for (let i = 0; i < 3000 && pearls(w) === 0; i++) await w.pass(5);
    expect(pearls(w)).toBe(1);
    w.b.phone.setOnline(false);
    w.a.phone.setOnline(true);
    await w.pass(20_000);
    w.a.kit.sweepSoon(0);
    await w.pass(20_000);
    expect(w.a.readChallenge(id)!.payout).toEqual({ shellsEach: 5, pearls: 1, xp: 6 });
    expect(pearls(w)).toBe(1);
  });

  it('is known the moment the shells can be opened, before anything has been paid', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { first: first(777) });
    void w.b.submitRun(run(400, { context: { kind: 'challenge', challengeId: id } }));
    for (let i = 0; i < 3000 && w.a.readChallenge(id)!.status === 'open'; i++) await w.pass(5);
    expect(w.a.readChallenge(id)).toMatchObject({ status: 'revealed', payout: { shellsEach: 5, pearls: 1, xp: 6 } });
    // The phone that settled it goes away for good before it could pay: the other one pays exactly what was shown.
    w.b.phone.setOnline(false);
    await w.pass(20_000);
    w.a.kit.sweepSoon(0);
    await w.pass(20_000);
    expect(w.a.readChallenge(id)!.payout).toEqual({ shellsEach: 5, pearls: 1, xp: 6 });
    expect(pearls(w)).toBe(1);
  });

  it('goes to the first duel of the day only', async () => {
    const w = await twoPhones(NOON);
    const payouts = [];
    for (let i = 0; i < 2; i++) {
      const { id } = await send(w, w.a, { first: first(777) });
      await answer(w, w.b, id, 400);
      await w.pass(4000);
      payouts.push(w.a.readChallenge(id)!.payout?.pearls);
    }
    expect(payouts).toEqual([1, 0]);
    expect(pearls(w)).toBe(1);
  });
});

describe('a void', () => {
  it('never lands on top of a dip this phone does not know about yet', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { first: first(777) });
    w.a.phone.setOnline(false);
    w.b.phone.setOnline(false);
    await w.pass(73 * 3_600_000);
    w.b.phone.setOnline(true);
    await w.pass(10_000);
    expect(w.b.readChallenge(id)!.status).toBe('drifted');
    // Mara is back on a phone that has the headers but not (yet) the sealed collection.
    w.a.phone.forget('arcade-kit.sealed');
    w.a.phone.setOnline(true);
    await w.pass(15_000);
    expect(w.server.data<{ v?: { score: number } }>('arcade-kit.sealed', `c-${id}.memberA`)?.v?.score).toBe(777);
  });
});

describe('chase (checklist 10)', () => {
  it('counts three dips down and settles on the catch', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { style: 'chase', first: first(800) });
    expect(w.b.readChallenge(id)).toMatchObject({ attemptsLeft: 3, theirs: { score: 800 } });
    await answer(w, w.b, id, 500);
    await answer(w, w.b, id, 300);
    expect(w.b.readChallenge(id)).toMatchObject({ status: 'open', attemptsLeft: 1, mine: { score: 500 } });
    expect(w.a.readChallenge(id)!.theirs).toBeUndefined();
    await answer(w, w.b, id, 801);
    await w.pass(3000);
    expect(w.a.readChallenge(id)).toMatchObject({ status: 'revealed', winner: 'memberB', theirs: { score: 801 } });
    expect(books(w)).toMatchObject({ knots: 1, wins: 1 });
    noErrors(w);
  });

  it('settles early on "Call it"', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { style: 'chase', first: first(800) });
    await expect(settled(w, w.b.callChallenge(id))).rejects.toMatchObject({ code: 'not-allowed' });
    await answer(w, w.b, id, 500);
    await settled(w, w.b.callChallenge(id));
    await w.pass(3000);
    expect(w.b.readChallenge(id)).toMatchObject({ status: 'revealed', winner: 'memberA' });
  });

  it('tells the partner only once the pace is set', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { style: 'chase' });
    expect(inbox(w)).toHaveLength(0);
    expect(w.b.readChallenge(id)!.canPlay).toBe(false);
    await answer(w, w.a, id, 800);
    expect(inbox(w)).toHaveLength(1);
    expect(w.b.readChallenge(id)!.canPlay).toBe(true);
  });

  it('leaves the partner\'s turn in their inbox when the sender of a blind duel dips first', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a);
    await answer(w, w.a, id, 800);
    expect(inbox(w)).toHaveLength(1);
    await answer(w, w.b, id, 700);
    expect(inbox(w).filter((item) => item.kind === 'turn')).toHaveLength(0);
  });
});

describe('challenges that drift (checklist 11, 12)', () => {
  it('drifts after three days: nobody ahead, nothing moved, the lone dip open to both', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { first: first(900) });
    vi.setSystemTime(new Date('2026-12-26T12:01:00Z'));
    const before = inbox(w).length;
    await settled(w, w.b.kit.sweepNow());
    await settled(w, Promise.all([w.a.kit.sweepNow(), w.b.kit.sweepNow()]));
    const v = w.b.readChallenge(id)!;
    expect(v).toMatchObject({ status: 'drifted', closeReason: 'expired', theirs: { score: 900 } });
    expect(v.winner).toBeUndefined();
    expect(books(w)).toEqual({ knots: 0, together: 0, wins: 0, ties: 0, coop: 0 });
    expect(inbox(w).length).toBeLessThanOrEqual(before);
    noErrors(w);
  });

  it('closes when a phone with newer rules sees it; an older phone writes nothing', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { rulesVersion: 2 });
    const writes = w.server.applied.length;
    const { noteRules } = await import('./signal'); // the module graph of the phone booted last: Jo's
    noteRules(GAME, 1);
    await w.pass(3000);
    expect(w.b.readChallenge(id)!.status).toBe('open');
    expect(w.server.applied.length).toBe(writes);
    noteRules(GAME, 3);
    await w.pass(3000);
    expect(w.a.readChallenge(id)).toMatchObject({ status: 'drifted', closeReason: 'version' });
  });

  it('can be called back until it is answered', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a);
    await settled(w, w.a.withdrawChallenge(id));
    expect(w.b.readChallenge(id)).toMatchObject({ status: 'drifted', closeReason: 'withdrawn' });
    const other = await send(w, w.a);
    await answer(w, w.b, other.id, 5);
    await expect(settled(w, w.a.withdrawChallenge(other.id))).rejects.toMatchObject({ code: 'not-allowed' });
  });
});

describe('the daily dip (checklist 13, 14)', () => {
  const dip = (w: World, p: Phone, score: number, raftDay = '2026-12-23') => {
    const d = p.readDaily(raftDay)!;
    return settled(w, p.submitRun(run(score, { gameId: d.gameId, variantId: d.variantId, seed: d.seed, context: { kind: 'daily', raftDay } })));
  };

  it('is the same on both phones, sealed until both are in, then paid and drawn once', async () => {
    const w = await twoPhones(NOON);
    const [a, b] = [w.a.readDaily('2026-12-23')!, w.b.readDaily('2026-12-23')!];
    expect([a.gameId, a.variantId, a.seed]).toEqual([b.gameId, b.variantId, b.seed]);
    expect(w.server.data('arcade-kit.daily.2026', '2026-12-23')).toMatchObject({ gameId: a.gameId });

    const one = await dip(w, w.a, 5000);
    expect(one).toMatchObject({ countedAs: 'daily', daily: { revealed: false } });
    expect(one.rewards.map((r) => r.moment)).toContain('daily.done');
    expect(w.b.readDaily('2026-12-23')).toMatchObject({ theirsIn: true, revealed: false });
    expect(w.b.readDaily('2026-12-23')!.theirs).toBeUndefined();
    expect((await dip(w, w.a, 9000)).countedAs).toBe('free');

    await dip(w, w.b, 7000);
    await w.pass(4000);
    const [ra, rb] = [w.a.readDaily('2026-12-23')!, w.b.readDaily('2026-12-23')!];
    expect(ra.revealed && rb.revealed).toBe(true);
    expect(ra.pairScore).toBe(rb.pairScore);
    expect(ra.pairScore).toBeGreaterThanOrEqual(20);
    expect(books(w)).toEqual({ knots: 0, together: 1, wins: 0, ties: 0, coop: 0 });
    expect(w.server.data('arcade-kit.daily.2026', '2026-12-23')).toMatchObject({ both: true });

    // Each phone remembers for itself that the shells have been opened.
    expect([ra.unopened, rb.unopened]).toEqual([true, true]);
    w.a.markDailySeen('2026-12-23');
    await w.pass(1000);
    expect([w.a, w.b].map((p) => p.readDaily('2026-12-23')!.unopened)).toEqual([undefined, true]);
    expect(w.server.data('arcade-kit.daily.2026', '2026-12-23')).toMatchObject({ both: true, seen: { memberA: true } });
    noErrors(w);
  });

  it('opens a lone dip after midnight with no Pearl, no shell and no message', async () => {
    const w = await twoPhones('2026-12-23T21:00:00Z');
    await dip(w, w.a, 5000);
    const pearls = () => JSON.stringify(w.server.applied).match(/"pearls"/g)?.length ?? 0;
    const [before, notes] = [pearls(), inbox(w).length];
    vi.setSystemTime(new Date('2026-12-24T12:00:00Z'));
    await settled(w, Promise.all([w.a.kit.sweepNow(), w.b.kit.sweepNow()]));
    await settled(w, w.b.kit.sweepNow());
    expect(w.b.readDaily('2026-12-23')).toMatchObject({ closed: true, theirs: { score: 5000 }, canPlay: false });
    const mine = w.a.readDaily('2026-12-23')!;
    expect(mine).toMatchObject({ revealed: true, mine: { score: 5000 } });
    expect(mine.pairScore).toBeUndefined();
    expect(books(w).together).toBe(0);
    expect(w.server.data('arcade-kit.daily.2026', '2026-12-23')!.both).toBeUndefined();
    expect([pearls(), inbox(w).length]).toEqual([before, notes]);
    noErrors(w);
  });

  it('remembers an opening that comes before anybody has written the day down', async () => {
    const w = await twoPhones(NOON);
    await dip(w, w.a, 5000);
    await dip(w, w.b, 7000);
    // As after a whole day offline: both sides are there, the day document is not.
    await settled(w, w.a.phone.sdk().db.del('arcade-kit.daily.2026', '2026-12-23'));
    w.a.markDailySeen('2026-12-23');
    await w.pass(2000);
    const day = w.server.data<Record<string, unknown>>('arcade-kit.daily.2026', '2026-12-23')!;
    expect(day).toMatchObject({ both: true, seen: { memberA: true } });
    expect(day.gameId).toBeTruthy();
    expect(w.a.readDaily('2026-12-23')!.unopened).toBeUndefined();
  });

  it('counts a run that crossed midnight', async () => {
    const w = await twoPhones('2026-12-23T21:00:00Z');
    vi.setSystemTime(new Date('2026-12-24T09:00:00Z'));
    expect((await dip(w, w.a, 5000, '2026-12-23')).countedAs).toBe('daily');
    expect((await dip(w, w.a, 5000, shiftDay('2026-12-24', -2))).countedAs).toBe('free');
  });

  it('agrees even when one phone was offline and has other games installed', async () => {
    const w = await twoPhones(NOON);
    const d = w.b.readDaily('2026-12-23')!;
    w.b.phone.setOnline(false);
    await dip(w, w.b, 5000);
    await dip(w, w.a, 6000);
    w.b.phone.setOnline(true);
    await w.pass(6000);
    expect(w.a.readDaily('2026-12-23')).toMatchObject({ revealed: true, gameId: d.gameId });
    expect(books(w).together).toBe(1);
  });
});

describe('sealed pairs (checklist 15)', () => {
  it('hides, then opens, and refuses a second value', async () => {
    const w = await twoPhones(NOON);
    await settled(w, w.a.putSealed('splash/r1', { taps: 12 }));
    expect(w.b.readPair('splash/r1')).toMatchObject({ theirsIn: true, open: false });
    expect(w.b.readPair('splash/r1').theirs).toBeUndefined();
    await settled(w, w.b.putSealed('splash/r1', { taps: 15 }));
    expect(w.a.readPair('splash/r1')).toMatchObject({ mine: { taps: 12 }, theirs: { taps: 15 }, open: true });
    await expect(w.b.putSealed('splash/r1', { taps: 99 })).rejects.toMatchObject({ code: 'already-put' });
  });
});

describe('comfort (checklist 16)', () => {
  it('is visible to the partner', async () => {
    const w = await twoPhones(NOON);
    await settled(w, w.a.setLevel(GAME, 'calm'));
    expect(w.b.levelIn(w.server.data('arcade-kit.comfort', 'memberA'), GAME)).toBe('calm');
    expect(w.a.levelIn(undefined, GAME)).toBe('rolling');
  });
});

describe('outcomes (checklist 17)', () => {
  const o = { gameId: GAME, kind: 'versus', winner: 'memberB', key: 'match:42' } as const;

  it('counts a key once however many phones report it', async () => {
    const w = await twoPhones(NOON);
    await settled(w, Promise.all([w.a.recordOutcome(o), w.b.recordOutcome(o)]));
    await settled(w, w.a.recordOutcome(o));
    expect(books(w)).toMatchObject({ knots: 1, wins: 1 });
  });

  it('delivers later what was reported offline, in the week it happened', async () => {
    const w = await twoPhones('2026-12-27T20:00:00Z'); // Sunday evening
    w.a.phone.setOnline(false);
    await settled(w, w.a.recordOutcome(o));
    expect(books(w).knots).toBe(0);
    vi.setSystemTime(new Date('2026-12-28T08:00:00Z'));
    w.a.phone.setOnline(true);
    await settled(w, w.a.kit.sweepNow());
    await settled(w, w.b.recordOutcome(o));
    expect(books(w).knots).toBe(1);
    expect(w.server.ids('arcade-kit.weeks')).toEqual([expect.stringMatching(/W52\.memberB$/)]);
  });

  it('pays the together milestone once per week', async () => {
    const w = await twoPhones(NOON);
    for (let i = 0; i < 8; i++) await settled(w, w.a.recordOutcome({ gameId: GAME, kind: 'coop', key: `c${i}` }));
    await w.pass(3000);
    expect(w.a.readWeek('2026-12-23')).toMatchObject({ together: 8, togetherFull: true });
    const paid = JSON.stringify(w.server.applied).match(/ak:ms:together:/g) ?? [];
    expect(paid.length).toBeGreaterThan(0);
    noErrors(w);
  });
});

describe('drafts, records and pruning', () => {
  it('keeps a draft private and clears it with the run', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a);
    const context = { kind: 'challenge', challengeId: id } as const;
    await settled(w, w.b.writeDraft(context, { elapsedMs: 1234.6, blob: 'half' }));
    expect(w.a.phone.sdk().db.list('arcade-kit.drafts')).toEqual([]);
    expect(w.b.phone.sdk().db.list('arcade-kit.drafts')[0]?.data).toMatchObject({ elapsedMs: 1235, blob: 'half' });
    await answer(w, w.b, id, 5);
    expect(w.server.ids('arcade-kit.drafts')).toEqual([]);
  });

  it('keeps the better co-op record in either direction', async () => {
    const w = await twoPhones(NOON);
    const put = (p: Phone, value: number) => settled(w, p.submitCoopRecord('arcade-cairn', 'tallest', value, 'higher'));
    expect([await put(w.a, 10), await put(w.b, 9), await put(w.b, 12)].map((r) => r.record)).toEqual([true, false, true]);
    expect((await settled(w, w.a.submitCoopRecord('arcade-sand-sketches', 'fast', 50, 'lower'))).record).toBe(true);
    expect((await settled(w, w.a.submitCoopRecord('arcade-sand-sketches', 'fast', 60, 'lower'))).record).toBe(false);
  });

  it('clears old leftovers and keeps what matters', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { first: first(900) });
    await answer(w, w.b, id, 400);
    await w.pass(3000);
    vi.setSystemTime(new Date('2027-02-10T12:00:00Z'));
    await settled(w, w.a.kit.sweepNow());
    await settled(w, w.b.kit.sweepNow());
    await settled(w, w.a.kit.sweepNow());
    expect(w.server.ids('arcade-kit.challenges')).toEqual([]);
    expect(w.server.ids('arcade-kit.sealed')).toEqual([]);
    expect(w.server.ids('arcade-kit.bests')).toEqual([`${GAME}.sprint.memberB`]);
    expect(books(w).knots).toBe(1);
  });
});

describe('dip again', () => {
  it('goes back into a chase with dips left, otherwise starts fresh', async () => {
    const w = await twoPhones(NOON);
    const { id } = await send(w, w.a, { style: 'chase', first: first(800) });
    const result = run(500, { context: { kind: 'challenge', challengeId: id } });
    await settled(w, w.b.submitRun(result));
    expect(w.b.retryRun(result)).toEqual({ seed: 5, context: result.context });
    await answer(w, w.b, id, 900);
    await w.pass(3000);
    expect(w.b.retryRun(result).context).toEqual({ kind: 'free' });
  });
});
