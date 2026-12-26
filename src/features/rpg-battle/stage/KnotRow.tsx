import type { JSX } from 'react';
import { MarkIcon } from '@/kits/rpg-art';
import type { BattleState, ContentIndex, Knot } from '@/kits/rpg-engine';
import { MARK_INFO } from '@/kits/rpg-ui';
import type { Seat } from '../logic/types';
import { say, T } from '../strings';

export const knotName = (need: Knot['need']): string => (need === 'any' ? say(T.anyKnot) : MARK_INFO[need].label);

export interface KnotRowProps {
  state: BattleState; me: Seat; partnerName: string; c: ContentIndex; caption: string;
  /** Loops the move in my slot would undo. */
  reached: readonly string[];
  onPress(): void;
}
/** The loops as buttons: a shape, a name, whose side, and whether it is undone. */
export function KnotRow({ state: s, me, partnerName, caption, reached, onPress }: KnotRowProps): JSX.Element | null {
  if (!s.knots.length) return null;
  const left = s.windUp ? s.windUp.lands - s.round : undefined;
  const side = (k: Knot): string => ((k.by ?? 'either') === 'either' ? say(T.either) : k.by === me ? say(T.yours) : say(T.theirs, { partner: partnerName }));
  return (
    <div className="rpgb-knots">
      <div className="flex min-w-0 gap-1.5">
        {s.knots.map((k) => (
          <button
            key={k.id} type="button" className="rpgb-knot" data-undone={k.untied || undefined} data-reached={reached.includes(k.id) || undefined} onClick={onPress}
            aria-label={`${say(T.knot, { mark: knotName(k.need) })}, ${k.untied ? say(T.undone) : side(k)}`}
          >
            {k.need === 'any' ? <LoopGlyph open={k.untied} /> : <MarkIcon mark={k.need} size={22} hollow={!k.untied} />}
            <span className="min-w-0 text-left text-xs leading-tight"><b className="block truncate">{knotName(k.need)}</b><span className="block truncate text-ink-2">{k.untied ? say(T.undone) : side(k)}</span></span>
            {(k.untied || reached.includes(k.id)) && <Check hollow={!k.untied} />}
          </button>
        ))}
      </div>
      <p className="min-w-0 truncate px-0.5 text-xs font-semibold text-ink-2">
        {[left !== undefined && (left <= 0 ? say(T.landsNow) : say(T.landsIn, { n: left })), caption].filter(Boolean).join(' · ')}
      </p>
    </div>
  );
}
export const LoopGlyph = ({ open }: { open: boolean }): JSX.Element => (
  <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    {open ? <path d="M2 14c5 2 13 2 18 0" /> : <path d="M2 16c7 1 13-3 13-8a4 4 0 0 0-8 0c0 5 6 9 13 8" />}
  </svg>
);
const Check = ({ hollow }: { hollow: boolean }): JSX.Element => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth={hollow ? 1.6 : 2.6} strokeDasharray={hollow ? '2 2.2' : undefined} strokeLinecap="round" className="flex-none" aria-hidden="true"><path d="M2.500 7.500 5.700 10.600 11.500 3.500" /></svg>
);
