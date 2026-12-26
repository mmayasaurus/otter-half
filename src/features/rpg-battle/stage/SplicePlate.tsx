import type { JSX } from 'react';
import { Fx } from '@/kits/rpg-art';
import { XP_REWARD } from '@/kits/rpg-engine';
import { say, T } from '../strings';

/** The name of what the two just did: one word each, the opener's half first. */
export function SplicePlate({ name, isNew }: { name: string; isNew: boolean }): JSX.Element {
  const [first = '', ...rest] = name.split(' ');
  return (
    <div className="rpgb-plate-wrap" role="status">
      <Fx kind="spark" size={140} at={[50, 42]} />
      <div className="rpgb-plaque" data-new={isNew || undefined}>
        {isNew && <span className="block text-xs font-bold">{say(T.newSplice)}</span>}
        <span className="flex flex-wrap justify-center gap-x-2 font-display text-2xl leading-tight font-bold"><span className="rpgb-word rpgb-word--open">{first}</span>{rest.length > 0 && <span className="rpgb-word rpgb-word--finish">{rest.join(' ')}</span>}</span>
        {isNew && <span className="block text-xs leading-snug font-semibold">{say(T.journal)}<br />{say(T.spliceXp, { n: XP_REWARD.firstSplice })}</span>}
      </div>
    </div>
  );
}
