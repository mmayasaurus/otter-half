import { describe, expect, it } from 'vitest';
import { LocalGame, SLOW_MS, pilotInput } from './game';
import { createPebble, predict } from './pebble';
import { COURT, HZ, PADDLE_WIDTH, PEBBLE, SERVE, steps } from './tuning';
import { other, type ComfortLevel, type Seat, type SeatInput, type VolleyEvent } from './types';
import { newVolley, stepVolley, type VolleyState } from './volley';

const STILL: [SeatInput, SeatInput] = [{}, {}];
const follow = (s: VolleyState, seat: Seat, off = 0): SeatInput =>
  (s.toward === seat && s.phase === 'flight' ? { to: predict(s.pearl, s.bands, seat) + off } : { to: s.paddles[seat].x });

/** Put a pearl right in front of a face line, on its way to it. */
function atFace(s: VolleyState, seat: Seat, x: number, v = 820): void {
  s.phase = 'flight';
  s.phaseSteps = 0;
  s.toward = seat;
  s.pearl = { x, y: COURT.face[seat] + (seat === 0 ? -1 : 1), vx: 0, vy: seat === 0 ? v : -v, v, spin: 0 };
}

describe('serving and scoring', () => {
  it('waits 1.4 s, then sends the pearl off; the scorer receives next', () => {
    const s = newVolley({ mode: 'sofa', seed: 7, widths: [76, 76] });
    const first = s.toward;
    let waited = 0;
    while (s.phase === 'serve') {
      stepVolley(s, STILL);
      waited += 1;
    }
    expect(waited).toBe(steps(SERVE.waitMs));
    const seen: VolleyEvent[] = [];
    s.paddles[first].x = s.paddles[first].targetX = first === 0 ? 40 : 320;
    s.pearl.x = 360 - s.paddles[first].x;
    let after = -1;
    for (let i = 0; i < 400 && s.rally === 1; i++) {
      const got = stepVolley(s, STILL);
      seen.push(...got);
      if (after >= 0) after += 1;
      if (got.some((e) => e.t === 'score')) after = 0;
    }
    expect(seen.filter((e) => e.t === 'score')).toEqual([{ t: 'score', seat: other(first) }]);
    expect(s.toward).toBe(other(first));
    expect(s.rally).toBe(2);
    expect(after + s.wait).toBe(steps(SERVE.waitMs));
  });

  it('first to seven: 6–6 is one point, and never more than 13 rallies', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const s = newVolley({ mode: 'sofa', seed, widths: [76, 60] });
      let shown = 0;
      for (let i = 0; i < 200_000 && s.phase !== 'over'; i++) {
        const lose = (s.rally + seed) % 2;
        stepVolley(s, [follow(s, 0, lose === 0 ? 150 : 0), follow(s, 1, lose === 1 ? 150 : 0)]);
        shown = Math.max(shown, s.rally);
      }
      expect(s.phase).toBe('over');
      expect(Math.max(...s.score)).toBe(7);
      expect(s.score[s.winner!]).toBe(7);
      expect(shown).toBeLessThanOrEqual(13);
      expect(s.score[0] + s.score[1]).toBe(shown);
    }
  }, 60_000);

  it('a pearl at top speed never passes a paddle in the middle of its way', () => {
    for (let back = 0; back < 14; back++) {
      const s = newVolley({ mode: 'sofa', seed: 3, widths: [60, 60] });
      atFace(s, 0, 180);
      s.pearl.y -= back;
      const got = [...stepVolley(s, STILL), ...stepVolley(s, STILL)];
      expect(got.some((e) => e.t === 'return')).toBe(true);
    }
  });
});

describe('fingertip save', () => {
  const lateCatch = (step: number): { saved: boolean; s: VolleyState } => {
    const s = newVolley({ mode: 'sofa', seed: 3, widths: [76, 76] });
    s.paddles[0].x = s.paddles[0].targetX = 60;
    atFace(s, 0, 200, 320);
    const got: VolleyEvent[] = [];
    while (s.phase === 'flight') got.push(...stepVolley(s, STILL));
    expect(s.phase).toBe('late');
    for (let i = 1; i <= 5; i++) {
      if (i === step) s.paddles[0].x = s.paddles[0].targetX = 170;
      got.push(...stepVolley(s, STILL));
    }
    return { saved: got.some((e) => e.t === 'save'), s };
  };
  it('works on the first three steps after the crossing and not on the fourth', () => {
    expect([1, 2, 3, 4].map((step) => lateCatch(step).saved)).toEqual([true, true, true, false]);
  });
  it('sends the pearl out along the edge it was caught on', () => {
    const { s } = lateCatch(2);
    expect(s.pearl.vx / Math.abs(s.pearl.vy)).toBeGreaterThan(0.9);
    expect(lateCatch(4).s.score).toEqual([0, 1]);
  });
});

