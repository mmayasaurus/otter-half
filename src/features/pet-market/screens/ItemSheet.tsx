// One thing up close: try it on, heart it, buy it or wrap it (spec 3.3, 4.4).
import { Heart } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { notify } from '@/core/services';
import { Button, Chip, IconButton, PartnerGate, Screen, Skeleton } from '@/core/ui';
import { BuySheet, RarityDot, SETS, getItem, itemName, usePearlMode } from '@/kits/pet-goods-kit';
import type { BuyFor, BuyResult, ItemDef, ItemId, OwnedItem } from '@/kits/pet-goods-kit';
import { PricedLabel, UnknownItem, WalletPill } from '../components/bits';
import { BoughtSheet } from '../components/BoughtSheet';
import { TryOnStage } from '../components/TryOnStage';
import { COPY, KIND_WORD, RARITY_WORD, TABLE_NAMES, sourceHint } from '../content/copy';
import { useHearts } from '../hooks/useHearts';
import { MARKET_CTX } from '../hooks/useMarket';
import type { Market } from '../hooks/useMarket';
import { withQuery } from '../logic/query';
import { actionsFor, availability, formOf, partnerHasIt } from '../logic/availability';
import type { Availability, ItemActions, MarketCtx } from '../logic/types';

/** The tint in the address, if the thing comes in it. */
export function useVariant(def: ItemDef | undefined): string | undefined {
  const asked = useNav().query.get('variant');
  return def?.variants?.find((v) => v.id === asked)?.id;
}

export function VariantChips({ def, value, onChange }: { def: ItemDef; value: string | undefined; onChange(variant: string | undefined): void }): ReactNode {
  if (!def.variants?.length) return null;
  const all = [{ id: undefined, name: COPY.item.plain }, ...def.variants];
  return (
    <div role="group" aria-label={COPY.item.colour} className="flex flex-wrap gap-2">
      {all.map((v) => <Chip key={v.id ?? 'plain'} selected={value === v.id} onClick={() => onChange(v.id)}>{v.name}</Chip>)}
    </div>
  );
}

export function ItemSheet({ m, itemId }: { m: Market; itemId: ItemId }): ReactNode {
  const def = getItem(itemId);
  return def ? <Known m={m} def={def} /> : <UnknownItem />;
}

function whereLine(where: Availability, def: ItemDef): string {
  switch (where.kind) {
    case 'table': return COPY.item.table(TABLE_NAMES[where.page] ?? TABLE_NAMES[0]);
    case 'staple': return COPY.item.staple;
    case 'pearl': return COPY.item.pearl;
    case 'held': return COPY.item.held;
    case 'away': return COPY.item.away;
    case 'unsold': return sourceHint(def);
  }
}

function ownedLines(def: ItemDef, variant: string | undefined, ctx: MarketCtx, partnerName: string | undefined): string[] {
  const form = formOf(def, variant);
  const mine = ctx.owns(def.id, ctx.me, form);
  return [
    mine ? (def.wearable ? COPY.item.wardrobe : COPY.item.haveOne) : null,
    ctx.owns(def.id, 'raft', form) ? COPY.item.raftHas : null,
    partnerName && partnerHasIt(def, variant, ctx) ? COPY.item.partnerHas(partnerName) : null,
  ].filter((x): x is string => x !== null);
}

function Known({ m, def }: { m: Market; def: ItemDef }): ReactNode {
  const nav = useNav();
  const { query } = nav;
  const variant = useVariant(def);
  const mode = usePearlMode();
  const { ctx, partner, me, ready } = m;
  const hearts = useHearts(ctx.myWishes);
  const [buying, setBuying] = useState<BuyFor | null>(null);
  const [bought, setBought] = useState<OwnedItem | null>(null);
  const acts = actionsFor(def, variant, ctx);
  const where = availability(def, ctx);
  const name = itemName(def.id, variant);
  const wished = ctx.myWishes.includes(def.id);
  const set = SETS.find((s) => s.id === def.set);
  const pearl = acts.currency === 'pearls';

  const go = (patch: { variant?: string | undefined; try?: string }): void => nav.go(withQuery(`/item/${def.id}`, {
    variant: 'variant' in patch ? patch.variant : variant, try: patch.try ?? query.get('try') ?? undefined, from: query.get('from') ?? undefined,
  }), { replace: true });

  const onDone = (result: BuyResult): void => {
    const owned = result.ok ? result.owned.find((o) => o.owner === me.id || o.owner === 'raft') ?? result.owned[0] : undefined;
    if (!owned) return;
    if (pearl && mode === 'open') {
      notify.partner({ feature: 'pet-market', kind: 'info', title: COPY.pearlBought(me.name, def.name), link: link('pet-market', `/item/${def.id}`), key: `pet-market:pearl:${owned.id}` })
        .catch((e: unknown) => console.warn('[pet-market] the note about a Pearl thing did not go out', e));
    }
    setBought(owned);
  };

  return (
    <Screen title={COPY.item.title} actions={<WalletPill />}
      footer={ready ? <Actions def={def} acts={acts} ctx={ctx} pearlAsk={mode === 'ask-first'} {...(partner ? { partnerName: partner.name } : {})}
        onBuy={setBuying} onWrap={() => nav.go(withQuery(`/gift/${def.id}`, { variant }))} /> : undefined}>
      <div className="flex flex-col gap-4">
        {pearl && !partner && def.wearable
          ? <Skeleton variant="card" height={220} />
          : <TryOnStage def={def} me={me} partner={partner} who={query.get('try') === 'partner' ? 'partner' : 'me'} onWho={(who) => go({ try: who })} {...(variant ? { variant } : {})} />}
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h2 className="font-display text-2xl leading-tight text-ink [overflow-wrap:anywhere]">{name}</h2>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
              <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="inline-flex"><RarityDot rarity={def.rarity} size={14} /></span>{RARITY_WORD[def.rarity]}</span>
              <span>{KIND_WORD[def.kind]}</span>
              {set && <span>{COPY.item.fromSet(set.name)}</span>}
            </p>
          </div>
          {ready && acts.heart !== 'no' && <HeartButton wished={wished} name={def.name} onToggle={() => hearts.toggle(def.id)} />}
        </div>
        <p className="text-ink">{def.blurb}</p>
        <VariantChips def={def} value={variant} onChange={(v) => go({ variant: v })} />
        <div className="flex flex-col gap-1 rounded-card bg-surface px-4 py-3 text-sm text-ink-2 shadow-card">
          <p data-testid="where">{whereLine(where, def)}</p>
          {ownedLines(def, variant, ctx, partner?.name).map((line) => <p key={line} className="font-bold text-ink">{line}</p>)}
        </div>
        {pearl && <PartnerGate compact title={COPY.item.twoOtters} body={COPY.item.giftsLater} />}
      </div>
      <BuySheet itemId={def.id} open={buying !== null} onClose={() => setBuying(null)} onDone={onDone} allowFor={[buying ?? 'me']} ctx={MARKET_CTX} {...(variant ? { variant } : {})} />
      <BoughtSheet owned={bought} meId={me.id} onClose={() => setBought(null)} />
      {hearts.sheet}
    </Screen>
  );
}

