import type { JSX } from 'react';
import { Sheet } from '@/core/ui';
import { MarkIcon } from '@/kits/rpg-art';
import type { BattleState, ContentIndex } from '@/kits/rpg-engine';
import type { KnotHelp } from '../logic/knots';
import type { Seat } from '../logic/types';
import { knotName, LoopGlyph } from '../stage/KnotRow';
import { say, T } from '../strings';

/** For each loop: what opens it, and which moves of the two would do it. */
export function KnotSheet({ open, onClose, state, help, me, names, c }: {
  open: boolean; onClose(): void; state: BattleState; help: readonly KnotHelp[]; me: Seat; names: Record<string, string>; c: ContentIndex;
}): JSX.Element {
  const seats: Seat[] = me === 'a' ? ['a', 'b'] : ['b', 'a'];
  return (
    <Sheet open={open} onClose={onClose} tone="adventure" title={say(T.knotsTitle)}>
      <ul className="flex flex-col gap-4 pb-3">
        {state.knots.map((k) => {
          const h = help.find((x) => x.knot.id === k.id);
          const rows = seats.flatMap((seat) => {
            const list = h?.by[seat].map((x) => c.get<{ name: string }>('skill', x.skillId)?.name ?? '') ?? [];
            return list.length ? [say(T.knotCan, { hero: names[seat] ?? '', list: list.join(', ') })] : [];
          });
          return (
            <li key={k.id} className="flex gap-3">
              <span className="flex-none pt-0.5">{k.need === 'any' ? <LoopGlyph open={k.untied} /> : <MarkIcon mark={k.need} size={28} hollow={!k.untied} />}</span>
              <span className="min-w-0 leading-snug">
                <b className="block font-display">{say(T.knot, { mark: knotName(k.need) })}</b>
                {k.untied ? <span className="text-sm">{say(T.undone)}</span> : (
                  <>
                    <span className="block text-sm">{k.need === 'any' ? say(T.knotAny) : say(T.knotNeeds, { mark: knotName(k.need) })}</span>
                    {(rows.length ? rows : [say(T.knotNobody)]).map((t) => <span key={t} className="block text-sm text-ink-2">{t}</span>)}
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
