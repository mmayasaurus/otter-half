import { beforeAll, describe, expect, it } from 'vitest';
import type { Action, BattleEvent, BattleState, CallingId, ContentIndex } from '@/kits/rpg-engine';
import { buildCues, cueAt, ROUND_LIMIT, showing, withLines } from './director';
import { bundleFor, sumTallies, talliesOf, tallyOf, tangleLeft, yarnFor } from './finish';
import { begin, exchange, realIndex, SEED, type Played } from './fixture.test-util';
import { hintFor } from './hints';
import { idsRead, lessonsFor, nextLesson, triggersNow } from './lessons';
import { notableOf } from './notable';
import { castOf, cardsOf, openingLine, settleTales } from './packExtras';
import { linksOf, planRows, splitRounds, tallyRound } from './reveal';
import { missedAt } from './splice';
import type { ExchangeTally, FightDoc } from './types';

let c: ContentIndex;
let fights: { rounds: Played[]; end: BattleState }[];
const CALLINGS: CallingId[] = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];
beforeAll(async () => {
  c = await realIndex();
  fights = ['fx0-two-threads', 'fx0-sock-and-sulk', 'fx0-granny', 'fx0-the-muddle'].flatMap((id, k) => CALLINGS.map((a, i) => {
    const rounds: Played[] = [];
    let s = begin(c, id, a, CALLINGS[(i + k + 1) % 6]!, 5, i % 4, `play-${id}-${i}`);
    while (!s.outcome && rounds.length < 30) {
      const x = exchange(s, c, 1 + (i % 3), `play-${id}-${i}`);
      rounds.push(x);
      s = x.end;
    }
    return { rounds, end: s };
  }));
});
const everyExchange = (): Played[] => fights.flatMap((f) => f.rounds);
const tally = (over: Partial<ExchangeTally> = {}): ExchangeTally => ({
  rounds: 1, splices: [], cashes: 1, unties: 0, staggers: 0, rallies: 0, guards: 1, assists: [], landed: 0, landedTied: 0, landedBare: 0, frazzled: 0, ignored: 0, best: 5, ...over,
});

describe('director', () => {
  it('keeps every event in order and every round within its limit', () => {
    for (const x of everyExchange()) {
      const t = buildCues(x.events);
      expect(t.cues.map((q) => q.i)).toEqual(x.events.map((_, i) => i));
      t.cues.forEach((q, i) => i > 0 && expect(q.at).toBeGreaterThanOrEqual(t.cues[i - 1]!.at));
      for (const r of t.rounds) {
        const raw = x.events.filter((_, i) => t.cues[i]!.round === r.n).length;
        // the floor of 60 percent lets only a very busy round run past it
        expect(r.end - r.at).toBeLessThan(raw > 30 ? 14_000 : ROUND_LIMIT + 1300);
      }
      const twice = buildCues(x.events, { speed: 2 });
      expect(twice.total).toBeCloseTo(t.total / 2, 5);
    }
  });
  it('plays one blow on several targets together', () => {
    const events: BattleEvent[] = [
      { t: 'round', n: 1 }, { t: 'act', uid: 'a', use: 'x', speed: 'steady' }, { t: 'hit', src: 'a', dst: 'f0', amount: 3 }, { t: 'hit', src: 'a', dst: 'f1', amount: 3 }, { t: 'hit', src: 'a', dst: 'f0', amount: 3 },
    ];
    const { cues } = buildCues(events);
    expect(cues[0]!.dur).toBe(0);
    expect(cues[3]!.at - cues[2]!.at).toBe(40);
    expect(cues[4]!.at - cues[3]!.at).toBe(260);
    expect(showing(cues, 3).map((q) => q.i)).toEqual([2, 3]);
    expect(cueAt(cues, 0)).toBe(1);
    expect(cueAt(cues, 1e9)).toBe(4);
    expect(cueAt(cues, -1)).toBe(-1);
  });
  it('is brief and even for reduced motion, and gives an unknown event no time', () => {
    const [x] = everyExchange();
    for (const q of buildCues(x!.events, { reduced: true }).cues) expect([0, 150]).toContain(q.dur);
    expect(buildCues([{ t: 'moonrise' } as unknown as BattleEvent]).total).toBe(0);
  });
  it('gives the first Splice its extra second', () => {
    const e: BattleEvent[] = [{ t: 'round', n: 1 }, { t: 'splice', opener: 'a', finisher: 'b', openId: 'x', finishId: 'y' }];
    expect(buildCues(e, { firstSplice: true }).total - buildCues(e).total).toBe(1000);
  });
  it('lets a hero speak at most once a round, with words from content', () => {
    let lines = 0;
    for (const x of everyExchange()) {
      const t = withLines(buildCues(x.events), x.end, c, SEED, { a: ['wry', 'gentle'], b: ['bold', 'sunny'] }, (text) => text);
      for (const r of t.rounds) {
        const said = t.cues.filter((q) => q.round === r.n && q.line);
        expect(said.length).toBeLessThanOrEqual(1);
        lines += said.length;
      }
    }
    expect(lines).toBeGreaterThan(5);
  });
});