const PUFF = [[-20, -16], [18, -20], [-15, 15], [20, 12]] as const;

function HeartButton({ wished, name, onToggle }: { wished: boolean; name: string; onToggle(): void }): ReactNode {
  const reduced = useReducedMotion();
  const [puffs, setPuffs] = useState(0);
  const tap = (): void => { if (!wished) setPuffs((n) => n + 1); onToggle(); };
  return (
    <span className="relative inline-flex">
      <IconButton variant="soft" size="lg" aria-pressed={wished} label={wished ? COPY.item.unwish(name) : COPY.item.wish(name)} onClick={tap}
        icon={<Heart size={24} className={wished ? 'text-accent' : undefined} fill={wished ? 'currentColor' : 'none'} />} />
      {wished && puffs > 0 && !reduced && PUFF.map(([x, y], i) => (
        <span key={`${puffs}-${i}`} aria-hidden="true" className="tm-puff pointer-events-none absolute top-1/2 left-1/2 -mt-1.5 -ml-1.5 size-3 rounded-pill bg-accent" style={{ '--px': `${x}px`, '--py': `${y}px` } as React.CSSProperties} />
      ))}
    </span>
  );
}

interface ActionsProps { def: ItemDef; acts: ItemActions; ctx: MarketCtx; partnerName?: string; pearlAsk: boolean; onBuy(target: BuyFor): void; onWrap(): void }

/** The buttons of the matrix in 4.4: one primary, lowest; the others side by side above it. */
function Actions({ def, acts, ctx, partnerName, pearlAsk, onBuy, onWrap }: ActionsProps): ReactNode {
  if (acts.blocked === 'away') return null;
  const pearl = acts.currency === 'pearls';
  if (pearl && !partnerName) return null;
  const off = acts.blocked !== undefined && !(pearl && pearlAsk && acts.blocked === 'funds');
  const label = (text: string, stacked: boolean): ReactNode => <PricedLabel text={text} price={acts.price} currency={acts.currency} stacked={stacked} />;
  const list: { key: string; text: string; run(): void; gift?: boolean }[] = [];
  if (acts.forMe === 'buy' || acts.forMe === 'another') list.push({ key: 'me', text: acts.forMe === 'another' ? COPY.item.another : COPY.item.forMe, run: () => onBuy('me') });
  if (acts.forRaft === 'buy') {
    const text = pearl ? (pearlAsk && partnerName ? COPY.item.pearlAsk(partnerName) : COPY.item.pearlOpen) : COPY.item.forRaft;
    list.push({ key: 'raft', text, run: () => onBuy('raft') });
  }
  if (acts.gift === 'yes' && partnerName) {
    const wrap = { key: 'gift', text: COPY.item.wrap(partnerName), run: onWrap, gift: true };
    if (ctx.partnerWishes.includes(def.id)) list.unshift(wrap); else list.push(wrap);
  }
  const [first, ...others] = list;
  if (!first) return null;
  return (
    <div className="flex flex-col gap-2">
      {acts.blocked === 'offline' && <p className="text-center text-sm text-ink-2">{COPY.offlineBuy}</p>}
      {acts.blocked === 'funds' && <p data-testid="short" className="text-center text-sm text-ink-2">{COPY.short(acts.short ?? 0, acts.currency)}</p>}
      {others.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {others.map((b) => <Button key={b.key} className="min-w-[9rem] flex-1" variant={b.gift ? 'accent' : 'secondary'} disabled={off} onClick={b.run}>{label(b.text, others.length > 1)}</Button>)}
        </div>
      )}
      <Button block disabled={off} onClick={first.run}>{label(first.text, false)}</Button>
    </div>
  );
}
