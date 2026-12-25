// Which lines the Numbers page shows, and with which value (spec 4.14). Pure.
import { viewStat } from '../stats';
import type { World } from '../world';
import type { NumberDef } from '../types';

export interface NumberLine {
  def: NumberDef;
  value: number;
  /** Where the count-up starts. */
  from: number;
  /** The stored value fell below what was shown before (a retired counter); the larger one stays on the page. */
  behind: boolean;
}
/** Shown even at zero, so the page is never blank on the first day. */
const ALWAYS = new Set(['meta.together-days', 'meta.days-afloat']);

export function linesOf(
  world: World, defs: readonly NumberDef[], shown: { first: Readonly<Record<string, number>>; top: Readonly<Record<string, number>> },
): NumberLine[] {
  const out: NumberLine[] = [];
  for (const def of defs) {
    if ('h2h' in def.source) continue;
    const { stat, combine } = def.source;
    const read = viewStat(world.read(stat), combine ?? 'sum', world.who.members, world.who.me);
    const value = Math.max(read, shown.top[def.id] ?? 0, shown.first[def.id] ?? 0);
    if (value === 0 && !ALWAYS.has(stat)) continue;
    out.push({ def, value, from: Math.min(value, shown.first[def.id] ?? 0), behind: read < value });
  }
  return out;
}

export interface MatchLine {
  def: NumberDef;
  played: number;
  draws: number;
  /** In the order they came aboard: the same on both phones. */
  sides: { id: string; name: string; wins: number }[];
}

export function matchesOf(world: World, defs: readonly NumberDef[]): MatchLine[] {
  const out: MatchLine[] = [];
  for (const def of defs) {
    if (!('h2h' in def.source) || world.who.members.length < 2) continue;
    const rec = world.ambient.core[def.source.h2h];
    if (!rec) continue;
    const sides = world.who.members.map((id) => ({ id, name: world.who.names[id] ?? '', wins: rec.vsWins[id] ?? 0 }));
    const played = rec.draws + sides.reduce((n, side) => n + side.wins, 0);
    if (played > 0) out.push({ def, played, draws: rec.draws, sides });
  }
  return out;
}