describe('reading an exchange', () => {
  it('has one row per hero and round, with what was chosen', () => {
    for (const x of everyExchange()) {
      const rows = planRows(x.events, x.start);
      const rounds = splitRounds(x.events);
      expect(rounds[0]!.n).toBe(x.from);
      for (const seat of ['a', 'b'] as const) {
        expect(rows[seat].length).toBeLessThanOrEqual(rounds.length);
        for (const r of rows[seat]) if (r.kind === 'move') expect(typeof r.use).toBe('string');
      }
      for (const r of rounds) expect(tallyRound(r).n).toBe(r.n);
    }
  });
  it('sees a mark one left and the other cashed', () => {
    const events: BattleEvent[] = [
      { t: 'round', n: 3 }, { t: 'act', uid: 'b', use: 'q', speed: 'swift' }, { t: 'mark', dst: 'f0', id: 'soaked', op: 'add' },
      { t: 'act', uid: 'a', use: 'z', speed: 'steady' }, { t: 'mark', dst: 'f0', id: 'soaked', op: 'cash' }, { t: 'hit', src: 'a', dst: 'f0', amount: 20, cashed: 'soaked' },
    ];
    expect(linksOf(events)).toEqual([{ round: 3, from: 'b', to: 'a' }]);
    expect(notableOf(events, begin(c, 'fx0-two-threads'), c)).toEqual({ k: 'cash', from: 'b', to: 'a' });
  });
  it('finds the first notable thing, in the order of the spec', () => {
    const s = begin(c, 'fx0-two-threads', 'breakwater', 'whipcord', 5, 4);
    const run = (a: Action, b: Action): ReturnType<typeof notableOf> => {
      const x = exchange(s, c, 1, SEED, () => ({ a, b }));
      return notableOf(x.events, s, c, { a: ['cover-me'] });
    };
    const guard = (uid: string): Action => ({ use: 'guard', targets: [uid] });
    expect(run({ use: 'splice', splice: 'open', targets: ['f0', 'f1'] }, { use: 'splice', splice: 'finish', targets: ['f0'] })?.k).toBe('splice');
    expect(run({ use: 'basic', targets: ['f0'] }, { use: 'basic', targets: ['f0'] })).toEqual({ k: 'same', foe: 'f0' });
    expect(run(guard('a'), guard('b'))).toEqual({ k: 'guard' });
    expect(run(guard('a'), { use: 'basic', targets: ['f0'] })).toBeNull();
  });
});

