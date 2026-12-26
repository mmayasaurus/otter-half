// The one thing worth saying about how two sealed plans met. First match wins.
import type { BattleEvent, BattleState, ContentIndex, Signal, SkillDef } from '@/kits/rpg-engine';
import { linksOf, planRows, splitRounds } from './reveal';
import { otherSeat, type Seat } from './types';

export type Notable =
  | { k: 'splice'; openId: string; finishId: string } | { k: 'cash'; from: Seat; to: Seat } | { k: 'knots' } | { k: 'same'; foe: string }
  | { k: 'guard' } | { k: 'slow' } | { k: 'signal'; which: 'cover' | 'untying'; by: Seat };

const SEATS = ['a', 'b'] as const;

export function notableOf(
  events: readonly BattleEvent[], start: BattleState, c: ContentIndex, signals: Partial<Record<Seat, readonly Signal[]>> = {},
): Notable | null {
  const rounds = splitRounds(events);
  const splice = events.find((e) => e.t === 'splice');
  if (splice?.t === 'splice') return { k: 'splice', openId: splice.openId, finishId: splice.finishId };
  const link = linksOf(events)[0];
  if (link) return { k: 'cash', from: link.from, to: link.to };

  const untiers = (list: readonly BattleEvent[]): Set<string> => {
    const by = new Set<string>();
    let actor = '';
    for (const e of list) {
      if (e.t === 'act') actor = e.uid;
      if (e.t === 'knot' && e.op === 'untie') by.add(actor);
    }
    return by;
  };
  if (rounds.some((r) => r.events.some((e) => e.t === 'stagger') && SEATS.every((s) => untiers(r.events).has(s)))) return { k: 'knots' };

  const rows = planRows(events, start);
  const pairs = rows.a.flatMap((a) => {
    const b = rows.b.find((x) => x.round === a.round);
    return b && a.kind === 'move' && b.kind === 'move' ? [{ a, b }] : [];
  });
  const same = pairs.find(({ a, b }) => a.target !== undefined && a.target === b.target && start.units.some((u) => u.uid === a.target && u.side === 'foe'));
  if (same) return { k: 'same', foe: same.a.target! };
  if (pairs.some(({ a, b }) => a.use === 'guard' && b.use === 'guard')) return { k: 'guard' };
  if (pairs.some(({ a, b }) => a.speed === 'slow' && b.speed === 'slow')) return { k: 'slow' };

  for (const by of SEATS) {
    const said = signals[by] ?? [];
    const answer = otherSeat(by);
    const looksAfter = rows[answer].some((r) => {
      const kind = r.use === undefined ? undefined : c.get<SkillDef>('skill', r.use)?.target;
      return r.use === 'rally' || (r.target === by && (kind === 'partner' || kind === 'party'));
    });
    if (said.includes('cover-me') && looksAfter) return { k: 'signal', which: 'cover', by };
    if (said.includes('untying') && untiers(events).has(by)) return { k: 'signal', which: 'untying', by };
  }
  return null;
}
