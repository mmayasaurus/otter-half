import { useEffect, useRef, useState, type JSX } from 'react';
import { Dices, Palette, Undo2 } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useMe } from '@/core/sdk';
import { Button } from '@/core/ui';
import { describeLook, lookFromIdentity } from '@/kits/rpg-art';
import type { HeroLook } from '@/kits/rpg-engine';
import { say, WIZARD } from '../../content/copy';
import { shuffleLook } from '../../draft';
import { ColorRows, KinRow, PartRows, TrimOffer } from '../../parts/LookParts';
import type { StepProps } from './types';

const UNDO_DEPTH = 10;
const QUIET_MS = 800;

export function LookStep({ draft, change, theirs, react }: StepProps): JSX.Element {
  const me = useMe();
  const [past, setPast] = useState<HeroLook[]>([]);
  const [spoken, setSpoken] = useState('');
  const pop = useRef<ReturnType<typeof setTimeout>>(undefined);
  const first = useRef(true);
  useEffect(() => {
    // the first look is part of the screen; only a change is news
    if (first.current) { first.current = false; return undefined; }
    const t = setTimeout(() => setSpoken(describeLook(draft.look)), QUIET_MS);
    return () => clearTimeout(t);
  }, [draft.look]);
  useEffect(() => () => clearTimeout(pop.current), []);

  const remember = (): void => setPast((p) => [...p, draft.look].slice(-UNDO_DEPTH));
  const wear = (look: HeroLook): void => {
    remember();
    change({ look });
    react('grin');
    sfx.play('pop', { volume: 0.5 });
  };
  const shuffle = (): void => {
    remember();
    change(shuffleLook(draft));
    react('grin', true);
    haptics.light();
    sfx.play('whoosh', { volume: 0.6 });
    clearTimeout(pop.current);
    pop.current = setTimeout(() => sfx.play('pop'), 260);
  };
  const undo = (): void => {
    const last = past.at(-1);
    if (!last) return;
    setPast(past.slice(0, -1));
    change({ look: last });
    react('oops');
    sfx.play('tap');
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-2">{say(WIZARD.lookHelp)}</p>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Button variant="accent" icon={Dices} onClick={shuffle}>{say(WIZARD.shuffle)}</Button>
        <Button variant="secondary" icon={Undo2} disabled={past.length === 0} onClick={undo}>{say(WIZARD.undo)}</Button>
        <Button className="col-span-2" size="sm" variant="ghost" icon={Palette} onClick={() => wear(lookFromIdentity(me, draft.seed))}>{say(WIZARD.mine)}</Button>
      </div>
      <TrimOffer look={draft.look} theirs={theirs?.look} kept={draft.trimKept} onLook={wear} onKeep={() => change({ trimKept: true })} />
      <KinRow look={draft.look} onLook={wear} />
      <PartRows look={draft.look} onLook={wear} />
      <ColorRows look={draft.look} onLook={wear} />
      <p aria-live="polite" className="sr-only">{spoken}</p>
    </div>
  );
}
