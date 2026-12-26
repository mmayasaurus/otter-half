import { describe, expect, it } from 'vitest';
import { bytesOf } from '../board';
import { packCells, unpackCells } from '../deps';
import { createState, legalMoves } from '../engine';
import { hasLine } from '../matches';
import { FULL, games, LONG } from '../testkit';
import type { LevelDef } from '../types';
import { parseLevelArt } from './art';
import { BAND_TARGET, calibrateLevel, comfortMoves } from './calibrate';
import { freePlayLevel, generateLevel, validateLevel } from './generate';
import { levelArt } from './levelArt';
import { VOYAGE_LEVELS } from './levels.generated';

describe('the bundled levels', () => {
  it('open settled, with a legal move, on many seeds, and identically for the same seed', LONG, () => {
    const wrong: string[] = [];
    for (const def of VOYAGE_LEVELS) {
      for (let seed = 0; seed < games(12, 50); seed++) {
        const state = createState(def, seed);
        const settled = !hasLine(bytesOf(state)) && state.cells.every((c) => (c.tile !== null) !== (c.hole || c.barnacle > 0));
        if (!settled || legalMoves(state).length === 0) wrong.push(`${def.id} seed ${seed}`);
        if (seed === 0) expect(createState(def, seed)).toEqual(state);
      }
    }
    expect(wrong).toEqual([]);
  });
  it('introduce the specials one at a time over the first eight', () => {
    expect(VOYAGE_LEVELS.slice(0, 8).map((l) => l.specials ?? 3)).toEqual([0, 1, 1, 2, 2, 2, 3, 3]);
    expect(VOYAGE_LEVELS.slice(8).every((l) => (l.specials ?? 3) === 3)).toBe(true);
  });
  it('introduce barnacles, kelp and anchors where the ramp says', () => {
    const has = (l: LevelDef, chars: RegExp): boolean => chars.test(levelArt(l).join(''));
    const first = (chars: RegExp): number => VOYAGE_LEVELS.findIndex((l) => has(l, chars)) + 1;
    expect([first(/[sS]/), first(/[123x]/), first(/k/), first(/A/)]).toEqual([6, 14, 25, 35]);
    expect(VOYAGE_LEVELS.findIndex((l) => l.current) + 1).toBe(10);
  });
  it('spot check: one level per band in each quarter of the voyage plays inside its band', LONG, () => {
    // Fewer games scatter more: 0.15 is about two standard deviations at 60 games. The seeds are fixed, so the
    // result is the same on every machine.
    const [runs, slack] = FULL ? [100, 0.07] : [60, 0.15];
    const off: string[] = [];
    for (let quarter = 0; quarter < 4; quarter++) {
      for (const band of ['calm', 'rolling', 'choppy'] as const) {
        const def = VOYAGE_LEVELS.slice(quarter * 30, quarter * 30 + 30).filter((l) => l.band === band)[1];
        const { passRate } = calibrateLevel(def, runs);
        const { min, max } = BAND_TARGET[band];
        if (passRate < min - slack || passRate > max + slack) off.push(`${def.id} ${band}: ${passRate}`);
      }
    }
    expect(off).toEqual([]);
  });
  it('calibration reports one sorted entry per run, and the same result every time', LONG, () => {
    const def = VOYAGE_LEVELS[30];
    const c = calibrateLevel(def, 20);
    expect(c.needed).toHaveLength(20);
    expect(c.needed).toEqual([...c.needed].sort((x, y) => x - y));
    expect(c.winScores).toEqual([...c.winScores].sort((x, y) => x - y));
    expect(c.winScores).toHaveLength(c.needed.filter((n) => n <= def.moves).length);
    expect(c.passRate).toBe(c.winScores.length / 20);
    expect(calibrateLevel(def, 20)).toEqual(c);
  });
});

describe('generated and free-play levels', () => {
  it('are valid and deterministic far past the end of the voyage', LONG, () => {
    for (let index = 0; index < 400; index++) {
      const def = generateLevel(index, index * 31 + 7);
      expect(validateLevel(def)).toEqual([]);
      if (index % 20 === 0) expect(generateLevel(index, index * 31 + 7)).toEqual(def);
      expect(def.index).toBe(index);
    }
  });
  it('mirror left to right: holes, sand, barnacles, kelp and anchors', () => {
    for (let index = 0; index < 240; index++) {
      // Which sand cells are deep is decided innermost first, so only the depth may differ between two halves.
      for (const row of levelArt(generateLevel(index, 3)).map((text) => text.replace(/S/g, 's'))) {
        expect(row).toBe([...row].reverse().join(''));
      }
    }
  });
  it('free play: five glasses, a current every four swaps, nothing else, ends as won', () => {
    const def = freePlayLevel(99, 15);
    expect(def).toMatchObject({ glasses: 5, moves: 15, objectives: [], mask: '', current: { every: 4 } });
    expect(def.presets).toBeUndefined();
    expect(validateLevel(def)).toEqual([]);
    expect(freePlayLevel(99, 15)).toEqual(def);
    expect(freePlayLevel(100, 15).id).not.toBe(def.id);
  });
  it('comfort changes the moves by 15% up or 10% down', () => {
    const def = { ...freePlayLevel(1, 15), moves: 21 };
    expect([comfortMoves(def, 'calm'), comfortMoves(def, 'rolling'), comfortMoves(def, 'choppy')]).toEqual([25, 21, 19]);
  });
});

