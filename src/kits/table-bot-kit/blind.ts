// Fair play, rules 1 and 2: the Tide sees only its seat's view, and never the match's real dice.
import type { BotSpec, Seat, SeedCursor } from './types';
import { sameJson } from './util';

/** The seat's own view, and whether the caller had passed more than that. */
export function mask<S>(spec: BotSpec<S, any>, view: S, seat: Seat): { view: S; leaked: boolean } {
  if (!spec.game.viewFor) return { view, leaked: false };
  const masked = spec.game.viewFor(view, seat) as S;
  return { view: masked, leaked: !sameJson(masked, view) };
}

function isCursor(x: object): x is SeedCursor {
  const c = x as { seed?: unknown; n?: unknown };
  return (
    typeof c.seed === 'string' && Number.isInteger(c.n) && (c.n as number) >= 0 && Object.keys(x).length === 2
  );
}

function freshCursor(blind: () => number): SeedCursor {
  const word = Math.floor(blind() * 0x1_0000_0000);
  return { seed: `tide:${word.toString(16).padStart(8, '0')}`, n: 0 };
}

function walk(x: unknown, blind: () => number): unknown {
  if (typeof x !== 'object' || x === null) return x;
  if (Array.isArray(x)) {
    let copy: unknown[] | null = null;
    for (let i = 0; i < x.length; i++) {
      const next = walk(x[i], blind);
      if (next !== x[i]) (copy ??= x.slice())[i] = next;
    }
    return copy ?? x;
  }
  if (isCursor(x)) return freshCursor(blind);
  const from = x as Record<string, unknown>;
  let copy: Record<string, unknown> | null = null;
  for (const k of Object.keys(from)) {
    const next = walk(from[k], blind);
    if (next !== from[k]) (copy ??= { ...from })[k] = next;
  }
  return copy ?? x;
}

/** Replace every seed cursor in the view, so a roll simulated by a search is a guess, never the real next roll. */
export function scrub<S>(spec: BotSpec<S, any>, view: S, blind: () => number): S {
  if (spec.reseed) return spec.reseed(view, freshCursor(blind));
  return walk(view, blind) as S;
}
