import { describe, expect, it } from 'vitest';
import { fuzzSelfPlay, normalizeRules, otherSeat, replay } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { allEdges, boxesOfEdge, edgeName, edgesOfBox } from '@/kits/table-board-kit';
import { PAGES, PRESETS, RESIDENTS, RULE_SPECS, WHY, lineName } from './content';
import {
  CLASSIC, applyEvent, closes, featsOf, game, hasFreePool, isSafe, openLines, openSides, resident, scoopPlan, scoopStep, shownOf, topology,
} from './rules';
import type { DotsMove, DotsRules, DotsState, Size } from './rules';
import { G2, G4, G5, G8, G10, moves, play, rnd, wander } from './testing';

const small: DotsRules = { size: 3, border: false };
const freeze = <T>(x: T): T => {
  if (typeof x === 'object' && x !== null) Object.values(x).forEach(freeze);
  return Object.freeze(x);
};

describe('the grid', () => {
  it('has the right number of lines and the checks of spec 4.1', () => {
    expect([3, 5, 6].map((n) => topology(n).ids.length)).toEqual([24, 60, 84]);
    const { index } = topology(5);
    expect(['h:0:0', 'h:5:4', 'v:0:0', 'v:4:5'].map((id) => index.get(id))).toEqual([0, 29, 30, 59]);
    expect(() => topology(4)).toThrow(RangeError);
  });
  it.each([3, 5, 6])('agrees with the board kit at %i', (n) => {
    const t = topology(n);
    expect(t.ids).toEqual(allEdges(n, n));
    t.ids.forEach((id, i) => expect([...t.poolsOf[i]!].sort()).toEqual([...boxesOfEdge(n, n, id)].sort()));
    for (let p = 0; p < n * n; p++) expect(t.sidesOf[p]!.map((i) => t.ids[i])).toEqual(edgesOfBox(n, n, p));
    for (const id of t.ids) expect(lineName(n as Size, id)).toBe(edgeName(n, n, id).replace('box', 'pool'));
  });
});

describe('setup', () => {
  it('places the residents of spec 4.8', () => {
    const at = (rules: DotsRules): DotsState => game.setup(rules, { seed: 'otter', n: 0 }, { firstSeat: 0 });
    expect(at(small).life).toEqual([0, 5, 0, 0, 5, 3, 0, 1, 3]);
    expect(at(CLASSIC).life).toEqual([0, 5, 0, 0, 5, 3, 0, 1, 3, 0, 5, 0, 0, 0, 0, 0, 0, 6, 7, 5, 8, 9, 0, 0, 6]);
    expect([0, 115, 116, 195, 196, 199].map(resident)).toEqual([0, 0, 1, 8, 9, 12]);
    expect(RESIDENTS).toHaveLength(13);
  });
  it('draws the border when asked, and refuses other sizes', () => {
    const s = game.setup({ size: 5, border: true }, { seed: 'x', n: 0 }, { firstSeat: 1 });
    expect(openLines(s)).toHaveLength(40);
    expect(s.lines.filter((x) => x === 3)).toHaveLength(20);
    expect([s.turn, s.first]).toEqual([1, 1]);
    expect(() => game.setup({ size: 4 as Size, border: false }, { seed: 'x', n: 0 }, { firstSeat: 0 })).toThrow(RangeError);
  });
  it('offers rules the core kit accepts', () => {
    for (const p of PRESETS) {
      const stored = normalizeRules(RULE_SPECS, p.rules); // only what has a spec: no word about the border
      expect(stored).toEqual({ size: p.rules.size });
      const s = game.setup(stored, { seed: 'x', n: 0 }, { firstSeat: 0 });
      expect(openLines(s)).toHaveLength(2 * p.rules.size! * (p.rules.size! + 1));
    }
  });
});

