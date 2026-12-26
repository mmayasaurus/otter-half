import type { JSX } from 'react';
import { HeroPortrait, SkillIcon } from '@/kits/rpg-art';
import { LooseEnd } from '@/kits/rpg-art-world';
import type { BattleState, ContentIndex, HeroLook, LooseEndDef } from '@/kits/rpg-engine';
import { SPEED_INFO } from '@/kits/rpg-ui';
import type { OrderToken, OrderView } from '../logic/order';
import type { Seat } from '../logic/types';
import { unit } from '../logic/units';
import { say, T } from '../strings';
import { iconOf } from './PlanRows';

export interface OrderRibbonProps {
  view: OrderView; state: BattleState; c: ContentIndex; me: Seat; looks: Record<Seat, HeroLook | undefined>; names: Record<string, string>;
  partnerName: string; sealed: boolean;
}
/** Who goes when: three lanes, left to right in the order of this round. */
export function OrderRibbon({ view, state, c, me, looks, names, partnerName, sealed }: OrderRibbonProps): JSX.Element {
  const token = (t: OrderToken): JSX.Element => {
    if (t.kind === 'splice') return <span key={t.key} className="rpgb-token" data-kind="splice" title={say(T.slotSplice)}>{say(T.slotSplice)}</span>;
    const likely = t.likely ? ` (${say(T.likely)})` : '';
    if (t.kind === 'hero') {
      const look = looks[t.uid as Seat];
      return (
        <span key={t.key} className="rpgb-token" data-likely={t.likely || undefined} data-mine={t.uid === me || undefined} title={`${names[t.uid] ?? ''}${likely}`}>
          {look && <HeroPortrait look={look} size={24} />}<span className="-ml-2 self-end"><SkillIcon id={iconOf(c, t.use)} size={16} /></span><span className="oh-sr">{names[t.uid]}{likely}</span>
        </span>
      );
    }
    const u = unit(state, t.uid);
    const def = u && c.get<LooseEndDef>('looseEnd', u.defId);
    return (
      <span key={t.key} className="rpgb-token" data-likely={t.likely || undefined} title={`${names[t.uid] ?? ''}${likely}`}>
        {def ? <LooseEnd defId={def.id} family={def.family} tier={def.tier} art={def.art} mood="tangled" size={24} still decorative /> : <span className="grid size-6 place-items-center text-sm" aria-hidden="true">🪢</span>}
        <span className="oh-sr">{names[t.uid]}{likely}</span>
      </span>
    );
  };
  return (
    <div className="flex flex-col gap-1">
      <ol className="rpgb-lanes" aria-label={say(T.order)}>
        {view.lanes.map((l) => (
          <li key={l.speed} className="rpgb-lane"><span className="text-xs leading-none font-bold text-ink-2">{SPEED_INFO[l.speed].label}</span><span className="flex min-h-6 flex-wrap items-center gap-1">{l.tokens.map(token)}</span></li>
        ))}
      </ol>
      {view.partnerUnknown && <p className="text-xs text-ink-2">{say(sealed ? T.sealedToken : T.unknownToken, { partner: partnerName })}</p>}
    </div>
  );
}