describe('finishing', () => {
  it('makes the same bundle from the stored state alone, and nothing for a regroup', () => {
    const settled = fights.filter((f) => f.end.outcome === 'settled');
    expect(settled.length).toBeGreaterThan(5);
    for (const f of settled) {
      const one = bundleFor(f.end.encId, f.end, c);
      expect(bundleFor(f.end.encId, JSON.parse(JSON.stringify(f.end)) as BattleState, c)).toEqual(one);
      expect(one.xp).toBeUndefined();
      expect(one.loot!.length).toBeGreaterThan(0);
      const ids = one.codex!.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(bundleFor('fx0-two-threads', { ...settled[0]!.end, outcome: 'regroup' }, c)).toEqual({});
  });
  it('tallies the same whether or not the phone remembers the start', () => {
    for (const x of everyExchange()) {
      const t = tallyOf(x.events, x.end, c);
      expect(t.rounds).toBe(splitRounds(x.events).length);
      expect(tallyOf(JSON.parse(JSON.stringify(x.events)) as BattleEvent[], x.end, c)).toEqual(t);
      expect(JSON.stringify(t).length).toBeLessThan(420);
    }
  });
  it('puts at most four words of its own in the Yarn', () => {
    for (const f of fights) {
      const sum = sumTallies(f.rounds.map((x) => tallyOf(x.events, x.end, c)));
      const y = yarnFor(f.end, sum);
      expect(Object.keys(y).length).toBeLessThanOrEqual(4);
      expect(y.tally).toBe(`c${sum.cashes}u${sum.unties}`);
      expect('closest' in y).toBe(f.end.outcome !== 'settled');
      expect(tangleLeft(f.end)).toBeGreaterThanOrEqual(0);
    }
  });
  it('reads a fight document in order, counts the exchange in hand once, and chains a long sit', () => {
    const doc: FightDoc = { v: 1, runId: 'r', at: 1, x10: tally({ best: 9, frazzled: 1 }), x2: tally({ frazzled: 1 }), 'f_a-b': true };
    const list = talliesOf(doc, { from: 10, tally: tally({ best: 12, frazzled: 1 }) });
    expect(list.map((t) => t.best)).toEqual([5, 12]);
    expect(sumTallies(list)).toMatchObject({ frazzled: 2, best: 12, rounds: 2 });
    expect(sumTallies([]).best).toBe(0);
  });
});

describe('hints and lessons', () => {
  const hint = (over: Partial<ExchangeTally>, tether = 0): string => {
    const h = hintFor({ encounterId: 'none', sum: tally(over), tether, seed: 's' });
    return h.k === 'own' ? h.id : h.text;
  };
  it('picks the hint in the order of the spec', () => {
    expect(hintFor({ encounterId: 'e', chapter: { regroup: { lines: [], hints: { e: ['Look left.'] } } }, sum: tally({ landedTied: 1 }), tether: 0, seed: 's' })).toEqual({ k: 'pack', text: 'Look left.' });
    expect(hint({ landedTied: 1, landedBare: 1, cashes: 0 })).toBe('knots');
    expect(hint({ landedBare: 1, cashes: 0 })).toBe('windup');
    expect(hint({ cashes: 0 }, 4)).toBe('cash');
    expect(hint({ frazzled: 2 }, 3)).toBe('tether');
    expect(hint({ frazzled: 2, ignored: 1 })).toBe('rally');
    expect(hint({ ignored: 1 })).toBe('repeat');
    expect(hint({})).toBe('general');
  });
  it('teaches one card at a time, once, in words that are filled in', () => {
    const list = lessonsFor('fx0-two-threads', undefined, c, { partner: 'Birch', basic: 'Tug' });
    expect(list).toHaveLength(6);
    for (const l of list) expect(l.body).not.toMatch(/[{}]/);
    const now = triggersNow({ phase: 'plan', round: 1, tether: 3, knots: 0, anyFrazzled: false, echo: false, intents: [] });
    expect(nextLesson(list, now, {})?.id).toBe('basic');
    expect(nextLesson(list, now, { basic: true })?.id).toBe('splice');
    expect(nextLesson(list, now, { basic: true, splice: true, 'sealed-plans': true })).toBeNull();
    expect(triggersNow({ phase: 'sealed', round: 2, tether: 3, knots: 1, anyFrazzled: true, echo: true, intents: [] })).toEqual([]);
    expect(idsRead({ id: 'ch0-basic', title: '', body: '', by: '', trigger: 'battle-start' })).toEqual(['ch0-basic', 'basic']);
  });
});

describe('words of the content packs', () => {
  it('has a card and a name for everybody in the clearing', () => {
    for (const f of fights) {
      const rows = castOf(f.end, c);
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) if (r.kind === 'looseEnd') expect(cardsOf(c, r.defId).length).toBeGreaterThan(0);
      expect(openingLine(c, f.end.encId, 'k')).toBe(openingLine(c, f.end.encId, 'k'));
      if (f.end.outcome === 'settled' && rows.some((r) => r.kind === 'looseEnd')) expect(settleTales(f.end, c).every((t) => t.line !== '')).toBe(true);
    }
  });
});

describe('a Splice that did not come off', () => {
  const round: BattleEvent = { t: 'round', n: 1 };
  const act = (uid: string, was?: string): BattleEvent => ({ t: 'act', uid, use: 'guard', speed: 'steady', ...(was && { was }) });
  it('is told once: at the second half when both missed, or as a lone half', () => {
    const both = [round, act('a', 'splice'), act('f1'), act('b', 'splice')];
    expect(both.map((_, i) => missedAt(both, i))).toEqual([null, null, null, 'same']);
    const lone = [round, act('a', 'splice'), act('b'), round, act('b', 'splice')];
    expect(lone.map((_, i) => missedAt(lone, i))).toEqual([null, 'lone', null, null, 'lone']);
  });
});
