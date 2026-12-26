import { describe, expect, it } from 'vitest';
import { bytesOf, hasTile } from '../board';
import { botMove } from '../bot';
import { applyMove, createState } from '../engine';
import { freePlayLevel, generateLevel } from '../levels/generate';
import { sgRng } from '../prng';
import { board, cell, games, LONG, mv } from '../testkit';
import { followOffset, keyChoice, swipeTarget, tapChoice } from './input';
import { buildTimeline, catchUpRate, FAST_FORWARD_MS, fallTime, PASS_PAUSE, posesAt } from './timeline';

const LINE = { '0,0': 'd.', '1,0': 'd.', '2,0': 'f.', '3,0': 'd.', '4,0': 'b.' };

describe('buildTimeline', () => {
  it('ends on the engine\'s board after every move of whole games, with and without calm effects', LONG, () => {
    // Plain comparisons, collected: hundreds of thousands of `expect` calls are what used to make this slow.
    const wrong: string[] = [];
    const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-5;
    for (let n = 0; n < games(12, 40); n++) {
      let state = createState(n % 3 ? generateLevel((n * 11) % 120, n) : freePlayLevel(n, 15), n);
      const rng = sgRng(n);
      while (state.status === 'playing') {
        const before = bytesOf(state);
        const r = applyMove(state, botMove(state, rng, 0.8));
        for (const calm of [false, true]) {
          const t = buildTimeline(before, r.steps, { calm });
          const check = (ok: boolean, what: string): void => { if (!ok) wrong.push(`game ${n}, move ${r.state.movesMade}, calm ${calm}: ${what}`); };
          const target = bytesOf(r.state);
          check(t.final.every((c, i) => c === target[i]), 'ends on another board');
          let clock = 0;
          for (const seg of t.segments) {
            check(seg.start === clock && seg.end >= seg.start, `${seg.kind} is out of order`);
            clock = seg.end;
            // At the end of a segment every piece stands exactly where the next one picks it up.
            const at = posesAt(seg, seg.end - seg.start, calm).filter((p) => p.alpha > 0.01);
            const standing = [...seg.after].map((c, i) => (hasTile(c) ? i : -1)).filter((i) => i >= 0);
            check(at.map((p) => p.cell).sort((x, y) => x - y).join() === standing.join(), `${seg.kind} leaves other cells filled`);
            check(at.every((p) => near(p.x, (p.cell % 7) + 0.5) && near(p.y, Math.floor(p.cell / 7) + 0.5)), `${seg.kind} leaves a piece off its cell`);
            check(at.every((p) => p.bits === (seg.after[p.cell] & 0x3f)), `${seg.kind} leaves the wrong piece`);
          }
          check(t.total === clock, 'total differs');
        }
        state = r.state;
      }
    }
    expect(wrong).toEqual([]);
  });
  it('two moves joined into one list play from the first board to the last, each from where the other ended', () => {
    for (let seed = 0; seed < 20; seed++) {
      const start = createState(generateLevel(21, 4), seed);
      const one = applyMove(start, botMove(start, sgRng(seed), 1));
      const two = applyMove(one.state, botMove(one.state, sgRng(seed + 1), 1));
      const t = buildTimeline(bytesOf(start), [...one.steps, ...two.steps]);
      expect(t.final).toEqual(bytesOf(two.state));
      const second = t.segments.filter((seg) => seg.kind === 'swap')[1];
      expect(second.before).toEqual(bytesOf(one.state));
    }
  });
  it('keeps the order of the steps: swap, clear, drop', () => {
    const s = board(LINE);
    const t = buildTimeline(bytesOf(s), applyMove(s, mv(3, 0, 2, 0)).steps);
    expect(t.segments.slice(0, 3).map((x) => x.kind)).toEqual(['swap', 'clear', 'drop']);
    expect(t.segments[0].end).toBe(120);
    expect(t.segments[1].end - t.segments[1].start).toBe(160);
    // The d of the match go, three new pieces enter from one row above: 15 ms apart per column, then a squash.
    const drop = t.segments[2];
    expect(drop.motions.map((m) => [m.kind, m.row0, m.row1])).toEqual([['enter', -1, 0], ['enter', -1, 0], ['enter', -1, 0]]);
    expect(drop.end - drop.start).toBeGreaterThanOrEqual(30 + fallTime(1) + 60);
  });
  it('pauses between chain passes and raises the chain cue', () => {
    for (let rng = 0; rng < 200; rng++) {
      const s = board(LINE, { rng });
      const { steps, tally } = applyMove(s, mv(3, 0, 2, 0));
      if (tally.chains < 2) continue;
      const t = buildTimeline(bytesOf(s), steps);
      expect(t.cues.filter((c) => c.k === 'pop').map((c) => (c.k === 'pop' ? c.chain : 0)).slice(0, 2)).toEqual([1, 2]);
      const drop = t.segments[2];
      expect(drop.end - drop.start).toBe(Math.max(...drop.motions.map((m) => m.end)) + 60 + PASS_PAUSE);
      return;
    }
    throw new Error('no chain in 200 tries');
  });
  it('merges a group into the special it makes', () => {
    const four = board({ '0,0': 'd.', '1,0': 'd.', '2,0': 'f.', '3,0': 'd.', '4,0': 'b.', '2,1': 'd.' });
    const { steps } = applyMove(four, mv(2, 1, 2, 0));
    expect(steps.some((x) => x.t === 'special')).toBe(true);
    const clear = buildTimeline(bytesOf(four), steps).segments[1];
    expect(clear.motions.every((m) => m.kind === 'merge' && m.col1 === 2 && m.row1 === 0)).toBe(true);
    expect(clear.turns).toMatchObject([{ cell: cell(2, 0) }]);
    expect(clear.end - clear.start).toBe(220);
  });
  it('an invalid move goes out and comes back within 240 ms', () => {
    const s = board({});
    const t = buildTimeline(bytesOf(s), applyMove(s, mv(0, 0, 1, 0)).steps);
    expect(t.total).toBe(240);
    const mid = posesAt(t.segments[0], 84);
    expect(mid.find((p) => p.cell === 0)?.x).toBeGreaterThan(0.7);
    expect(t.final).toEqual(bytesOf(s));
  });
  it('glass beneath a barnacle bubbles up instead of falling in', () => {
    const s = board({ '2,4': '3.', '2,5': 'd.', '1,5': 'd.', '3,5': 'f.', '4,5': 'd.', '5,5': 'a.' });
    const { steps, tally } = applyMove(s, mv(4, 5, 3, 5));
    expect(tally.valid).toBe(true);
    const drop = buildTimeline(bytesOf(s), steps).segments.find((x) => x.kind === 'drop');
    expect(drop?.motions.filter((m) => m.kind === 'rise').map((m) => m.col1)).toEqual([2]);
  });
  it('fast-forward never takes longer than 150 ms, and is at least six times as fast', () => {
    for (const left of [10, 400, 900, 2500, 9000]) {
      expect(left / catchUpRate(left)).toBeLessThanOrEqual(FAST_FORWARD_MS + 1e-9);
      expect(catchUpRate(left)).toBeGreaterThanOrEqual(6);
    }
  });
});

