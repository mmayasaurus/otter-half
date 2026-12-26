// The one confirm surface for purchases (spec 3.7).
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { celebrate, floatText, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useConnection, useSession } from '@/core/sdk';
import { useWallet } from '@/core/services';
import { Button, PartnerGate, SegmentedControl, Sheet, cx, toast } from '@/core/ui';
import { ItemArt } from '../art/ItemArt';
import { SETS, getItem, itemName } from '../catalog';
import { affordable, buyTargets, shortBy } from '../logic/buyRules';
import { useAsks, useOwnership, usePearlMode } from '../store/hooks';
import { goods } from '../store/live';
import { S } from '../strings';
import type { BuyFor, BuyResult, BuySheetProps } from '../types';
import { GiftSheet } from './GiftSheet';
import { Plate, PriceTag, RarityDot } from './bits';
import { WishButton } from './WishButton';
import { useOpening } from './useOpening';

/** After this long a purchase that is still on its way no longer holds the sheet. */
const HOLD_SHEET = 8000;
type Phase = { is: 'ready' | 'working' | 'slow' | 'asked' } | { is: 'done'; result: BuyResult } | { is: 'wrap'; result: BuyResult; ownedIds: string[] };

export function BuySheet(props: BuySheetProps): ReactNode {
  // a fresh start for every opening and every item
  const n = useOpening(props.open);
  return <BuySheetBody key={`${props.itemId}#${props.variant ?? ''}#${n}`} {...props} />;
}

