// "What will this do?" in at most two short sentences, from the engine's own rehearsal.
import type { ActionPreview, BattleState, ContentIndex, MarkId } from '@/kits/rpg-engine';
import { say, T, WARNINGS } from '../strings';
import type { Seat } from './types';
import { foesOf, unit, upright } from './units';

export interface PreviewText { main: string; warnings: string[] }

export function previewLine(
  p: ActionPreview, state: BattleState, me: Seat, names: Record<string, string>, c: ContentIndex, o: { about?: boolean; use?: string } = {},
): PreviewText {
  const mark = (id: MarkId): string => c.get<{ name: string }>('mark', id)?.name ?? id;
  const name = (uid: string): string => names[uid] ?? 'it';
  const out: string[] = [];
  const [first] = p.hits;
  if (first) {
    const wide = p.hits.length > 1;
    const min = Math.min(...p.hits.map((h) => h.min));
    const max = Math.max(...p.hits.map((h) => h.max));
    out.push(wide ? say(T.loosensAll, { n: min, m: max }) : min === max ? say(T.loosensOne, { foe: name(first.uid), n: min }) : say(T.loosens, { foe: name(first.uid), n: min, m: max }));
    if (!wide && first.settles !== 'no') out.push(say(first.settles === 'yes' ? T.settlesIt : T.mightSettle));
  }
  const cashed = p.hits.find((h) => h.cashes);
  if (cashed?.cashes) {
    const by = unit(state, cashed.uid)?.marks.find((m) => m.id === cashed.cashes)?.by;
    const pays = by !== undefined && by !== me && (by === 'a' || by === 'b');
    out.push(say(pays ? T.cashesPip : T.cashes, { mark: mark(cashed.cashes) }));
    if (pays && unit(state, 'a')?.calling === unit(state, 'b')?.calling) out.push(say(T.halfBonus));
  }
  if (p.unties > 0) out.push(say(T.unties, { n: p.unties }));
  const left = p.marks.filter((m) => unit(state, m.uid)?.side === 'foe');
  if (left[0]) {
    const everywhere = left.length > 1 && new Set(left.map((m) => m.uid)).size === foesOf(state).filter(upright).length;
    out.push(say(everywhere ? T.leavesAll : T.leaves, { mark: mark(left[0].id) }));
  }
  const helped = [...p.steadies].sort((x, y) => y.amount - x.amount)[0];
  if (helped && helped.amount > 0) out.push(say(T.steadies, { hero: name(helped.uid), n: helped.amount }));
  const [cover] = p.covers;
  if (cover && cover.amount > 0) out.push(say(T.covers, { hero: name(cover.uid), n: cover.amount }));
  if (o.use === 'guard') out.unshift(say(T.guards));
  if (o.use === 'rally') out.unshift(say(T.rallies, { hero: name(me === 'a' ? 'b' : 'a') }));
  if (!out.length) out.push(say(T.helps));
  const text = out.slice(0, 2).join(' ');
  return { main: o.about ? say(T.perhaps, { line: text.charAt(0).toLowerCase() + text.slice(1) }) : text, warnings: p.warnings.map((w) => say(WARNINGS[w])) };
}
