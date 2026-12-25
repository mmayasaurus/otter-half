import { describe, expect, it } from 'vitest';
import { SG_POINTS } from './constants';
import { applyMove, createState, objectiveStatus, playSim, simOf, starsFor, withExtraMoves } from './engine';
import { artOf } from './levels/art';
import { board, cell, level, mv, unsettled } from './testkit';
import type { SgState, Step } from './types';

type Of<T extends Step['t']> = Extract<Step, { t: T }>;
const all = <T extends Step['t']>(steps: Step[], t: T): Array<Of<T>> => steps.filter((s): s is Of<T> => s.t === t);
const first = <T extends Step['t']>(steps: Step[], t: T): Of<T> => {
  const found = all(steps, t)[0];
  if (!found) throw new Error(`no ${t} step in ${steps.map((s) => s.t).join(' ')}`);
  return found;
};
const sorted = (cells: number[]): number[] => [...cells].sort((a, b) => a - b);
const row = (r: number): number[] => [0, 1, 2, 3, 4, 5, 6].map((c) => cell(c, r));
const col = (c: number): number[] => [0, 1, 2, 3, 4, 5, 6, 7].map((r) => cell(c, r));

// 'd d f d' in row 0 with a 'd' under the 'f': swapping (2,1) up completes a line of four.
const FOUR = { '0,0': 'd.', '1,0': 'd.', '2,0': 'f.', '3,0': 'd.', '4,0': 'b.', '2,1': 'd.' };
const FIVE = { ...FOUR, '4,0': 'd.', '5,0': 'b.' };
// A horizontal line of three waiting for its right-hand end, which comes from (3,3).
const THREE = { '0,3': 'd.', '1,3': 'd.', '2,3': 'f.', '3,3': 'd.' };

describe('invalid moves', () => {
  it.each([
    ['not-adjacent', mv(0, 0, 2, 0)], ['not-adjacent', { a: 6, b: 7 }], ['not-adjacent', { a: -1, b: 0 }], ['not-adjacent', { a: 0.5, b: 1.5 }],
    ['no-match', mv(0, 0, 1, 0)], ['fixed', mv(3, 5, 3, 6)], ['fixed', mv(5, 5, 5, 6)], ['fixed', mv(1, 6, 1, 7)],
  ] as const)('%s', (why, move) => {
    const state = board({ '3,5': '2.', '5,5': 'ak', '1,6': '#.' });
    const r = applyMove(state, move);
    expect(r.state).toBe(state);
    expect(r.steps).toEqual([{ t: 'invalid', ...move, why }]);
    expect(r.tally.valid).toBe(false);
  });
  it('a finished board takes no moves', () => {
    const state: SgState = { ...board(THREE), status: 'won' };
    expect(applyMove(state, mv(2, 3, 3, 3)).steps[0]).toMatchObject({ why: 'not-playing' });
  });
  it('never mutates its argument', () => {
    const state = board(FOUR, { floor: ['sssssss', '.......', '.......', '.......', '.......', '.......', '.......', '.......'] });
    const copy = structuredClone(state);
    applyMove(state, mv(2, 1, 2, 0));
    expect(state).toEqual(copy);
  });
});

