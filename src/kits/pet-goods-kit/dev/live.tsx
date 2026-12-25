// The working parts against the real data layer, for a signed-in Raft. The two-phone scenario drives this page.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { usePartner, useSession } from '@/core/sdk';
import { rewards, useSpaceSetting, useWallet } from '@/core/services';
import { Button, Currency, Switch } from '@/core/ui';
import {
  AskCard, BuySheet, GiftReveal, GiftSheet, ItemCard, PocketTray, PriceTag, goodsReady, grantItem, useAsks, useDailyStall, useGoodsReady,
  useInventory, useOwnership, useRainyDayRelease, useSetProgress, useWishes,
} from '../index';
import type { ItemId, StallSlot } from '../index';

function StallCard({ s, onPress, wished }: { s: StallSlot; onPress(): void; wished: boolean }): ReactNode {
  const wallet = useWallet();
  const o = useOwnership(s.itemId, s.variant);
  return (
    <ItemCard itemId={s.itemId} {...(s.variant ? { variant: s.variant } : {})} onPress={onPress} owned={o.mine || o.raft} wished={wished}
      footer={<PriceTag price={s.price} affordable={(s.price.shells ?? 0) <= wallet.shells} />} />
  );
}

export function LiveBench(): ReactNode {
  const { me } = useSession();
  const partner = usePartner();
  const wallet = useWallet();
  const ready = useGoodsReady();
  const slots = useDailyStall();
  const { incoming, outgoing } = useAsks();
  const things = useInventory();
  const sets = useSetProgress();
  const wishes = useWishes(me?.id ?? '');
  const theirs = useWishes(partner?.id ?? '');
  const [buying, setBuying] = useState<{ itemId: ItemId; variant?: string } | null>(null);
  const [gifting, setGifting] = useState(false);
  const [revealing, setRevealing] = useState<string | null>(null);
  const [rough, setRough] = useState(false);
  const [used, setUsed] = useState('');
  const [mode, setMode] = useSpaceSetting<string>('pet.pearlSpending', 'open');
  const released = useRainyDayRelease(rough);
  if (!me) return <p className="text-ink-2">Sign in on this device to try buying and giving.</p>;
  const cushion = ['decor-anemone-cushion', 'decor-fog-bell', 'hat-limpet', 'duo-tandem-float', 'duo-raft-knot'];
  return (
    <div className="flex flex-col gap-5">
      <p className="flex items-center gap-3"><Currency kind="shells" amount={wallet.shells} pill /><Currency kind="pearls" amount={wallet.pearls} pill />{ready && <span data-testid="ready">ready</span>}</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => { void rewards.grant({ feature: 'pet-goods-kit', reason: 'demo.start', shells: 400, pearls: 10, key: `demo:${me.id}`, uncapped: true }); }}>Fill the purse</Button>
        <Button size="sm" variant="secondary" onClick={() => { void goodsReady().then(() => grantItem('keep-jar-of-glimmer', { to: me.id, via: 'voyage' })); }}>Find something</Button>
        <Button size="sm" onClick={() => setGifting(true)}>Wrap a parcel</Button>
      </div>
      <Switch label="A rough day" value={rough} onChange={setRough} />
      <Switch label="Ask before spending Pearls" value={mode === 'ask-first'} onChange={(on) => { void setMode(on ? 'ask-first' : 'open'); }} />
      {released && <p data-testid="released">Something surfaced.</p>}
      <PocketTray emptyHint onOpen={(g) => setRevealing(g.id)} />
      {used && <p data-testid="used">{used}</p>}
      {[...incoming, ...outgoing].map((a) => <AskCard key={a.id} ask={a} ctx={{ feature: 'pet-goods-kit' }} />)}
      <h2 className="text-lg">Things to try</h2>
      <div className="grid grid-cols-2 gap-3" data-testid="shelf">
        {cushion.map((id) => <TryCard key={id} id={id} wished={wishes.includes(id)} onPress={() => setBuying({ itemId: id })} />)}
      </div>
      <h2 className="text-lg">Today's stall</h2>
      <div className="grid grid-cols-2 gap-3" data-testid="stall" data-slots={slots.map((s) => `${s.itemId}#${s.variant ?? ''}`).join()}>
        {slots.map((s) => <StallCard key={s.slot} s={s} wished={wishes.includes(s.itemId)} onPress={() => setBuying({ itemId: s.itemId, ...(s.variant ? { variant: s.variant } : {}) })} />)}
      </div>
      <p data-testid="their-wishes" className="text-sm text-ink-2">Their wishes: {theirs.join(', ') || 'none'}</p>
      <h2 className="text-lg">On the shelf</h2>
      <ul data-testid="things" className="flex flex-col gap-2">
        {things.map((o) => <li key={o.id}><ItemCard layout="row" itemId={o.itemId} {...(o.variant ? { variant: o.variant } : {})} {...(o.meta ? { meta: o.meta } : {})} badge={<span className="text-xs text-ink-2">{o.owner === 'raft' ? 'Raft' : o.owner === me.id ? 'mine' : 'theirs'}</span>} /></li>)}
      </ul>
      <p className="text-sm text-ink-2">{sets.filter((s) => s.owned > 0).map((s) => `${s.set.name} ${s.owned}/${s.total}`).join(' · ')}</p>
      {buying && <BuySheet {...buying} open onClose={() => setBuying(null)} ctx={{ feature: 'pet-goods-kit' }} />}
      <GiftSheet open={gifting} onClose={() => setGifting(false)} ctx={{ feature: 'pet-goods-kit' }} />
      {revealing && <GiftReveal giftId={revealing} open onClose={() => setRevealing(null)} onUse={(o) => { setUsed(`Used ${o.itemId}`); setRevealing(null); }} />}
    </div>
  );
}

function TryCard({ id, wished, onPress }: { id: ItemId; wished: boolean; onPress(): void }): ReactNode {
  const o = useOwnership(id);
  return <ItemCard itemId={id} onPress={onPress} wished={wished} owned={o.mine || o.raft ? true : o.theirs ? 'From you' : false} footer={<span className="text-xs text-ink-2">{o.copies} on the Raft</span>} />;
}