function BuySheetBody({ itemId, variant, open, onClose, onDone, allowFor, ctx }: BuySheetProps): ReactNode {
  const { partner } = useSession();
  const { online } = useConnection();
  const wallet = useWallet();
  const mode = usePearlMode();
  const { incoming, outgoing } = useAsks();
  const has = useOwnership(itemId, variant);
  const reduced = useReducedMotion();
  const def = getItem(itemId);
  const targets = buyTargets(def, true).filter((t) => def?.duo || !allowFor || allowFor.includes(t));
  const offered = partner ? targets : def?.duo ? [] : targets.filter((t) => t !== 'gift');
  const [picked, setPicked] = useState<BuyFor | null>(null);
  const [phase, setPhase] = useState<Phase>({ is: 'ready' });
  const tag = useRef<HTMLSpanElement>(null);
  const art = useRef<HTMLSpanElement>(null);
  const alive = useRef(true);
  const after = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; clearTimeout(after.current); };
  }, []);

  const who = partner?.name ?? S.partner;
  const target: BuyFor = picked && offered.includes(picked) ? picked : offered[0] ?? 'me';
  const pearls = def?.price?.pearls !== undefined;
  const kind = pearls ? 'pearls' : 'shells';
  const price = def?.price ?? {};
  const name = itemName(itemId, variant);
  const set = SETS.find((s) => s.id === def?.set);
  const oneEach = Boolean(def?.duo) || def?.kind === 'wearable' || def?.kind === 'blanket';
  const have = def?.duo ? has.copies > 0 : target === 'gift' ? has.theirs : target === 'raft' ? has.raft : has.mine;
  const blocked = have && oneEach && !(target === 'gift' && def?.kind !== 'wearable');
  const short = def ? shortBy(price, wallet) : 0;
  const same = (a: { itemId: string; variant?: string }): boolean => a.itemId === itemId && (a.variant ?? '') === (variant ?? '');
  const theirAsk = incoming.find(same);
  const asksFirst = pearls && mode === 'ask-first' && Boolean(partner);
  const waiting = outgoing.some((a) => same(a) && a.state === 'open');
  const busy = phase.is === 'working' || phase.is === 'slow';

  function finish(result: BuyResult): void {
    clearTimeout(after.current);
    onDone?.(result);
    onClose();
  }

  async function buy(): Promise<void> {
    setPhase({ is: 'working' });
    const slow = setTimeout(() => { if (alive.current) setPhase((p) => (p.is === 'working' ? { is: 'slow' } : p)); }, HOLD_SHEET);
    let result: BuyResult;
    try {
      result = theirAsk && asksFirst
        ? await goods.asks.answerAsk(theirAsk.id, 'yes', ctx)
        : await goods.purchases.purchase(itemId, { for: target, ...(variant ? { variant } : {}), ...(have ? { another: true } : {}), ...ctx });
    } catch (error) {
      goods.deps.report('purchase', error);
      sfx.play('error');
      toast(S.buy.error, { tone: 'warn' });
      if (alive.current) setPhase({ is: 'ready' });
      return;
    } finally {
      clearTimeout(slow);
    }
    if (!result.ok) {
      if (result.reason === 'needs-partner-ok') {
        if (result.askId) { sfx.play('pop'); haptics.light(); } else toast(S.buy.askFull);
        if (alive.current) setPhase({ is: result.askId ? 'asked' : 'ready' });
        return;
      }
      haptics.error();
      toast(result.reason === 'offline' ? S.buy.error : S.fail[result.reason], { tone: 'warn' });
      if (alive.current) setPhase({ is: 'ready' });
      return;
    }
    const done = result;
    sfx.play(pearls ? 'pearl' : 'coin');
    haptics.success();
    if (!alive.current) { toast(S.buy.done(name), { tone: 'good' }); return; }
    floatText(`-${price.pearls ?? price.shells ?? 0}`, tag.current);
    if (pearls) celebrate('pearls', { origin: art.current });
    if (target === 'gift') {
      setPhase({ is: 'wrap', result: done, ownedIds: done.owned.map((o) => o.id) });
      return;
    }
    setPhase({ is: 'done', result: done });
    after.current = setTimeout(() => finish(done), reduced ? 500 : 900);
  }

  if (!def) return null;
  const wrapping = phase.is === 'wrap';
  const line = (text: string, strong = false): ReactNode => <p className={cx('text-center text-sm', strong ? 'font-bold text-ink' : 'text-ink-2')}>{text}</p>;

  let footer: ReactNode;
  if (!def.price || targets.length === 0) footer = <Button block variant="secondary" onClick={onClose}>{S.buy.close}</Button>;
  else if (!partner && offered.length === 0) footer = null;
  else if (phase.is === 'asked' || (waiting && asksFirst && phase.is === 'ready' && !have)) {
    footer = <Button block variant="secondary" onClick={() => finish({ ok: false, reason: 'needs-partner-ok' })}>{S.buy.close}</Button>;
  } else if (blocked && !busy && phase.is === 'ready') {
    const canGift = target !== 'gift' && offered.includes('gift') && !has.theirs;
    footer = (
      <div className="flex flex-col gap-2">
        <Button block disabled>{S.buy.already}</Button>
        {canGift && <Button block variant="secondary" onClick={() => setPicked('gift')}>{S.buy.giftOne(who)}</Button>}
      </div>
    );
  } else if (phase.is === 'done') {
    footer = <Button block size="lg" onClick={() => finish(phase.result)}>{S.gift.done}</Button>;
  } else {
    const label = asksFirst ? (theirAsk ? S.buy.sayYes : S.buy.ask(who)) : target === 'gift' ? S.buy.gift : have ? S.buy.another : S.buy.primary;
    const cannotPay = short > 0 && !(asksFirst && !theirAsk);
    footer = (
      <div className="flex items-center gap-2">
        <Button className="flex-1" size="lg" loading={busy} disabled={!online || cannotPay} onClick={() => { void buy(); }}>{label}</Button>
        <WishButton itemId={itemId} />
      </div>
    );
  }

  let status: ReactNode = null;
  if (!def.price) status = line(S.buy.notSold);
  else if (phase.is === 'done') status = line(S.buy.done(name), true);
  else if (phase.is === 'slow') status = line(S.buy.slow);
  else if (phase.is === 'asked' || (waiting && asksFirst && !have)) status = line(S.buy.asked, true);
  else if (blocked) status = target === 'gift' ? line(S.buy.partnerHas(who)) : null;
  else if (!online) status = line(pearls ? S.buy.offlinePearls : S.buy.offline);
  else if (theirAsk && asksFirst) status = line(S.buy.theyAsked(who), true);
  else if (short > 0) status = line(S.buy.short(short, kind));
  else status = line(S.buy.leaves(S.price[kind](wallet[kind] - (price[kind] ?? 0))));

  return (
    <>
      <Sheet open={open && !wrapping} onClose={onClose} label={name} dismissible={phase.is !== 'working'} footer={footer}>
        <div className="flex flex-col items-center gap-3 pt-1">
          <Plate className="relative w-full py-5">
            {phase.is === 'done' && !reduced && (
              // it hops off home; its imprint keeps the plate from standing empty
              <span className="gk-fade absolute inset-0 flex items-center justify-center" aria-hidden="true">
                <span className="opacity-20 grayscale"><ItemArt itemId={itemId} size={148} decorative {...(variant ? { variant } : {})} /></span>
              </span>
            )}
            <span ref={art} className={cx('relative inline-flex', phase.is === 'done' && !reduced ? 'gk-hop' : 'gk-pop')}>
              <ItemArt itemId={itemId} size={148} animate {...(variant ? { variant } : {})} />
            </span>
          </Plate>
          <div className="flex flex-col items-center gap-1.5 text-center">
            <h2 className="text-2xl leading-tight">{name}</h2>
            <span className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <RarityDot rarity={def.rarity} label size={14} />
              {set && <span className="text-sm text-ink-2">{S.buy.set(set.name)}</span>}
              {def.duo && <span className="rounded-pill bg-pearl-soft px-2 py-0.5 text-xs font-bold text-ink">{S.buy.duo}</span>}
            </span>
            <p className="max-w-[34ch] text-ink-2">{def.blurb}</p>
          </div>
          {def.price && <span ref={tag} className="text-lg"><PriceTag price={def.price} affordable={affordable(def.price, wallet)} /></span>}
          {offered.length > 1 && phase.is !== 'done' && (
            <SegmentedControl<BuyFor> label={S.buy.forLabel} value={target} onChange={setPicked}
              options={offered.map((t) => ({ value: t, label: t === 'me' ? S.buy.forMe : t === 'raft' ? S.buy.forRaft : offered.length > 2 ? S.buy.forGiftShort(who) : S.buy.forGift(who), disabled: busy }))} />
          )}
          {have && !oneEach && phase.is === 'ready' && line(target === 'gift' ? S.buy.partnerHas(who) : S.buy.haveOne)}
          {!partner && offered.length === 0 && targets.length > 0
            ? <PartnerGate compact title={S.buy.bothOfYou} body={S.buy.gateBody} />
            : <div className="min-h-6" role="status">{status}</div>}
        </div>
      </Sheet>
      {wrapping && (
        <GiftSheet open={open} preset={phase.ownedIds} onClose={() => finish(phase.result)} {...(ctx ? { ctx } : {})} />
      )}
    </>
  );
}