describe('a plain match', () => {
  it('spends one move, clears, falls and refills in step order', () => {
    const { state, steps, tally } = applyMove(board(THREE), mv(3, 3, 2, 3));
    expect(steps.slice(0, 2).map((s) => s.t)).toEqual(['swap', 'clear']);
    expect(first(steps, 'clear')).toMatchObject({
      chain: 1, points: 30, cells: [cell(0, 3), cell(1, 3), cell(2, 3)], groups: [{ glass: 3, cells: [21, 22, 23] }],
    });
    expect(state.movesLeft).toBe(19);
    expect(state.movesMade).toBe(1);
    expect(tally.byGlass[3]).toBeGreaterThanOrEqual(3);
    expect(unsettled(state)).toEqual([]);
  });
  it('golden: the full step list for a fixed board and stream', () => {
    const { state, steps } = applyMove(board(THREE, { rng: 77, level: { glasses: 5 } }), mv(3, 3, 2, 3));
    expect(steps).toMatchInlineSnapshot(`
      [
        {
          "a": 24,
          "b": 23,
          "t": "swap",
        },
        {
          "barnacleHits": [],
          "barnaclesGone": [],
          "cells": [
            21,
            22,
            23,
          ],
          "chain": 1,
          "groups": [
            {
              "cells": [
                21,
                22,
                23,
              ],
              "glass": 3,
            },
          ],
          "points": 30,
          "sand": [],
          "t": "clear",
          "untangled": [],
        },
        {
          "falls": [
            {
              "from": 14,
              "to": 21,
            },
            {
              "from": 7,
              "to": 14,
            },
            {
              "from": 0,
              "to": 7,
            },
            {
              "from": 15,
              "to": 22,
            },
            {
              "from": 8,
              "to": 15,
            },
            {
              "from": 1,
              "to": 8,
            },
            {
              "from": 16,
              "to": 23,
            },
            {
              "from": 9,
              "to": 16,
            },
            {
              "from": 2,
              "to": 9,
            },
          ],
          "t": "fall",
        },
        {
          "cells": [
            0,
            1,
            2,
          ],
          "glasses": [
            2,
            0,
            3,
          ],
          "t": "refill",
        },
      ]
    `);
    expect(artOf(state)).toMatchInlineSnapshot(`
      [
        "c. a. d. d. e. f. a.",
        "a. b. c. f. a. b. c.",
        "c. d. e. b. c. d. e.",
        "e. f. a. f. e. f. a.",
        "c. d. e. f. a. b. c.",
        "e. f. a. b. c. d. e.",
        "a. b. c. d. e. f. a.",
        "c. d. e. f. a. b. c.",
      ]
    `);
    expect(state.rng).toMatchInlineSnapshot(`1199730220`);
  });
  it('multiplies tile points by the chain, capped at six', { timeout: 120_000 }, () => {
    let best = 0;
    for (let seed = 0; seed < 60; seed++) {
      let state = createState(level({ id: 'chains', glasses: 4, moves: 5 }), seed);
      while (state.status === 'playing') {
        const move = [...Array(56).keys()].flatMap((i) => [{ a: i, b: i + 1 }, { a: i, b: i + 7 }]).find((m) => applyMove(state, m).tally.valid);
        const r = applyMove(state, move as { a: number; b: number });
        for (const c of all(r.steps, 'clear')) {
          const glass = c.groups.reduce((n, g) => n + g.cells.length, 0);
          const extras = all(r.steps, 'activate').length + all(r.steps, 'special').length;
          if (extras === 0) expect(c.points).toBe(glass * 10 * Math.min(c.chain, 6));
          best = Math.max(best, c.chain);
        }
        state = r.state;
      }
    }
    expect(best).toBeGreaterThan(3);
  });
});

describe('making specials', () => {
  it('a line of four swapped vertically leaves a wave-v on the swapped cell', () => {
    const { steps } = applyMove(board(FOUR), mv(2, 1, 2, 0));
    expect(first(steps, 'special')).toEqual({ t: 'special', at: 2, special: 'wave-v', glass: 3, from: [0, 1, 2, 3] });
    expect(first(steps, 'clear').points).toBe(40 + SG_POINTS.wave);
  });
  it('a line of four swapped horizontally leaves a wave-h', () => {
    // Column 3 holds d d _ d at rows 2..5; the missing d waits at (4,4).
    const { steps } = applyMove(board({ '3,1': 'f.', '3,2': 'd.', '3,3': 'd.', '3,4': 'f.', '3,5': 'd.', '3,6': 'b.', '4,4': 'd.' }), mv(4, 4, 3, 4));
    expect(first(steps, 'special')).toMatchObject({ at: cell(3, 4), special: 'wave-h', glass: 3 });
  });
  it('a line of five leaves a colourless Moonstone, and a Wave at tier 1', () => {
    const full = applyMove(board(FIVE), mv(2, 1, 2, 0));
    expect(first(full.steps, 'special')).toMatchObject({ at: 2, special: 'moonstone', glass: -1 });
    const tier1 = applyMove(board(FIVE, { level: { specials: 1 } }), mv(2, 1, 2, 0));
    expect(first(tier1.steps, 'special')).toMatchObject({ at: 2, special: 'wave-v', glass: 3 });
  });
  it('an L leaves a Whirlpool at the corner, and nothing at tier 1', () => {
    // Corner (2,4): row 4 has d at 0 and 1, column 2 has d at 5 and 6; the corner piece comes from (3,4).
    const corner = { '0,4': 'd.', '1,4': 'd.', '2,4': 'a.', '3,4': 'd.', '2,5': 'd.', '2,6': 'd.', '2,7': 'b.', '4,4': 'b.' };
    const made = applyMove(board(corner), mv(3, 4, 2, 4));
    expect(first(made.steps, 'special')).toMatchObject({ at: cell(2, 4), special: 'whirlpool', glass: 3 });
    const tier1 = applyMove(board(corner, { level: { specials: 1 } }), mv(3, 4, 2, 4));
    expect(tier1.steps[1].t).toBe('clear');
    expect(tier1.steps[2].t).not.toBe('special');
  });
});

