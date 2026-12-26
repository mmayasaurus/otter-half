// The clearing in words, for ears.
import type { BattleState, ContentIndex, FoeIntent, MarkId } from '@/kits/rpg-engine';
import { say, T } from '../strings';
import { cardsOf } from './packExtras';

export function unitLabels(s: BattleState, c: ContentIndex, names: Record<string, string>, intents: readonly FoeIntent[], look?: { uid: string; name: string } | null): Record<string, string> {
  const markName = (id: MarkId): string => c.get<{ name: string }>('mark', id)?.name ?? id;
  return Object.fromEntries(s.units.map((u) => {
    const name = names[u.uid] ?? '';
    if (u.side === 'hero') {
      return [u.uid, u.frazzled ? say(T.heroDown, { hero: name }) : say(T.heroLabel, { hero: name, n: u.hp, m: u.maxHp, k: u.focus })];
    }
    if (u.settled) return [u.uid, say(T.foeSettled, { foe: name })];
    if (u.away) return [u.uid, say(T.foeAway, { foe: name })];
    const i = intents.find((x) => x.uid === u.uid);
    const on = i ? i.targets.filter((t) => t === 'a' || t === 'b') : [];
    const target = on.length > 1 ? say(T.targetsBoth) : (names[on[0] ?? ''] ?? '');
    const plan = !i || i.tell === 'none' ? '' : i.tell === 'windup' ? `${say(T.windingUp)}.` : !target ? '' : i.amount
      ? say(T.foePlansFor, { move: i.name, target, n: i.amount[0], m: i.amount[1] }) : say(T.foePlans, { move: i.name, target });
    return [u.uid, [
      say(T.foeLabel, { foe: name, n: u.hp, m: u.maxHp }), ...u.marks.map((m) => say(T.foeMark, { mark: markName(m.id), n: m.turns })), plan,
      u.kind === 'looseEnd' ? cardsOf(c, u.defId)[0] : '', look?.uid === u.uid ? say(T.looking, { partner: look.name }) : '',
    ].filter(Boolean).join(' ')];
  }));
}
