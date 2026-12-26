// After the kit's own confirm step: the thing hops into the kelp basket, and a keeper has a word (spec 3.3, 8).
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useFeature } from '@/core/registry';
import { useToday } from '@/core/services';
import { Button, Sheet, toast } from '@/core/ui';
import { Otter, equip } from '@/kits/pet-otter-kit';
import { ItemArt, getItem, itemName } from '@/kits/pet-goods-kit';
import type { OwnedItem } from '@/kits/pet-goods-kit';
import { COPY } from '../content/copy';
import { REACTIONS } from '../content/lines';
import { pickReaction } from '../logic/lines';
import { KeeperSays } from './Keeper';

function Basket(): ReactNode {
  return (
    <svg viewBox="0 0 140 62" width={168} height={74} aria-hidden="true" focusable="false" className="relative -mt-10">
      <path d="M10 10h120l-13 42c-1 5-5 8-10 8H33c-5 0-9-3-10-8Z" fill="#8fae5d" stroke="#3f5a2a" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M17 24h106M21 38h98M36 12l7 46M58 12l3 47M82 12l-3 47M104 12l-7 46" fill="none" stroke="#5d7d3a" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="5" y="4" width="130" height="12" rx="6" fill="#a9c672" stroke="#3f5a2a" strokeWidth="2.5" />
    </svg>
  );
}

export function BoughtSheet({ owned, meId, onClose }: { owned: OwnedItem | null; meId: string; onClose(): void }): ReactNode {
  // the last thing stays drawn while the sheet slides away
  const [shown, setShown] = useState<OwnedItem | null>(owned);
  if (owned && owned !== shown) setShown(owned);
  return (
    <Sheet open={owned !== null} onClose={onClose} label={shown?.owner === 'raft' ? COPY.bought.raft : COPY.bought.mine}>
      {shown && <Body key={shown.id} owned={shown} meId={meId} onClose={onClose} />}
    </Sheet>
  );
}

function Body({ owned, meId, onClose }: { owned: OwnedItem; meId: string; onClose(): void }): ReactNode {
  const nav = useNav();
  const reduced = useReducedMotion();
  const today = useToday();
  const { feature: holt } = useFeature('pet-holt');
  const [cheering, setCheering] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setCheering(false), 1200);
    return () => clearTimeout(t);
  }, []);
  const def = getItem(owned.itemId);
  const wear = def?.wearable && owned.owner === meId ? def.wearable : undefined;
  const line = def && pickReaction(REACTIONS, { when: 'bought', day: today, item: { id: def.id, name: def.name, wearable: Boolean(def.wearable) } });

  const putOn = (): void => {
    if (!wear) return;
    setBusy(true);
    equip(wear.slot, wear.wearableId)
      .then(() => { toast(COPY.bought.on, { tone: 'good' }); onClose(); })
      .catch((error: unknown) => {
        console.warn('[pet-market] putting it on did not work', error);
        toast(COPY.bought.putOnFailed, { tone: 'warn' });
        setBusy(false);
      });
  };
  return (
    <div className="flex flex-col items-center gap-3 pb-1 text-center">
      <div className="flex items-end justify-center">
        <span className="flex flex-col items-center">
          <span className={reduced ? 'tm-fade' : 'tm-hop'}><ItemArt itemId={owned.itemId} size={104} {...(owned.variant ? { variant: owned.variant } : {})} /></span>
          <Basket />
        </span>
        <span className="flex w-20 justify-center"><Otter memberId={meId} pose={cheering ? 'cheer' : 'sit'} face="delighted" size={132} facing="left" className="-mb-2 shrink-0" /></span>
      </div>
      <h2 className="font-display text-2xl text-ink">{owned.owner === 'raft' ? COPY.bought.raft : COPY.bought.mine}</h2>
      <p className="-mt-2 text-ink-2">{itemName(owned.itemId, owned.variant)}</p>
      {line && <div className="w-full text-left"><KeeperSays keeper={line.keeper} text={line.text} size={56} wearing={def?.wearable ? [def.id] : []} /></div>}
      <div className="flex w-full flex-col gap-2 pt-1">
        {wear && <Button block loading={busy} onClick={putOn}>{COPY.bought.putOn}</Button>}
        {def?.decor && holt && <Button block onClick={() => { onClose(); nav.open('pet-holt', `/?place=${encodeURIComponent(owned.id)}`); }}>{COPY.bought.place}</Button>}
        <Button block variant="ghost" onClick={onClose}>{COPY.bought.later}</Button>
      </div>
    </div>
  );
}