describe('setting specials off', () => {
  it('a Wave clears its whole row; a Wave caught in it fires too', () => {
    const { steps, tally } = applyMove(board({ ...THREE, '0,3': 'd-', '5,3': 'a|' }), mv(3, 3, 2, 3));
    expect(all(steps, 'activate').slice(0, 2)).toEqual([
      { t: 'activate', at: cell(0, 3), special: 'wave-h', cells: row(3) },
      { t: 'activate', at: cell(5, 3), special: 'wave-v', cells: col(5) },
    ]);
    expect(first(steps, 'clear').cells).toEqual(sorted([...new Set([...row(3), ...col(5)])]));
    expect(tally.specialsUsed.slice(0, 2)).toEqual(['wave-h', 'wave-v']);
  });
  it('a Whirlpool clears its 3 by 3, clipped at the edge', () => {
    const { steps } = applyMove(board({ ...THREE, '0,3': 'd@' }), mv(3, 3, 2, 3));
    expect(first(steps, 'activate').cells).toEqual([cell(0, 2), cell(1, 2), cell(0, 3), cell(1, 3), cell(0, 4), cell(1, 4)]);
  });
  it('a Moonstone swap gathers every tile of the partner colour, including tangled ones, which are only freed', () => {
    const start = board({ '3,3': 'M.', '6,7': 'bk' });
    const partner = start.cells[cell(4, 3)].tile?.glass as number;
    const spots = start.cells.flatMap((c, i) => (c.tile?.glass === partner ? [i] : []));
    const { steps, tally } = applyMove(start, mv(3, 3, 4, 3));
    const moved = spots.map((i) => (i === cell(4, 3) ? cell(3, 3) : i));
    expect(first(steps, 'activate')).toMatchObject({ at: cell(4, 3), special: 'moonstone', cells: sorted(moved) });
    const clear = first(steps, 'clear');
    expect(sorted([...clear.cells, ...clear.untangled])).toEqual(sorted([...moved, cell(4, 3)]));
    expect(clear.chain).toBe(1);
    expect(clear.points).toBe((clear.cells.length - 1) * 10 + clear.untangled.length * SG_POINTS.untangle);
    expect(tally.specialsUsed[0]).toBe('moonstone');
  });
  it('a Moonstone reached by a Wave takes the most numerous glass left', () => {
    const changes: Record<string, string> = { ...THREE, '0,3': 'd-', '6,3': 'M.' };
    for (const spot of ['0,0', '2,0', '4,0', '6,0', '1,6', '3,6', '5,6']) changes[spot] = 'e.';
    const { steps } = applyMove(board(changes), mv(3, 3, 2, 3));
    const moon = all(steps, 'activate')[1];
    expect(moon).toMatchObject({ at: cell(6, 3), special: 'moonstone' });
    expect(moon.cells).toEqual(expect.arrayContaining([0, 2, 4, 6].map((c) => cell(c, 0))));
  });
  it('anchors are immune; tangled tiles are freed and stay', () => {
    const { steps, state, tally } = applyMove(board({ ...THREE, '0,3': 'd-', '4,3': 'A.', '5,3': 'ak' }), mv(3, 3, 2, 3));
    const clear = first(steps, 'clear');
    expect(clear.cells).not.toContain(cell(4, 3));
    expect(clear.untangled).toEqual([cell(5, 3)]);
    expect(clear.cells).not.toContain(cell(5, 3));
    expect(state.cells.filter((c) => c.tile?.anchor)).toHaveLength(1);
    expect(tally.untangled).toBe(1);
  });
});