describe('gestures', () => {
  it('commits past max(14 px, 0.3 cells) along a clear axis', () => {
    expect(swipeTarget(cell(3, 3), 14, 0, 50)).toBeNull();
    expect(swipeTarget(cell(3, 3), 15, 4, 50)).toBe(cell(4, 3));
    expect(swipeTarget(cell(3, 3), 0, -16, 50)).toBe(cell(3, 2));
    expect(swipeTarget(cell(3, 3), 16, 12, 50)).toBeNull();
    expect(swipeTarget(cell(3, 3), 13, 0, 30)).toBeNull();
    expect(swipeTarget(cell(0, 3), -30, 0, 50)).toBe('edge');
    expect(swipeTarget(cell(6, 7), 0, 30, 50)).toBe('edge');
  });
  it('the piece follows one axis for at most half a cell', () => {
    expect(followOffset(40, 10, 50)).toEqual({ dx: 25, dy: 0 });
    expect(followOffset(3, -9, 50)).toEqual({ dx: 0, dy: -9 });
  });
  it('tap, tap', () => {
    expect(tapChoice(null, 5, true)).toEqual({ selected: 5 });
    expect(tapChoice(null, 5, false)).toEqual({ selected: null });
    expect(tapChoice(5, 6, true)).toEqual({ selected: null, move: { a: 5, b: 6 } });
    expect(tapChoice(5, 5, true)).toEqual({ selected: null });
    expect(tapChoice(5, 20, true)).toEqual({ selected: 20 });
    expect(tapChoice(6, 7, true)).toEqual({ selected: 7 }); // the end of one row is not beside the next
  });
  it('keys', () => {
    const yes = (): boolean => true;
    expect(keyChoice({ cursor: 8, selected: null }, 'ArrowRight', yes)).toEqual({ cursor: 9, selected: null });
    expect(keyChoice({ cursor: 6, selected: null }, 'ArrowRight', yes)).toEqual({ cursor: 6, selected: null });
    expect(keyChoice({ cursor: 8, selected: null }, 'Enter', yes)).toEqual({ cursor: 8, selected: 8 });
    expect(keyChoice({ cursor: 8, selected: 8 }, 'ArrowDown', yes)).toEqual({ cursor: 15, selected: null, move: { a: 8, b: 15 } });
    expect(keyChoice({ cursor: 8, selected: 8 }, 'Escape', yes)).toEqual({ cursor: 8, selected: null });
    expect(keyChoice({ cursor: 8, selected: null }, 'Escape', yes)).toBeNull();
    expect(keyChoice({ cursor: 8, selected: null }, 'Tab', yes)).toBeNull();
  });
});
