// One cast from the first press to the last ripple. Plain state, a fixed step, and a list of what just happened for whoever draws it.
import type { CastPlan } from '../model';
import { meterAt } from './cast';
import { createReel, needle, stepReel, type Reel } from './reel';
import { CAST, LANDED, LEAD_IN, REEL, STEP, WAIT } from './tuning';

export type Phase = 'ready' | 'aiming' | 'flying' | 'waiting' | 'nibble' | 'take' | 'reeling' | 'landed' | 'gone';
export type GoneReason = 'slipped' | 'drifted';
export type GameEvent =
  | 'aim' | 'release' | 'splash' | 'hop' | 'tell' | 'take' | 'hook' | 'tight' | 'slack' | 'ease' | 'landed' | 'slipped' | 'drifted' | 'cancel';

export interface GameOptions {
  seed: string;
  /** The line has just met the water: who is there? */
  plan(d: number): CastPlan;
  /** Read at each cast, so a changed switch counts from the next one. */
  relaxed(): boolean;
  /** One press casts and a press switches between winding and easing. */
  taps(): boolean;
  /** This member has never reeled: the band waits a moment. */
  teach(): boolean;
  /** Called once per landing, in the very step it happens. */
  onLand(plan: CastPlan): void;
  /** How long the landing plays before the card may be put away. */
  landingTime?(plan: CastPlan): number;
}
export interface Game {
  readonly o: GameOptions;
  phase: Phase;
  /** Seconds in this phase, and seconds since the last press while nothing is in the water. */
  t: number; idle: number;
  /** The finger is down. In tap mode `winding` is what counts. */
  down: boolean; winding: boolean;
  /** Distance of the throw, 0 to 100. */
  d: number;
  plan: CastPlan | null; relaxed: boolean;
  /** Seconds until the first tell, or until the next one. */
  wait: number;
  /** Which tell is playing and for how long, or -1 between two of them. */
  tell: number; tellT: number; passes: number;
  /** An early press is still being answered. */
  early: number;
  reel: Reel | null; side: -1 | 0 | 1; teaching: boolean;
  gone: GoneReason | null;
  /** Presses are not heard until then, and never while a held thumb has not been lifted. */
  deaf: number; mustLift: boolean;
  /** After a pause: seconds until the reel moves again. */
  leadIn: number;
  casts: number; slips: number;
  readonly events: GameEvent[];
}

export function createGame(o: GameOptions): Game {
  return {
    o, phase: 'ready', t: 0, idle: 0, down: false, winding: false, d: 0, plan: null, relaxed: false, wait: 0, tell: 0, tellT: -1, passes: 0, early: 0,
    reel: null, side: 0, teaching: false, gone: null, deaf: 0, mustLift: false, leadIn: 0, casts: 0, slips: 0, events: [],
  };
}

function enter(g: Game, phase: Phase): void { g.phase = phase; g.t = 0; }

function throwAt(g: Game, d: number): void {
  g.d = d;
  g.casts++;
  g.events.push('release');
  enter(g, 'flying');
}
function hook(g: Game, held: boolean): void {
  const p = g.plan!;
  g.teaching = g.o.teach();
  g.reel = createReel({ seed: g.o.seed, castId: p.castId, pattern: p.pattern, fight: p.fight, relaxed: g.relaxed, safe: p.first, frozen: g.teaching ? REEL.frozen : 0 });
  g.winding = held;
  g.side = 0;
  g.events.push('hook');
  enter(g, 'reeling');
}
function leave(g: Game, reason: GoneReason): void {
  g.gone = reason;
  g.slips = reason === 'slipped' ? g.slips + 1 : 0;
  g.deaf = LANDED.deaf;
  g.mustLift = g.down;
  g.events.push(reason);
  enter(g, 'gone');
}