describe('two-special combos', () => {
  const pair = (from: string, to: string) => applyMove(board({ '3,4': from, '2,4': to }), mv(3, 4, 2, 4));
  it('cross: b\'s row and column', () => {
    const { steps } = pair('a-', 'b|');
    expect(first(steps, 'activate')).toMatchObject({ at: cell(2, 4), combo: 'cross', cells: sorted([...new Set([...row(4), ...col(2)])]) });
    expect(first(steps, 'clear').points).toBe(14 * 10 + SG_POINTS.combo);
    expect(all(steps, 'activate').filter((s) => s.combo)).toHaveLength(1);
  });
  it('tidal-cross: three rows and three columns', () => {
    expect(first(pair('a-', 'b@').steps, 'activate')).toMatchObject({ combo: 'tidal-cross' });
    expect(first(pair('a-', 'b@').steps, 'activate').cells).toHaveLength(3 * 7 + 3 * 8 - 9);
  });
  it('maelstrom: five by five, clipped', () => {
    const step = first(pair('a@', 'b@').steps, 'activate');
    expect(step.combo).toBe('maelstrom');
    expect(step.cells).toHaveLength(25);
  });
  it('wave-tide: every tile of the glass becomes a Wave and fires; tangled ones are freed', () => {
    const start = board({ '3,4': 'M.', '2,4': 'b-', '1,0': 'bk' });
    const { steps } = applyMove(start, mv(3, 4, 2, 4));
    const fires = all(steps.slice(0, steps.findIndex((s) => s.t === 'clear')), 'activate');
    expect(fires[0]).toMatchObject({ combo: 'wave-tide', special: 'moonstone', at: cell(2, 4) });
    for (const f of fires.slice(1)) expect(f.special).toBe(f.at % 2 === 0 ? 'wave-h' : 'wave-v');
    const others = start.cells.filter((c, i) => c.tile?.glass === 1 && !c.tile.tangled && i !== cell(2, 4)).length;
    expect(fires).toHaveLength(1 + others);
    expect(first(steps, 'clear').untangled).toEqual([1]);
  });
  it('whirl-tide and full-moon', () => {
    const whirl = applyMove(board({ '3,4': 'b@', '2,4': 'M.' }), mv(3, 4, 2, 4));
    expect(all(whirl.steps, 'activate')[0].combo).toBe('whirl-tide');
    expect(all(whirl.steps, 'activate')[1].special).toBe('whirlpool');
    const full = pair('M.', 'M.');
    expect(first(full.steps, 'activate').combo).toBe('full-moon');
    expect(first(full.steps, 'clear').cells).toHaveLength(56);
    expect(first(full.steps, 'clear').points).toBe(54 * 10 + SG_POINTS.combo);
    expect(unsettled(full.state)).toEqual([]);
  });
});

