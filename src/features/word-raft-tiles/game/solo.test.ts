import { describe, expect, it } from 'vitest';
import { decodeMove } from '@/kits/word-tiles-kit';
import { BUBBLES } from '../data/copy';
import { ADJECTIVES, NOUNS } from '../data/names';
import { replayCached } from './defs';
import { LATE_GAME } from './late-game';
import { NAME_COUNT, anotherName, raftName } from './names';
import { bubbleLine, bubbleTrigger, giveUp, newSolo, rngFor, soloCounts, soloLogRow, soloMove, soloOutcome } from './solo';
import type { SoloDoc } from './solo';

const fresh = (log: string[] = [], humanSeat: 0 | 1 = 0): SoloDoc =>
  newSolo({ gameId: 'g', name: 'The Salty Crumpet', level: 2, humanSeat, start: { seed: LATE_GAME.seed, log }, at: 10 });
const move = (i: number) => decodeMove(LATE_GAME.log[i]!);

describe('a solo game', () => {
  it('takes my move and the otter’s, then ends by itself', () => {
    const one = soloMove(fresh(), move(0), 11);
    expect(one).toMatchObject({ status: 'active', updatedAt: 11, game: { log: [LATE_GAME.log[0]], mode: 'solo' } });
    expect(replayCached(soloMove(one, move(1), 12).game).turn).toBe(0);
    const last = LATE_GAME.log.length - 1;
    const over = soloMove(fresh(LATE_GAME.log.slice(0, last)), move(last), 99);
    expect(over).toMatchObject({ status: 'finished', finishedAt: 99 });
    expect(soloOutcome(over)).toEqual({ outcome: 'win', scores: [247, 236] });
    expect(() => soloMove(over, { kind: 'pass' }, 100)).toThrow();
    expect(() => soloMove(fresh(), { kind: 'place', tiles: [{ cell: 0, letter: 'q' }] }, 1)).toThrow();
  });
  it('counts as a loss from six moves on and as nothing before', () => {
    const early = fresh(LATE_GAME.log.slice(0, 5));
    const late = fresh(LATE_GAME.log.slice(0, 6));
    expect([soloCounts(early), soloCounts(late)]).toEqual([false, true]);
    expect(giveUp(early, 20)).toMatchObject({ status: 'abandoned' });
    expect(giveUp(late, 20)).toMatchObject({ status: 'finished', resigned: true, finishedAt: 20 });
    expect(soloOutcome(giveUp(late, 20)).outcome).toBe('loss');
    expect(giveUp(giveUp(late, 20), 30).finishedAt).toBe(20);
  });
  it('keeps a row for the log', () => {
    const row = soloLogRow({ ...fresh(LATE_GAME.log, 1), status: 'finished', finishedAt: 50 });
    expect(row).toMatchObject({ level: 2, humanSeat: 1, outcome: 'loss', scores: [247, 236], bestWord: 'quake', bestScore: 38, finishedAt: 50 });
  });
  it('rolls the same dice for the same turn', () => {
    const roll = (n: number) => Array.from({ length: 5 }, rngFor(7, n));
    expect(roll(3)).toEqual(roll(3));
    expect(roll(3)).not.toEqual(roll(4));
  });
});

describe('the otter speaks', () => {
  const at = (n: number, human: 0 | 1 = 0) => bubbleTrigger(replayCached(fresh(LATE_GAME.log.slice(0, n)).game), human, null);
  it('at the moments that matter', () => {
    expect(bubbleTrigger(replayCached(fresh().game), 0, null)).toBeNull();
    expect(at(2)).toBe('their-big');
    expect(at(1, 1)).toBe('my-big' === at(1, 0) ? 'their-big' : 'open');
    expect(at(40)).toBe('pass');
    const state = replayCached(fresh(LATE_GAME.log).game);
    expect([bubbleTrigger(state, 0, 'win'), bubbleTrigger(state, 0, 'loss'), bubbleTrigger(state, 0, 'draw')]).toEqual(['lose', 'win', 'draw']);
    expect(bubbleLine(1, null, 'g', 1)).toBeNull();
    expect(BUBBLES[3].open).toContain(bubbleLine(3, 'open', 'g', 1));
    const small = Array.from({ length: 60 }, (_, i) => bubbleLine(2, 'small', 'g', i)).filter(Boolean);
    expect(small.length).toBeGreaterThan(8);
    expect(small.length).toBeLessThan(35);
  });
  it('briefly, in 54 lines and three pools of six', () => {
    for (const level of [1, 2, 3] as const) {
      const { small, ...triggers } = BUBBLES[level];
      expect(Object.values(triggers)).toHaveLength(9);
      expect(small).toHaveLength(6);
      const all = [...Object.values(triggers).flat(), ...small];
      expect(new Set(all).size).toBe(24);
      for (const line of all) expect(line.length).toBeLessThanOrEqual(60);
    }
  });
});

describe('raft names', () => {
  it('names the same number the same way', () => {
    expect([ADJECTIVES.length, NOUNS.length]).toEqual([24, 24]);
    expect(raftName(0)).toBe('The Patient Barnacle');
    expect(new Set(Array.from({ length: NAME_COUNT }, (_, i) => raftName(i))).size).toBe(NAME_COUNT);
    expect(raftName(NAME_COUNT + 3)).toBe(raftName(3));
    expect(anotherName('The Patient Barnacle')).not.toBe('The Patient Barnacle');
  });
  it('never sounds like money', () => {
    const text = [...ADJECTIVES, ...NOUNS, ...Object.values(BUBBLES).flatMap((b) => Object.values(b).flat())].join(' ').toLowerCase();
    expect(text).not.toMatch(/shell|pearl|coin|gold|treasure/);
  });
});