describe('golden games', () => {
  it('G1: one line closes two', () => {
    const s = play(3, 'h00 h01 h10 h11 v00 v02 v01');
    expect(s).toMatchObject({ score: [2, 0], turn: 0, made: [4, 3], run: 2, doubles: [1, 0], gifts: [0, 1], over: false });
    expect(s.last?.pools).toEqual([0, 1]);
  });
  it('G2: by a single pool', () => {
    const s = play(3, G2);
    expect(s).toMatchObject({ over: true, score: [4, 5], made: [12, 12], bestRun: [2, 4], gifts: [0, 1] });
    expect(s.pools.join('')).toBe('222122111');
    expect(game.outcome(s)).toEqual({ kind: 'win', winner: 1, reason: 'pools', margin: 1 });
    expect(featsOf(s).map((f) => f.id)).toEqual(['by-one', 'left-two']);
  });
  it('G3: the extra move is compulsory', () => {
    const s = play(3, 'h00 v00 h10 v01');
    expect(s).toMatchObject({ score: [0, 1], turn: 1, run: 1 });
    expect(game.legalMoves(s, 0)).toEqual([]);
    expect(game.toMove(s)).toBe(1);
  });
  it('G4: a chain to think about', () => {
    const s = play(3, G4);
    expect(s).toMatchObject({ score: [0, 1], turn: 0 });
    expect(openLines(s)).toHaveLength(9);
  });
  it('G5: scooping a chain', () => {
    const before = play(3, G5);
    const { ids } = topology(3);
    expect(before.turn).toBe(1);
    expect(scoopPlan(before).lines.map((i) => ids[i])).toEqual(['v:0:1', 'v:0:2', 'v:0:3']);
    expect(play(3, `${G5} s`)).toMatchObject({ score: [0, 3], turn: 1, made: [4, 6], run: 3 });
  });
  it('G6: leaving two', () => {
    expect(play(3, `${G5} v01 v03`)).toMatchObject({ score: [0, 1], turn: 0, gifts: [0, 1] });
    expect(play(3, `${G5} v01 v03 v02`)).toMatchObject({ score: [2, 1], turn: 0, doubles: [1, 0] });
  });
  it('G7: a loop', () => {
    const text = 'h00 h01 v00 v10 h20 h21 v02 v12 v01';
    expect(scoopPlan(play(3, text)).lines.map((i) => topology(3).ids[i])).toEqual(['h:1:0', 'h:1:1', 'v:1:1']);
    expect(play(3, `${text} s`)).toMatchObject({ score: [0, 4], turn: 1, doubles: [0, 1] });
  });
  it('G8: a clean sweep', () => {
    const s = play(3, G8);
    expect(s).toMatchObject({ over: true, score: [0, 9], made: [8, 16], bestRun: [0, 9] });
    expect(featsOf(s).map((f) => f.id)).toContain('long-run');
  });
  it('G9: with the border', () => {
    expect(openLines(game.setup({ size: 3, border: true }, { seed: 'g', n: 0 }, { firstSeat: 0 }))).toHaveLength(12);
    expect(play(3, 'h10 v01 h11', true)).toMatchObject({ score: [0, 1], turn: 0, made: [1, 2] });
  });
  it('G10: a long Classic', () => {
    const s = play(5, G10);
    expect(s).toMatchObject({ over: true, score: [12, 13], made: [28, 32], bestRun: [4, 8], doubles: [4, 0], gifts: [0, 3] });
    expect(s.pools.join('')).toBe('2222212222121121111221111');
  });
});