describe('sand and barnacles', () => {
  it('sand loses one layer per pass, only under removed tiles', () => {
    const floor = ['.......', '.......', '.......', 'SSs.s..', '.......', '.......', '.......', '.......'];
    const { steps, state, tally } = applyMove(board(THREE, { floor }), mv(3, 3, 2, 3));
    const clear = first(steps, 'clear');
    expect(clear.sand).toEqual([cell(0, 3), cell(1, 3), cell(2, 3)]);
    expect(clear.points).toBe(30 + 3 * SG_POINTS.sandLayer);
    if (all(steps, 'clear').length === 1) {
      expect([0, 1, 2, 4].map((c) => state.cells[cell(c, 3)].sand)).toEqual([1, 1, 0, 1]);
      expect(tally.sand).toBe(3);
    }
  });
  it('a barnacle takes one hit per pass however many neighbours clear', () => {
    const { steps } = applyMove(board({ ...THREE, '1,4': '3.', '0,4': '1.' }), mv(3, 3, 2, 3));
    const clear = first(steps, 'clear');
    expect(clear.barnacleHits).toEqual([cell(0, 4), cell(1, 4)]);
    expect(clear.barnaclesGone).toEqual([cell(0, 4)]);
    expect(clear.points).toBe(30 + 2 * SG_POINTS.barnacleHit + SG_POINTS.barnacleGone);
  });
  it('a direct effect and a neighbour in the same pass are still one hit', () => {
    const { steps } = applyMove(board({ ...THREE, '0,3': 'd-', '5,3': '3.' }), mv(3, 3, 2, 3));
    expect(first(steps, 'clear').barnacleHits).toEqual([cell(5, 3)]);
  });
  it('a cracked barnacle\'s cell fills on the next fall and its sand is exposed', () => {
    const floor = ['.......', '.......', '.......', '.......', '.s.....', '.......', '.......', '.......'];
    const { steps, state } = applyMove(board({ ...THREE, '1,4': '1.' }, { floor }), mv(3, 3, 2, 3));
    expect(first(steps, 'fall').falls.some((f) => f.to === cell(1, 4))).toBe(true);
    expect(state.cells[cell(1, 4)]).toMatchObject({ barnacle: 0, sand: 1 });
    expect(state.cells[cell(1, 4)].tile).not.toBeNull();
  });
});

describe('anchors', () => {
  it('sinks when it reaches the seabed, scores, and the column settles again', () => {
    const { steps, tally, state } = applyMove(
      board({ '0,7': 'd.', '1,7': 'd.', '2,7': 'f.', '3,7': 'd.', '1,6': 'A.' }, { level: { objectives: [{ kind: 'sink-anchors', count: 1 }] } }), mv(3, 7, 2, 7));
    const at = steps.findIndex((s) => s.t === 'sink');
    expect(steps[at]).toEqual({ t: 'sink', cells: [cell(1, 7)], points: 150 });
    expect(steps[at - 1].t).toBe('refill');
    expect(steps.slice(at + 1, at + 3).map((s) => s.t)).toEqual(['fall', 'refill']);
    expect(tally.anchors).toBe(1);
    expect(state.status).toBe('won');
  });
  it('the seabed is the lowest cell that is not a hole, and stacked anchors sink one after the other', () => {
    const { steps, state } = applyMove(
      board({ '1,7': '#.', '0,6': 'd.', '1,6': 'd.', '2,6': 'f.', '3,6': 'd.', '1,5': 'A.', '1,4': 'A.' }), mv(3, 6, 2, 6));
    expect(all(steps, 'sink').map((s) => s.cells)).toEqual([[cell(1, 6)], [cell(1, 6)]]);
    expect(state.cells.some((c) => c.tile?.anchor)).toBe(false);
  });
  it('an anchor may be one half of a match swap', () => {
    expect(applyMove(board({ '0,3': 'd.', '1,3': 'd.', '2,3': 'A.', '3,3': 'd.' }), mv(2, 3, 3, 3)).tally.valid).toBe(true);
  });
});