/** The thumb goes down, anywhere. */
export function press(g: Game): void {
  if (g.down) return; // a second finger
  g.down = true;
  g.idle = 0;
  if (g.leadIn > 0) return;
  // right after a landing the thumb has to come up first; then the next cast is one press away
  if ((g.phase === 'landed' || g.phase === 'gone') && (g.deaf > 0 || g.mustLift)) { g.mustLift = true; return; }
  switch (g.phase) {
    case 'ready': case 'landed': case 'gone':
      g.plan = null; g.reel = null; g.gone = null;
      g.relaxed = g.o.relaxed();
      if (g.o.taps()) { throwAt(g, CAST.tapAt); return; }
      g.d = 0;
      g.events.push('aim');
      enter(g, 'aiming');
      return;
    case 'waiting': case 'nibble':
      // no penalty, only a moment: the same tell starts over
      g.early = WAIT.early;
      if (g.phase === 'waiting') g.wait = Math.max(g.wait, WAIT.early);
      else { g.tellT = -1; g.wait = WAIT.early; }
      g.events.push('hop');
      return;
    case 'take': hook(g, true); return;
    case 'reeling': g.winding = g.o.taps() ? !g.winding : true; return;
    default:
  }
}
/** The thumb comes up. */
export function release(g: Game): void {
  if (!g.down) return;
  g.down = false;
  if (g.mustLift) { g.mustLift = false; return; }
  if (g.phase === 'aiming') throwAt(g, g.t < CAST.tap ? CAST.tapAt : g.d);
  else if (g.phase === 'reeling' && !g.o.taps()) g.winding = false;
}
/** The system took the finger away, or the page went out of sight. */
export function cancel(g: Game): void {
  g.down = false;
  g.mustLift = false;
  if (g.phase === 'aiming') { g.events.push('cancel'); enter(g, 'ready'); }
  if (g.phase === 'reeling' && !g.o.taps()) g.winding = false;
}
/** True when coming back to this wants a moment to get the thumb in place. */
export const wantsLeadIn = (g: Game): boolean => g.phase === 'take' || g.phase === 'reeling';
export function resume(g: Game): void { if (wantsLeadIn(g)) g.leadIn = LEAD_IN; }

function nibble(g: Game, dt: number): void {
  const p = g.plan!;
  if (g.tellT >= 0) {
    g.tellT += dt;
    if (g.tellT < WAIT.tell) return;
    g.tellT = -1;
    g.tell++;
    g.wait = WAIT.gap;
    return;
  }
  g.wait -= dt;
  if (g.wait > 0) return;
  // after a passed window there is one tell more, whatever the plan said
  if (g.tell >= p.tells + g.passes) { g.events.push('take'); enter(g, 'take'); return; }
  g.tellT = 0;
  g.events.push('tell');
}

export function stepGame(g: Game, dt: number = STEP): void {
  if (g.leadIn > 0) {
    g.leadIn = Math.max(0, g.leadIn - dt);
    // a thumb that is back on the line already counts as holding it
    if (g.leadIn === 0 && g.phase === 'reeling' && g.down && !g.o.taps()) g.winding = true;
    if (g.leadIn === 0 && g.phase === 'take' && g.down) hook(g, true);
    return;
  }
  g.t += dt;
  g.early = Math.max(0, g.early - dt);
  switch (g.phase) {
    case 'ready': g.idle += dt; return;
    case 'aiming': g.d = meterAt(g.t); return;
    case 'flying':
      if (g.t < CAST.flight) return;
      g.plan = g.o.plan(g.d);
      g.wait = g.plan.waitMs / 1000;
      g.tell = 0; g.tellT = -1; g.passes = 0; g.early = 0;
      g.events.push('splash');
      enter(g, 'waiting');
      return;
    case 'waiting':
      g.wait -= dt;
      if (g.wait > 0) return;
      g.wait = 0;
      enter(g, 'nibble');
      nibble(g, 0);
      return;
    case 'nibble': nibble(g, dt); return;
    case 'take':
      if (g.relaxed) { if (g.t >= WAIT.window) hook(g, false); return; }
      if (g.t < g.plan!.window) return;
      g.passes++;
      if (g.passes >= WAIT.passes) { leave(g, 'drifted'); return; }
      g.tell = g.plan!.tells;
      g.tellT = -1;
      g.wait = WAIT.again;
      enter(g, 'nibble');
      return;
    case 'reeling': {
      const r = g.reel!;
      const was = g.side;
      const e = stepReel(r, g.winding, dt);
      g.side = needle(r);
      if (g.side !== was && g.side !== 0) g.events.push(g.side > 0 ? 'tight' : 'slack');
      if (e === 'ease') g.events.push('ease');
      else if (e === 'slipped') leave(g, 'slipped');
      else if (e === 'landed') {
        g.slips = 0;
        g.deaf = LANDED.deaf + (g.o.landingTime?.(g.plan!) ?? 0);
        g.mustLift = g.down;
        g.events.push('landed');
        enter(g, 'landed');
        g.o.onLand(g.plan!);
      }
      return;
    }
    default:
      g.deaf = Math.max(0, g.deaf - dt);
      g.idle += dt;
  }
}

/** What the thumb is asked to do while reeling: it only changes its mind well inside the band. */
export function advice(g: Game, was: 'hold' | 'let-go'): 'hold' | 'let-go' {
  const r = g.reel;
  if (!r) return 'hold';
  const off = (r.T - r.B) / r.W;
  return off > 0.45 ? 'let-go' : off < -0.45 ? 'hold' : was;
}