describe('moves', () => {
  it('explains every refusal', () => {
    const s = play(3, 'h00');
    const line = (id: string): DotsMove => ({ t: 'line', line: id });
    expect(game.explainIllegal!(s, line('h:0:0'), 1)).toBe(WHY.drawn);
    expect(game.explainIllegal!(s, line('h:9:0'), 1)).toBe(WHY.unknown);
    expect(game.explainIllegal!(s, null, 1)).toBe(WHY.unknown);
    expect(game.explainIllegal!(s, line('h:0:1'), 0)).toBe(WHY.turn);
    expect(game.explainIllegal!(s, { t: 'scoop' }, 1)).toBe(WHY.scoop);
    expect(game.explainIllegal!(s, line('h:0:1'), 1)).toBeNull();
    expect(game.explainIllegal!(play(3, G2), line('h:0:1'), 1)).toBe(WHY.over);
    expect(() => game.apply(s, line('h:0:0'), 1)).toThrow(WHY.drawn);
    expect(() => game.apply(s, { t: 'scoop' }, 1)).toThrow(WHY.scoop);
  });
  it('offers no Scoop for a single line, and forces only the very last line', () => {
    const one = play(3, 'h00 v00 h10');
    expect(hasFreePool(one)).toBe(true);
    expect(game.legalMoves(one, 1)).not.toContainEqual({ t: 'scoop' });
    expect(game.forced!(one, 1)).toBeNull();
    const nearly = game.setup(small, { seed: 'x', n: 0 }, { firstSeat: 0 });
    nearly.lines = nearly.lines.map((_, i) => (i === 5 ? 0 : 3));
    expect(game.forced!(nearly, 0)).toEqual({ t: 'line', line: topology(3).ids[5] });
    expect(game.forced!(nearly, 1)).toBeNull();
  });
  it('never changes its input, and reads its own notation', () => {
    for (let i = 0; i < 40; i++) {
      const s = freeze(wander(i % 2 ? 3 : 5, `frozen-${i}`));
      for (const m of game.legalMoves(s, s.turn)) {
        expect(() => game.apply(s, m, s.turn)).not.toThrow();
        expect(game.decode!(game.encode!(m))).toEqual(m);
      }
    }
    for (const bad of ['x', '', 'h:1', 'scoop', 'h:10:0']) expect(() => game.decode!(bad)).toThrow();
  });
  it('Scoop equals its lines drawn singly', () => {
    let seen = 0;
    for (let i = 0; seen < 200 && i < 4000; i++) {
      const s = wander(([3, 5, 6] as const)[i % 3]!, `scoop-${i}`);
      const plan = scoopPlan(s);
      if (plan.lines.length < 2 || s.over) continue;
      seen += 1;
      const whole = game.apply(s, { t: 'scoop' }, s.turn).state;
      let single = s;
      for (const line of plan.lines) {
        expect(closes(single, line).length).toBeGreaterThan(0);
        single = game.apply(single, { t: 'line', line: topology(s.n).ids[line]! }, s.turn).state;
      }
      expect({ ...single, last: null }).toEqual({ ...whole, last: null });
      expect(whole.over || whole.turn === s.turn).toBe(true);
      expect(hasFreePool(whole)).toBe(false);
    }
    expect(seen).toBe(200);
  });
  it('the display follows the events of every move', () => {
    for (let i = 0; i < 200; i++) {
      const s = wander(([3, 5, 6] as const)[i % 3]!, `show-${i}`);
      if (s.over) continue;
      for (const m of game.legalMoves(s, s.turn)) {
        const { state, events } = game.apply(s, m, s.turn);
        const shown = events.reduce(applyEvent, shownOf(s));
        expect(shown).toEqual(shownOf(state));
        expect(events.reduce(applyEvent, shown)).toEqual(shown); // an optimistic move is never drawn twice
        const [e] = events;
        if (e?.t === 'scoop') expect(e.lines.reduce((now, _, k) => scoopStep(now, e, k), shownOf(s))).toEqual(shown);
      }
    }
  });
});

describe('words', () => {
  const names: [string, string] = ['Sam', 'Robin'];
  const said = (size: Size, text: string): string[] => {
    const list = moves(text);
    let s = game.setup({ size, border: false }, { seed: 'g', n: 0 }, { firstSeat: 0 });
    let lines: string[] = [];
    for (const m of list) {
      const a = game.apply(s, m, s.turn);
      s = a.state;
      lines = a.events.map((e) => game.describe(e, names));
    }
    return lines;
  };
  it('describes each kind of event', () => {
    expect(said(3, 'h12')).toEqual(['Sam drew above row 2, pool 3.']);
    expect(said(3, 'h31')).toEqual(['Sam drew below row 3, pool 2.']);
    expect(said(3, 'v13')).toEqual(['Sam drew right of row 2, pool 3.']);
    expect(said(3, 'v10')).toEqual(['Sam drew left of row 2, pool 1.']);
    expect(said(3, 'h00 v00 h10 v01')).toEqual(['Robin closed a pool and goes again.']);
    expect(said(3, 'h00 h01 h10 h11 v00 v02 v01')).toEqual(['Sam closed two pools with one line.']);
    expect(said(3, `${G5} s`)).toEqual(['Robin scooped 3 pools.']);
    expect(said(3, G2).at(-1)).toBe('All drawn: Sam 4, Robin 5.');
    expect(game.describe({ t: 'end', score: [18, 18] }, names)).toBe('All drawn: 18 each. Level.');
    expect(game.describe({ t: 'line', seat: 0, line: 'h:0:0', pools: [0], n: 3, final: true }, names)).toBe('Sam closed a pool.');
  });
  it('keeps the rules pages short', () => {
    expect(PAGES).toHaveLength(4);
    for (const p of PAGES) {
      expect(p.title.length).toBeLessThanOrEqual(32);
      expect(p.body.length).toBeLessThanOrEqual(320);
    }
  });
  it('the demos show what their page says', () => {
    const ends = PAGES.map((p) => {
      let s = game.setup(small, { seed: 'demo', n: 0 }, { firstSeat: 0 });
      s.lines = topology(3).ids.map((id) => (p.demo.before.includes(id) ? 3 : 0));
      expect(s.lines.filter((x) => x === 3)).toHaveLength(p.demo.before.length);
      for (const t of p.demo.steps) s = game.apply(s, game.decode!(t), s.turn).state;
      return s;
    });
    expect(ends.map((s) => s.score)).toEqual([[0, 0], [2, 0], [2, 0], [3, 0]]);
    expect(ends[1]!.doubles).toEqual([1, 0]);
    expect(ends[2]!).toMatchObject({ gifts: [1, 0], turn: 1 });
    // what is left behind is two pools with one line between them
    const left = openLines(ends[2]!).filter((l) => closes(ends[2]!, l).length === 2);
    expect(left.map((l) => topology(3).ids[l])).toEqual(['h:1:0']);
  });
});