describe('objectives, winning and the finale', () => {
  const won = (over: Parameters<typeof board>[1], changes: Record<string, string> = THREE) => applyMove(board(changes, over), mv(3, 3, 2, 3));
  it('every kind of objective can finish a level', () => {
    const floor = ['.......', '.......', '.......', 'sss....', '.......', '.......', '.......', '.......'];
    expect(won({ level: { objectives: [{ kind: 'score', target: 30 }] } }).state.status).toBe('won');
    expect(won({ level: { objectives: [{ kind: 'collect', glass: 3, count: 3 }] } }).state.status).toBe('won');
    expect(won({ level: { objectives: [{ kind: 'clear-sand' }] }, floor }).state.status).toBe('won');
    expect(won({ level: { objectives: [{ kind: 'crack-barnacles', count: 1 }] } }, { ...THREE, '1,4': '1.' }).state.status).toBe('won');
  });
  it('is not won until every objective is met, and is lost when the moves run out', () => {
    const objectives = [{ kind: 'collect' as const, glass: 3, count: 3 }, { kind: 'score' as const, target: 99999 }];
    expect(won({ level: { objectives } }).state.status).toBe('playing');
    const last = won({ level: { objectives }, movesLeft: 1 });
    expect(last.state.status).toBe('lost');
    expect(last.steps.at(-1)).toEqual({ t: 'end', status: 'lost' });
  });
  it('a score run ends as won at zero moves, without a finale', () => {
    const r = won({ movesLeft: 1 });
    expect(r.state.status).toBe('won');
    expect(all(r.steps, 'finale')).toEqual([]);
  });
  it('leftover moves turn into Waves, score, and leave progress alone', () => {
    const r = won({ level: { objectives: [{ kind: 'collect', glass: 3, count: 3 }] }, movesLeft: 6 });
    const types = r.steps.map((s) => s.t);
    expect(types.indexOf('finale')).toBe(types.indexOf('end') + 1);
    const finale = first(r.steps, 'finale');
    expect(finale.points).toBe(5 * SG_POINTS.leftoverMove);
    expect(finale.cells).toHaveLength(5);
    expect(finale.specials).toEqual(['wave-h', 'wave-v', 'wave-h', 'wave-v', 'wave-h']);
    expect(r.state.movesLeft).toBe(0);
    expect(r.state.progress[0]).toBeLessThan(r.tally.byGlass[3] + 1);
    expect(r.steps.slice(types.indexOf('finale')).some((s) => s.t === 'reshuffle' || s.t === 'current')).toBe(false);
    expect(unsettled(r.state)).toEqual([]);
    expect(objectiveStatus(r.state)[0].met).toBe(true);
  });
  it('tally.points is the score change and the sum of the steps', () => {
    for (const movesLeft of [1, 2, 20]) {
      const start = board({ ...THREE, '0,3': 'd@', '1,4': '1.' }, { movesLeft, level: { objectives: [{ kind: 'crack-barnacles', count: 1 }] } });
      const r = applyMove(start, mv(3, 3, 2, 3));
      expect(r.tally.points).toBe(r.state.score);
      expect(r.steps.reduce((n, s) => n + ('points' in s ? s.points : 0), 0)).toBe(r.state.score);
    }
  });
  it('objectiveStatus counts sand as removed plus remaining, and stars count thresholds', () => {
    const floor = ['.......', '.......', '.......', 'sSs.S..', '.......', '.......', '.......', '.......'];
    const start = board(THREE, { floor, level: { objectives: [{ kind: 'clear-sand' }] } });
    expect(objectiveStatus(start)[0]).toMatchObject({ done: 0, goal: 6, met: false });
    const next = applyMove(start, mv(3, 3, 2, 3)).state;
    expect(objectiveStatus(next)[0].goal).toBe(6);
    const l = level({ stars: [100, 200, 300] });
    expect([99, 100, 250, 300].map((s) => starsFor(l, s))).toEqual([0, 1, 2, 3]);
  });
});

describe('withExtraMoves', () => {
  it('lends a move, revives a lost board with a legal move, and leaves a won one alone', () => {
    const start = board(THREE);
    expect(withExtraMoves(start, 1).movesLeft).toBe(21);
    expect(withExtraMoves(start, 0)).toBe(start);
    const lost: SgState = { ...board({}), movesLeft: 0, status: 'lost' };
    const back = withExtraMoves(lost, 3);
    expect(back).toMatchObject({ movesLeft: 3, status: 'playing' });
    expect(unsettled(back)).toEqual([]);
    const done: SgState = { ...start, status: 'won' };
    expect(withExtraMoves(done, 5)).toBe(done);
  });
});

it('playSim without a recorder gives the same board as applyMove', () => {
  const start = board({ ...THREE, '0,3': 'd@' }, { rng: 9 });
  const sim = simOf(start);
  playSim(sim, mv(3, 3, 2, 3), null);
  const { state } = applyMove(start, mv(3, 3, 2, 3));
  expect([sim.score, sim.rng.s, [...sim.b]]).toEqual([state.score, state.rng, [...simOf(state).b]]);
});
