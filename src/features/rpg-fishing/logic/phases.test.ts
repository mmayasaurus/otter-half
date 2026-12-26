import { describe, expect, it } from 'vitest';
import type { CastPlan } from '../model';
import { cancel, createGame, press, release, resume, stepGame, type Game, type GameOptions } from './phases';

const PLAN: CastPlan = {
  castId: 'c', spot: 'bollard-end', zone: 'near', bucket: 'day', species: 'clerkfish', oddity: false, shy: false, tell: 'tap', tells: 2, waitMs: 3000, window: 1.5,
  pattern: 'drifter', fight: 1, mm: 100, first: false,
};
interface Rig { g: Game; landed: string[]; thrown: number[]; run(seconds: number, each?: (g: Game) => void): string[] }
function rig(o: Partial<GameOptions> = {}, plan: Partial<CastPlan> = {}): Rig {
  const landed: string[] = [];
  const thrown: number[] = [];
  const g = createGame({
    seed: 's', plan: (d) => { thrown.push(d); return { ...PLAN, ...plan }; }, relaxed: () => false, taps: () => false, teach: () => false, onLand: (p) => landed.push(p.castId), ...o,
  });
  const run: Rig['run'] = (seconds, each) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) { stepGame(g); each?.(g); }
    return g.events.splice(0);
  };
  return { g, landed, thrown, run };
}
const thumb = (g: Game): void => { if (g.reel) { if (g.reel.T < g.reel.B) press(g); else release(g); } };
/** Casts to `d` = 50 and stops when the bobber goes under. */
function toTake(r: Rig): void {
  press(r.g); release(r.g);
  for (let i = 0; i < 3000 && r.g.phase !== 'take'; i++) stepGame(r.g);
  expect(r.g.phase).toBe('take');
}

describe('a cast', () => {
  it('goes ready, aiming, flying, waiting, nibble, take, reeling, landed', () => {
    const r = rig();
    press(r.g);
    r.run(0.55);
    expect(r.g.phase).toBe('aiming');
    release(r.g);
    expect(r.g.phase).toBe('flying');
    expect(r.run(0.65)).toEqual(['release', 'splash']);
    expect(r.thrown[0]).toBeCloseTo(50, 0);
    expect(r.run(2.9)).toEqual([]);
    expect(r.run(0.1)).toEqual(['tell']);
    expect(r.run(1.3)).toEqual(['tell']);
    expect(r.run(1.35)).toEqual(['take']);
    press(r.g);
    expect(r.g.phase).toBe('reeling');
    r.run(15, thumb);
    expect(r.g.phase).toBe('landed');
    expect(r.landed).toEqual(['c']);
  });
  it('a tap throws to the middle, a canceled finger throws nothing', () => {
    const r = rig();
    press(r.g); r.run(0.1); release(r.g); r.run(0.7);
    expect(r.thrown).toEqual([50]);
    const c = rig();
    press(c.g); c.run(0.5); cancel(c.g);
    expect(c.g.phase).toBe('ready');
    c.run(2);
    expect(c.thrown).toEqual([]);
  });
  it('an early press costs a moment and nothing else, however often', () => {
    const r = rig();
    press(r.g); release(r.g); r.run(3.65);
    expect(r.g.phase).toBe('nibble');
    r.g.events.length = 0;
    for (let i = 0; i < 5; i++) { press(r.g); release(r.g); r.run(0.3); }
    expect(r.g.phase).toBe('nibble');
    expect(r.g.tell).toBe(0);
    expect(r.g.early).toBeGreaterThan(0);
    expect(r.run(1)).toEqual(['tell']);
    // while nothing has come yet, the same press only asks for patience
    const w = rig();
    press(w.g); release(w.g); w.run(0.7);
    press(w.g); release(w.g);
    expect(w.g.phase).toBe('waiting');
    expect(w.g.events).toContain('hop');
  });
  it('one passed window brings one more tell, a second one ends it', () => {
    const r = rig();
    toTake(r);
    r.g.events.length = 0;
    r.run(1.55);
    expect(r.g.phase).toBe('nibble');
    expect(r.run(1.5)).toEqual(['tell']);
    expect(r.run(1.35)).toEqual(['take']);
    expect(r.run(1.55)).toEqual(['drifted']);
    expect([r.g.phase, r.g.gone, r.g.slips]).toEqual(['gone', 'drifted', 0]);
  });
  it('a second finger is not heard', () => {
    const r = rig();
    toTake(r);
    press(r.g);
    press(r.g);
    release(r.g);
    expect(r.g.winding).toBe(false);
    release(r.g);
    expect(r.g.phase).toBe('reeling');
  });
});

