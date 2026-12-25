import { describe, expect, it } from 'vitest';
import { mulberry32, shuffledBag } from './bag';
import {
  ALPHABET, CELL_COUNT, LAYOUT, MOORING_CELL, PREMIUM_INFO, RAFT_RULES, cellName, cellOf, colOf, isSupported, rowOf,
  tileValue,
} from './rules';
import { newGame, replay } from './state';
import type { Premium } from './types';

const { premiums, values, distribution } = RAFT_RULES;
const count = (p: Premium): number => premiums.filter((x) => x === p).length;
const cells = Array.from({ length: CELL_COUNT }, (_, i) => i);
const layoutSurvives = (map: (row: number, col: number) => [number, number]): boolean =>
  cells.every((c) => premiums[c] === premiums[cellOf(...map(rowOf(c), colOf(c)))]);

describe('the whirlpool', () => {
  it('has the stated premium counts and plain corners', () => {
    expect(premiums).toHaveLength(121);
    expect([count('ripple'), count('swell'), count('current'), count('surge'), count('mooring')]).toEqual([16, 8, 8, 4, 1]);
    expect(count('none')).toBe(84);
    for (const corner of [0, 10, 110, 120]) expect(premiums[corner]).toBe('none');
    expect(premiums[MOORING_CELL]).toBe('mooring');
  });

  it('survives a quarter turn and none of the four mirrors', () => {
    expect(layoutSurvives((r, c) => [c, 10 - r])).toBe(true);
    expect(layoutSurvives((r, c) => [r, 10 - c])).toBe(false);
    expect(layoutSurvives((r, c) => [10 - r, c])).toBe(false);
    expect(layoutSurvives((r, c) => [c, r])).toBe(false);
    expect(layoutSurvives((r, c) => [10 - c, 10 - r])).toBe(false);
  });

  it('is built from the stated orbits', () => {
    const orbits: [Premium, [number, number][]][] = [
      ['surge', [[0, 2]]],
      ['current', [[1, 7], [3, 6]]],
      ['swell', [[0, 6], [1, 4]]],
      ['ripple', [[2, 2], [0, 9], [3, 4], [5, 2]]],
    ];
    for (const [premium, starts] of orbits) {
      const orbit = new Set<number>();
      for (const start of starts) {
        let [r, c] = start;
        for (let turn = 0; turn < 4; turn++) {
          orbit.add(cellOf(r, c));
          [r, c] = [c, 10 - r];
        }
      }
      expect([...orbit].sort((a, b) => a - b)).toEqual(cells.filter((c) => premiums[c] === premium));
    }
  });

  it('keeps premiums apart, and surges away from every other word premium', () => {
    const wordly = (p: Premium): boolean => PREMIUM_INFO[p].word > 1;
    for (const c of cells) {
      if (premiums[c] === 'none') continue;
      if (colOf(c) < 10) expect(premiums[c + 1]).toBe('none');
      if (rowOf(c) < 10) expect(premiums[c + 11]).toBe('none');
      if (premiums[c] !== 'surge') continue;
      const lineMates = cells.filter((d) => d !== c && (rowOf(d) === rowOf(c) || colOf(d) === colOf(c)));
      expect(lineMates.filter((d) => wordly(premiums[d]!))).toEqual([]);
    }
    expect(LAYOUT).toHaveLength(11);
  });
});

describe('tiles', () => {
  it('sums to 80 letters worth 165, with 31 vowels and two blanks', () => {
    const letters = [...ALPHABET];
    expect(Object.keys(distribution).sort()).toEqual(letters);
    expect(Object.keys(values).sort()).toEqual(letters);
    expect(letters.reduce((n, l) => n + distribution[l]!, 0)).toBe(80);
    expect(letters.reduce((n, l) => n + distribution[l]! * values[l]!, 0)).toBe(165);
    expect([...'aeiou'].reduce((n, l) => n + distribution[l]!, 0)).toBe(31);
    expect(RAFT_RULES.blanks).toBe(2);
  });

  it('matches the value and count table', () => {
    const table: [number, string][] = [
      [1, 'e9 a7 i6 o6 r6 n5 t5 l4 s4'], [2, 'd3 u3 c3'], [3, 'g2 p2 m2 h2'], [4, 'b2 y1'], [5, 'k1 f1 w1'],
      [6, 'v1'], [8, 'z1'], [9, 'x1'], [10, 'j1'], [11, 'q1'],
    ];
    let seen = 0;
    for (const [value, entries] of table) {
      for (const entry of entries.split(' ')) {
        expect([entry, values[entry[0]!], distribution[entry[0]!]]).toEqual([entry, value, Number(entry.slice(1))]);
        seen += 1;
      }
    }
    expect(seen).toBe(26);
    expect([tileValue('q'), tileValue('q', true), tileValue('?')]).toEqual([11, 0, 0]);
  });
});

describe('helpers', () => {
  it('converts and names cells', () => {
    expect(cellOf(5, 2)).toBe(57);
    expect([rowOf(57), colOf(57)]).toEqual([5, 2]);
    expect(cellName(57)).toBe('row 6, column 3');
    expect([isSupported(1), isSupported(2)]).toEqual([true, false]);
  });
});

describe('the bag (golden, frozen for ever)', () => {
  it.each([
    [1, 'ran?retlsdmnozudae?regipefebqiibllaoswonsrdaruyoektlhjrtntsaceogatcehciiuipnevxmao'],
    [2, 'lpehtzvnmcrsenioauueaoeendosilnitjihawret?yxksoapsefdrigoacbatarencluidqbr?lotmegr'],
    [20261225, 'emicijllwhoolkncnemetleuenrviatsicdnyiaebszttnitdpeharsouaogoapu?rqf?rbxgeaeaodrsr'],
  ])('seed %i', (seed, order) => {
    expect(shuffledBag(seed, RAFT_RULES).join('')).toBe(order);
    const state = newGame(seed, 'versus');
    expect(state.racks.map((r) => r.join(''))).toEqual([order.slice(0, 7), order.slice(7, 14)]);
    expect(state.bag.join('')).toBe(order.slice(14));
    expect(state.bagCount).toBe(68);
  });

  it('starts the generator with the stated numbers', () => {
    const r = mulberry32(1);
    expect([r(), r(), r()].map((x) => x.toFixed(8))).toEqual(['0.62707394', '0.00273572', '0.52744704']);
  });

  it('reshuffles after a swap as stated', () => {
    const state = replay(1, 'versus', [{ kind: 'swap', letters: ['r', 'n', 'r'] }]);
    expect(state.racks[0].join('')).toBe('a?etuda');
    expect(state.bag.join('')).toBe('rhieiengojnnems?blyppqdwshtcrbtrootorcurnsiuaigfxelitaekroceaavaeeil');
    expect(state.history[0]!.drawn).toEqual(['u', 'd', 'a']);
  });
});