describe('validateLevel', () => {
  const ok = parseLevelArt(['A......', '.......', '..1.1..', '.......', '..k.k..', '.......', 'sssSsss', '.......'], {
    id: 'ok', index: 0, glasses: 5, moves: 20, band: 'calm', stars: [1, 2, 3], current: { row: 5, dir: 1, every: 4 },
    objectives: [{ kind: 'clear-sand' }, { kind: 'sink-anchors', count: 1 }, { kind: 'crack-barnacles', count: 2 }],
  });
  const redraw = (rows: string[]): LevelDef => ({ ...parseLevelArt(rows, { ...ok, objectives: [] }), current: undefined });
  const code = (cell: number, value: number): LevelDef => {
    const codes = unpackCells(ok.presets ?? '', 6, 56);
    codes[cell] = value;
    return { ...ok, presets: packCells(codes, 6) };
  };
  const open = '.......';
  it('accepts a good level', () => expect(validateLevel(ok)).toEqual([]));
  it.each<[string, LevelDef, RegExp]>([
    ['id', { ...ok, id: 'Bad Id' }, /id "/],
    ['glasses', { ...ok, glasses: 3 }, /glasses must/],
    ['moves', { ...ok, moves: 61 }, /moves must/],
    ['specials', { ...ok, specials: 4 as 3 }, /specials must/],
    ['stars', { ...ok, stars: [5, 4, 9] }, /stars must/],
    ['mask', { ...ok, mask: 'zz' }, /mask cannot/],
    ['presets', { ...ok, presets: 'zz' }, /presets cannot/],
    ['holes', redraw(['###.###', '##...##', open, open, open, open, open, '#.....#']), /more than 10 holes/],
    ['column', redraw(['...#...', '...#...', '...#...', '...#...', '...#...', open, open, open]), /column 3/],
    ['barnacles', redraw([open, '1111111', '111111.', open, open, open, open, open]), /more than 12 barnacles/],
    ['tangles', redraw([open, 'kkkkkkk', 'kk.....', open, open, open, open, open]), /more than 8 tangles/],
    ['anchors', redraw(['AAAAA..', open, open, open, open, open, open, open]), /more than 4 anchors/],
    ['deep anchor', code(5 * 7, 0x20), /starts below row 3/],
    ['stacked', code(2 * 7 + 2, 0x04 | 0x10), /stacks a barnacle/],
    ['tangled anchor', code(0, 0x30), /tangled anchor/],
    ['too many goals', { ...ok, objectives: [...ok.objectives, { kind: 'score', target: 5 }] }, /more than 3 objectives/],
    ['same goal twice', { ...ok, objectives: [{ kind: 'score', target: 5 }, { kind: 'score', target: 6 }] }, /appears twice/],
    ['score', { ...ok, objectives: [{ kind: 'score', target: 0 }] }, /score target/],
    ['glass', { ...ok, objectives: [{ kind: 'collect', glass: 5, count: 3 }] }, /glass 5/],
    ['count', { ...ok, objectives: [{ kind: 'collect', glass: 1, count: 100 }] }, /collect counts/],
    ['no sand', { ...freePlayLevel(1, 15), objectives: [{ kind: 'clear-sand' }] }, /needs sand/],
    ['anchor count', { ...ok, objectives: [{ kind: 'sink-anchors', count: 2 }] }, /anchor/],
    ['barnacle count', { ...ok, objectives: [{ kind: 'crack-barnacles', count: 3 }] }, /barnacle/],
    ['current speed', { ...ok, current: { row: 5, dir: 1, every: 1 } }, /current|every/],
    ['current row', { ...ok, current: { row: 8, dir: 1, every: 4 } }, /current|row/],
  ])('names the problem: %s', (_name, def, message) => {
    expect(validateLevel(def).join('\n')).toMatch(message);
  });
});

describe('level art', () => {
  it('reads back what it draws, for every bundled level', () => {
    // Art has one letter per cell, so kelp on sand is drawn as kelp; what art can say, it says exactly.
    for (const def of VOYAGE_LEVELS) {
      const art = levelArt(def);
      const { id, index, glasses, moves, objectives, stars, band } = def;
      expect(levelArt(parseLevelArt(art, { id, index, glasses, moves, objectives, stars, band }))).toEqual(art);
    }
  });
  it('refuses a wrong size or letter', () => {
    const rest = { id: 'x', index: 0, glasses: 4, moves: 10, objectives: [], band: 'calm' as const, stars: [0, 0, 0] as [number, number, number] };
    expect(() => parseLevelArt(['.......'], rest)).toThrow();
    expect(() => parseLevelArt(Array.from({ length: 8 }, () => '......q'), rest)).toThrow();
  });
});
