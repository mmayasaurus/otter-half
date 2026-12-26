// The turn I am lining up (spec 3.3): what a tap does, which die goes first, stepping back, and when it is complete.
// Pure. The View keeps one `Local` and asks this file about everything.
import type { Seat } from '@/kits/table-core-kit';
import { TEXT } from './content';
import { legalSteps, playSteps, positionKey, type Both, type Landed, type Step } from './moves';
import { restAfter, whyNot, type BgMove, type BgState } from './rules';

export interface Local {
  steps: Landed[];
  /** The die I asked to go first; null while the higher one leads by itself. */
  chosen: number | null;
}
export const FRESH: Local = { steps: [], chosen: null };

export interface Look {
  pts: Both;
  /** Dice not used yet, higher first. */
  rest: number[];
  /** Every step that may come next. */
  playable: Landed[];
  /** The die a tap uses first. */
  lead: number | null;
  /** Nothing more can be played: time to end the turn. */
  complete: boolean;
}

/** Where things stand after my local steps. Only for a state in phase 'move'. */
export function look(s: BgState, seat: Seat, local: Local): Look {
  const pts = playSteps(s.pts, seat, local.steps).pts;
  const rest = s.dice ? restAfter(s.dice, local.steps) : [];
  const playable = legalSteps(pts, seat, rest);
  const lead = local.chosen !== null && rest.includes(local.chosen) ? local.chosen : (rest[0] ?? null);
  return { pts, rest, playable, lead, complete: s.dice !== null && playable.length === 0 };
}

export type Tap =
  | { t: 'step'; local: Local; step: Landed }
  /** Nothing moves; `pulse` are the points that explain why, in my numbering. */
  | { t: 'why'; line: string; pulse: number[] }
  | { t: 'ask'; line: string; pulse: number[] };

const play = (local: Local, step: Landed): Tap => ({ t: 'step', step, local: { steps: [...local.steps, step], chosen: null } });

/** A tap on one of my points 1..24, the bar (25) or my shelf (0). `other` is the name of the other side. */
export function tap(s: BgState, seat: Seat, local: Local, at: number, other: string): Tap {
  const { playable, lead } = look(s, seat, local);
  const chosen = local.chosen !== null && local.chosen === lead ? local.chosen : undefined;
  const refuse = (): Tap => ({ t: 'why', ...whyNot(s, seat, local.steps, at, chosen, other) });
  const best = (steps: readonly Landed[]): Landed | undefined => steps.find((l) => l.die === lead) ?? (chosen === undefined ? steps[0] : undefined);

  const own = playable.filter((l) => l.from === at);
  if (own.length) {
    const step = best(own);
    return step ? play(local, step) : refuse(); // I asked for one die: never play the other instead
  }
  const reach = playable.filter((l) => l.to === at && (chosen === undefined || l.die === chosen));
  const movers = [...new Set(reach.map((l) => l.from))];
  if (movers.length > 1) return { t: 'ask', line: TEXT.ask, pulse: movers };
  const step = best(reach);
  return step ? play(local, step) : refuse();
}

export const stepBack = (local: Local): Local => (local.steps.length ? { steps: local.steps.slice(0, -1), chosen: null } : local);

/** An unused die becomes the one to go first. Means nothing with four equal dice. */
export const chooseDie = (local: Local, die: number): Local => ({ ...local, chosen: die });

/** The listed play that ends where I ended, whatever order I tapped it in. */
export function canonicalFor(s: BgState, seat: Seat, steps: readonly Step[], legal: readonly BgMove[]): BgMove | null {
  const end = positionKey(playSteps(s.pts, seat, steps).pts);
  return legal.find((m) => m.t === 'play' && positionKey(playSteps(s.pts, seat, m.steps).pts) === end) ?? null;
}

export interface DieView {
  value: number;
  used: boolean;
  lead: boolean;
}

/** The dice as they lie in the row: in rolled order, a double as four. */
export function diceView(dice: readonly [number, number], steps: readonly Step[], lead: number | null): DieView[] {
  const double = dice[0] === dice[1];
  const faces = double ? [dice[0], dice[0], dice[0], dice[0]] : [...dice];
  const used = steps.map((s) => s.die);
  const row = faces.map((value): DieView => {
    const i = used.indexOf(value);
    if (i >= 0) used.splice(i, 1);
    return { value, used: i >= 0, lead: false };
  });
  const first = row.find((d) => !d.used && d.value === lead);
  if (first) first.lead = true;
  return row;
}
