// Words that content keeps as lines: rule cards, looks and settle lines, by convention of rpg-content.
import { behaviorRules } from '@/kits/rpg-content';
import { hash32 } from '@/kits/rpg-engine';
import type { BattleState, ContentIndex, Id, KeepDef, LooseEndDef, SnarlDef } from '@/kits/rpg-engine';
import { OPENINGS, pickLine, say, T } from '../strings';
import { foesOf } from './units';

/** The rule-card sentences of a Loose End; without any, what its habit is and the answer to it. */
export function cardsOf(c: ContentIndex, defId: Id): string[] {
  const def = c.get<LooseEndDef>('looseEnd', defId);
  if (!def) return [];
  const own = def.ai.flatMap((_, i) => c.line(`card-${defId}-${i}`) ?? []);
  return own.length ? own : def.behaviors.map((b) => behaviorRules(b).rule);
}
export const answersOf = (c: ContentIndex, defId: Id): string[] =>
  (c.get<LooseEndDef>('looseEnd', defId)?.behaviors ?? []).map((b) => behaviorRules(b).answer);

export interface CastRow { defId: Id; kind: 'looseEnd' | 'snarl'; name: string; n: number; tier?: number; family?: Id; becomes?: string }
/** Everybody in the clearing, one row per sort. */
export function castOf(s: BattleState, c: ContentIndex): CastRow[] {
  const rows: CastRow[] = [];
  for (const u of foesOf(s)) {
    const had = rows.find((r) => r.defId === u.defId);
    if (had) {
      had.n += 1;
      continue;
    }
    if (u.kind === 'snarl') rows.push({ defId: u.defId, kind: 'snarl', name: c.get<SnarlDef>('snarl', u.defId)?.name ?? 'Snarl', n: 1 });
    else {
      const def = c.get<LooseEndDef>('looseEnd', u.defId);
      const keep = def && c.get<KeepDef>('keep', def.becomes)?.name;
      rows.push({ defId: u.defId, kind: 'looseEnd', name: def?.name ?? 'Loose End', n: 1, ...(def && { tier: def.tier, family: def.family }), ...(keep && { becomes: keep }) });
    }
  }
  return rows;
}
/** The chapter's own words for this place, or one of ours; the same on both phones. */
export const openingLine = (c: ContentIndex, encId: Id, seedKey: string): string =>
  c.line(`${encId}-intro`) ?? say(pickLine(OPENINGS, hash32(`${seedKey}|opening`)));
/** What is told about each kind that settled, once a kind. */
export const settleTales = (s: BattleState, c: ContentIndex): { id: Id; line: string }[] =>
  [...new Set(foesOf(s).filter((u) => u.settled).map((u) => u.defId))].map((id) => {
    const snarl = c.get<SnarlDef>('snarl', id);
    const line = (snarl?.settleLineId && c.line(snarl.settleLineId)) || c.line(`settle-${id}`);
    return { id, line: line || say(T.settledOne, { foe: snarl?.name ?? c.get<LooseEndDef>('looseEnd', id)?.name ?? '' }) };
  });
