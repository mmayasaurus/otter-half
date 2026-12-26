import type { JSX } from 'react';
import { HeroPortrait } from '@/kits/rpg-art';
import type { BattleState, ContentIndex, HeroLook, Id, StatusDef } from '@/kits/rpg-engine';
import { FocusPips, PoiseBar, TetherMeter } from '@/kits/rpg-ui';
import type { Seat } from '../logic/types';
import { unit } from '../logic/units';

export interface PairStripProps {
  state: BattleState; c: ContentIndex; me: Seat; names: Record<string, string>; looks: Record<Seat, HeroLook | undefined>;
  /** Signed Focus cost of the move under my thumb. */
  spend: number; pulse: string | null; labels: Record<string, string>;
  onHero(seat: Seat): void;
}
/** Both heroes side by side, with the line between the two. I am on the left on my own phone. */
export function PairStrip({ state, c, me, names, looks, spend, pulse, labels, onHero }: PairStripProps): JSX.Element {
  const half = (seat: Seat): JSX.Element | null => {
    const u = unit(state, seat);
    if (!u) return null;
    const look = looks[seat];
    const [status] = u.statuses.filter((x) => x.id !== 'guarded');
    return (
      <button type="button" className="rpgb-half" onClick={() => onHero(seat)} aria-label={labels[seat] ?? names[seat]}>
        {look && <HeroPortrait look={look} size={34} expression={u.frazzled ? 'oops' : 'calm'} />}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-baseline gap-1.5"><span className="min-w-0 truncate text-sm leading-tight font-bold">{names[seat]}</span><span className="nums ml-auto flex-none text-xs leading-tight font-semibold text-ink-2">{u.frazzled ? '' : `${u.hp}${u.cover > 0 ? ` +${u.cover}` : ''}`}</span></span>
          <PoiseBar value={u.hp} max={u.maxHp} cover={u.cover} size="sm" showNumbers={false} {...(u.frazzled && { frazzled: true })} />
          <span className="flex min-w-0 items-center gap-1.5"><FocusPips value={u.focus} size="sm" {...(seat === me && spend !== 0 && { preview: spend })} />{status && <span className="min-w-0 truncate text-xs leading-none font-semibold text-ink-2">{statusName(c, status.id)}</span>}</span>
        </span>
      </button>
    );
  };
  return (
    <div className="rpgb-pair">
      {half(me)}
      <span className="flex-none px-0.5"><TetherMeter value={state.tether} compact {...(pulse && { pulse: true })} /></span>
      {half(me === 'a' ? 'b' : 'a')}
    </div>
  );
}
export const statusName = (c: ContentIndex, id: Id): string => c.get<StatusDef>('status', id)?.name ?? '';