describe('keep it up', () => {
  it('counts returns and ends on the first slip, without a winner', () => {
    const s = newVolley({ mode: 'rally', seed: 11, widths: [76, 76] });
    const events: VolleyEvent[] = [];
    for (let i = 0; i < 100_000 && s.phase !== 'over'; i++) {
      const off = s.n >= 23 ? 150 : 0;
      events.push(...stepVolley(s, [follow(s, 0, off), follow(s, 1, off)]));
    }
    expect(s.n).toBe(23);
    expect(events.filter((e) => e.t === 'return')).toHaveLength(23);
    expect(s.longest).toBe(23);
    expect(events.at(-1)).toEqual({ t: 'over', winner: null });
    expect(events.some((e) => e.t === 'score')).toBe(false);
  });
});

describe('Pebble', () => {
  /** A steady stand-in for a person: late, a little off, and only half aware of the currents. */
  const match = (level: ComfortLevel, seed: number): Seat => {
    const s = newVolley({ mode: 'pebble', seed, widths: [PADDLE_WIDTH.rolling, 76] });
    const pebble = createPebble(level, seed);
    const person = createPebble('rolling', seed + 5000, 0);
    for (let i = 0; i < 300_000 && s.phase !== 'over'; i++) stepVolley(s, [person.think(s), pebble.think(s)]);
    return s.winner!;
  };
  it('wins more often the higher the level', () => {
    const wins = (['calm', 'rolling', 'choppy'] as const).map((level) => {
      let n = 0;
      for (let seed = 1; seed <= 300; seed++) n += match(level, seed);
      return n;
    });
    expect(wins[0]).toBeLessThan(wins[1]);
    expect(wins[1]).toBeLessThan(wins[2]);
    expect(wins[0]).toBeLessThan(60);
    expect(wins[2]).toBeGreaterThan(200);
  }, 300_000);

  it('never outswims its limit and never moves before it has noticed', () => {
    for (const level of ['calm', 'rolling', 'choppy'] as const) {
      const s = newVolley({ mode: 'pebble', seed: 21, widths: [76, 76] });
      const pebble = createPebble(level, 21);
      let coming = 0;
      for (let i = 0; i < 20_000 && s.phase !== 'over'; i++) {
        coming = s.toward === 1 && s.phase === 'flight' ? coming + 1 : 0;
        const before = s.paddles[1].x;
        const move = pebble.think(s);
        stepVolley(s, [follow(s, 0, 20), move]);
        const moved = Math.abs(s.paddles[1].x - before);
        expect(moved).toBeLessThanOrEqual(PEBBLE[level].top / HZ + 1e-9);
        if (coming > 0 && coming <= PEBBLE[level].react) expect(moved).toBe(0);
      }
    }
  });
});

describe('the game the canvas plays', () => {
  it('counts three before the serve, and two perfect pilots keep the pearl up', () => {
    const g = new LocalGame({ mode: 'sofa', seed: 5, widths: [76, 60], lead: true });
    expect(g.view().count).toBe(3);
    const counts = new Set<number | null>();
    for (let i = 0; i < 89; i++) {
      g.step(STILL);
      counts.add(g.view().count);
    }
    expect([...counts]).toEqual([3, 2, 1]);
    for (let i = 0; i < 6000; i++) g.step([pilotInput('perfect', g, 0), pilotInput('perfect', g, 1)]);
    expect(g.state.score).toEqual([0, 0]);
    expect(g.state.n).toBeGreaterThan(40);
  });

  it('lets the last pearl drift out slowly, and not under calm effects', () => {
    const run = (calm: boolean): { travelled: number; shown: number } => {
      const g = new LocalGame({ mode: 'rally', seed: 5, widths: [76, 60], calm });
      while (g.state.phase !== 'over') g.step([pilotInput('miss', g, 0), pilotInput('miss', g, 1)]);
      const from = g.view().pearl!.y;
      let last = from;
      let shown = 0;
      while (g.view().pearl) {
        last = g.view().pearl!.y;
        g.step(STILL);
        shown += 1;
      }
      return { travelled: Math.abs(last - from), shown };
    };
    const slow = run(false);
    expect(slow.shown).toBe(steps(SLOW_MS));
    expect(slow.travelled).toBeLessThan(run(true).travelled / 2);
  });
});