describe('feats', () => {
  const end = (n: Size, score: [number, number], more: Partial<DotsState> = {}): DotsState => ({
    ...game.setup({ size: n, border: false }, { seed: 'f', n: 0 }, { firstSeat: 0 }), over: true, score, ...more,
  });
  const ids = (s: DotsState): string[] => featsOf(s).map((f) => f.id);
  it('asks for a longer run on a bigger board', () => {
    expect(ids(end(3, [7, 2], { bestRun: [5, 1] }))).toEqual([]);
    expect(ids(end(3, [7, 2], { bestRun: [6, 1] }))).toEqual(['long-run']);
    expect(ids(end(5, [14, 11], { bestRun: [11, 11] }))).toEqual([]);
    expect(featsOf(end(5, [14, 11], { bestRun: [12, 12] }))).toMatchObject([{ id: 'long-run', seat: 0, line: '12 pools claimed in one go.' }]);
    expect(featsOf(end(5, [11, 14], { bestRun: [12, 12] }))).toMatchObject([{ seat: 1 }]);
    expect(ids(end(6, [20, 16], { bestRun: [13, 1] }))).toEqual([]);
    expect(ids(end(6, [18, 18], { bestRun: [14, 1] }))).toEqual(['long-run']);
  });
  it('praises leaving two only when it won', () => {
    expect(ids(end(5, [15, 10], { gifts: [0, 3] }))).toEqual([]);
    expect(ids(end(5, [15, 10], { gifts: [1, 0] }))).toEqual(['left-two']);
    expect(ids(end(5, [13, 12], { gifts: [1, 0], bestRun: [12, 0] }))).toEqual(['by-one', 'long-run', 'left-two']);
  });
  it('has nothing to say about a match called early', () => expect(featsOf(play(3, G4))).toEqual([]));
});

describe('random games', () => {
  const sound = (s: DotsState): void => {
    const { sidesOf } = topology(s.n);
    expect(s.pools.filter((p) => p > 0)).toHaveLength(s.score[0] + s.score[1]);
    sidesOf.forEach((_, p) => {
      if ((s.pools[p] !== 0) !== (openSides(s, p) === 0)) throw new Error(`pool ${p} is claimed and open at once`);
    });
    expect(s.made[0] + s.made[1]).toBe(s.drawn);
    if (s.last && !s.over && s.last.seat !== s.turn) expect(s.run).toBe(0);
    if (s.last && s.last.seat === s.turn && !s.over) expect(s.run).toBeGreaterThan(0);
    if (s.over) expect(s.score[0] + s.score[1]).toBe(s.n * s.n);
    if (s.last?.pools.length === 0) expect(s.turn).toBe(otherSeat(s.last.seat));
  };
  it.each([
    [500, { size: 3, border: false }, 24], [500, { size: 5, border: false }, 60], [200, { size: 5, border: true }, 40], [200, { size: 6, border: false }, 84],
  ] as [number, DotsRules, number][])('%i games of %o obey the contract', (games, rules, maxCommits) => {
    const r = fuzzSelfPlay(game, { games, rules, seed: `fuzz-${rules.size}`, maxCommits, invariant: sound });
    expect(r.finished).toBe(games);
    if (rules.size !== 6) expect(r.draws).toBe(0);
  }, 120_000);
  it('a safe line never opens a pool', () => {
    for (let i = 0; i < 60; i++) {
      const s = wander(5, `safe-${i}`);
      if (s.over) continue;
      for (const line of openLines(s).filter((l) => isSafe(s, l))) {
        const next = game.apply(s, { t: 'line', line: topology(5).ids[line]! }, s.turn).state;
        for (const p of topology(5).poolsOf[line]!) expect(openSides(next, p)).toBeGreaterThan(1);
      }
    }
  });
  it('replays from its notation', () => {
    const first: Seat = 1;
    const list = moves(G5);
    expect(replay(game, small, 'again', first, list)).toEqual(replay(game, small, 'again', first, list.map((m) => game.decode!(game.encode!(m)))));
    expect(rnd('a')()).toBe(rnd('a')());
  });
});