describe('the end of it', () => {
  it('a thumb held into the landing has to come up first, and a quick one waits its moment', () => {
    const r = rig({ landingTime: () => 0.5 });
    toTake(r);
    press(r.g);
    r.g.reel!.P = 99.9; r.g.reel!.T = r.g.reel!.B;
    r.run(0.1);
    expect(r.g.phase).toBe('landed');
    r.run(3);
    press(r.g); // still down: nothing new
    expect(r.g.phase).toBe('landed');
    release(r.g);
    expect(r.g.phase).toBe('landed');
    press(r.g);
    expect(r.g.phase).toBe('aiming');

    const q = rig({ landingTime: () => 0.5 });
    toTake(q); press(q.g); release(q.g);
    q.g.reel!.P = 99.9;
    q.run(0.1);
    q.run(0.6);
    press(q.g); release(q.g);
    expect(q.g.phase).toBe('landed');
    q.run(0.3);
    press(q.g);
    expect(q.g.phase).toBe('aiming');
    expect(q.landed).toHaveLength(1);
  });
  it('counts slips in a row, and a landing starts over', () => {
    const r = rig();
    for (let n = 1; n <= 2; n++) {
      toTake(r); press(r.g); release(r.g);
      r.run(6);
      expect([r.g.phase, r.g.gone, r.g.slips]).toEqual(['gone', 'slipped', n]);
    }
    toTake(r); press(r.g); r.run(15, thumb);
    expect(r.g.slips).toBe(0);
  });
});

describe('other thumbs', () => {
  it('tap mode: one press casts, and each press switches', () => {
    const r = rig({ taps: () => true });
    press(r.g);
    expect(r.g.phase).toBe('flying');
    release(r.g); r.run(10, (g) => { if (g.phase === 'take') { press(g); release(g); } });
    expect(r.thrown).toEqual([50]);
    expect(r.g.phase).toBe('reeling');
    const was = r.g.winding;
    press(r.g); release(r.g);
    expect(r.g.winding).toBe(!was);
  });
  it('relaxed and tapping: one press, and the rest happens by itself', () => {
    const r = rig({ taps: () => true, relaxed: () => true }, { pattern: 'sulker', fight: 4 });
    press(r.g); release(r.g);
    r.run(0.6 + 6 + 4 + 1.5 + 32.5);
    expect(r.g.phase).toBe('landed');
    expect(r.landed).toEqual(['c']);
  });
  it('a changed switch counts from the next cast', () => {
    let on = false;
    const r = rig({ relaxed: () => on });
    toTake(r); press(r.g);
    on = true;
    r.run(1);
    expect(r.g.reel!.relaxed).toBe(false);
  });
});

describe('a pause', () => {
  it('gives a second before the reel moves again, and takes up a thumb that is already there', () => {
    const r = rig();
    toTake(r); press(r.g); r.run(1);
    cancel(r.g);
    expect(r.g.winding).toBe(false);
    const { T, P } = r.g.reel!;
    resume(r.g);
    r.run(0.9);
    expect([r.g.reel!.T, r.g.reel!.P]).toEqual([T, P]);
    press(r.g);
    r.run(0.2);
    expect(r.g.winding).toBe(true);
    expect(r.g.reel!.T).not.toBe(T);
  });
  it('is not needed before the bite', () => {
    const r = rig();
    press(r.g); release(r.g); r.run(1);
    resume(r.g);
    expect(r.g.leadIn).toBe(0);
  });
});
