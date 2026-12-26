// A thing, a line, a wrap and a moment: a parcel in under a minute (spec 3.5).
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { floatText, haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, Card, PartnerGate, Screen, SegmentedControl, Skeleton, TextArea, TextField, cx, toast } from '@/core/ui';
import { useCoveSettings } from '@/kits/pet-cove-kit';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { DEFAULT_WRAP, ItemArt, findItems, getItem, giftsLeftToday, itemName } from '@/kits/pet-goods-kit';
import type { ItemDef, ItemId } from '@/kits/pet-goods-kit';
import { PricedLabel, UnknownItem, WalletPill } from '../components/bits';
import { KeeperSays } from '../components/Keeper';
import { WrapAnimation } from '../components/WrapAnimation';
import { COPY, sentLine } from '../content/copy';
import { REACTIONS } from '../content/lines';
import type { Market } from '../hooks/useMarket';
import { withQuery } from '../logic/query';
import { wrapGift } from '../hooks/wrap';
import { actionsFor, availability, partnerHasIt, purchasable } from '../logic/availability';
import { DAY_MS, GIFT_AT_MAX_DAYS, GIFT_AT_MIN_MIN, MINUTE_MS, NOTE_MAX } from '../logic/constants';
import { cleanNote, clipNote, noteLength, validateDeliverAt } from '../logic/gift';
import { pickReaction } from '../logic/lines';
import type { DeliverChoice } from '../logic/types';
import { VariantChips, useVariant } from './ItemSheet';

type When = 'now' | 'at' | 'rainy-day';
type Phase = 'compose' | 'paying' | 'wrapping' | 'sent';

const WRAPS = findItems({ kind: 'wrap' });
const two = (n: number): string => String(n).padStart(2, '0');
/** What a datetime-local field speaks: the wall clock of this phone, to the minute. */
const toField = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
};
const tomorrowAtEight = (): string => {
  const d = new Date(now());
  return toField(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 8).getTime());
};

export function GiftComposer({ m, itemId }: { m: Market; itemId: ItemId }): ReactNode {
  const def = getItem(itemId);
  if (!def) return <UnknownItem />;
  if (!m.partner) {
    return <Screen title={COPY.gift.title} actions={<WalletPill />}><PartnerGate title={COPY.wishes.gate} /></Screen>;
  }
  if (!m.ready || !m.dayRead) return <Screen title={COPY.gift.title} actions={<WalletPill />}><Skeleton variant="card" height={180} /></Screen>;
  return <Composer m={m} def={def} partner={m.partner} />;
}

function Composer({ m, def, partner }: { m: Market; def: ItemDef; partner: Member }): ReactNode {
  const nav = useNav();
  const { ctx } = m;
  const today = useToday();
  const variant = useVariant(def);
  const [{ quietCalls }] = useCoveSettings();
  const acts = actionsFor(def, variant, ctx);
  const has = partnerHasIt(def, variant, ctx);
  const [note, setNote] = useState('');
  const [wrap, setWrap] = useState<ItemId>(DEFAULT_WRAP);
  const [when, setWhen] = useState<When>('now');
  const [at, setAt] = useState(tomorrowAtEight);
  const [phase, setPhase] = useState<Phase>('compose');
  const [sent, setSent] = useState<DeliverChoice>('now');
  const [, recheck] = useState(0);
  const [ribbon, setRibbon] = useState(() => giftsLeftToday() > 0);
  const price = useRef<HTMLDivElement>(null);

  // Checked once on the way in: the thing may stop being "kept" the moment it is wrapped.
  const toItem = (): void => nav.go(withQuery(`/item/${def.id}`, { variant }), { replace: true });
  const [welcome] = useState(() => purchasable(availability(def, ctx)) && (acts.gift === 'yes' || (has && def.kind === 'wearable')));
  const turnedAway = useRef(false);
  useEffect(() => {
    if (welcome || turnedAway.current) return;
    turnedAway.current = true;
    toItem();
  });

  const atMs = new Date(at).getTime();
  const time = when === 'at' ? validateDeliverAt(atMs, now()) : 'ok';
  const deliver: DeliverChoice = when === 'at' ? { at: atMs } : when;
  const length = noteLength(note);
  const wearableTaken = has && def.kind === 'wearable';
  const cannot = !ribbon || wearableTaken || acts.gift === 'no' || acts.blocked !== undefined || time !== 'ok';

  const send = async (): Promise<void> => {
    if (when === 'at' && validateDeliverAt(atMs, now()) !== 'ok') { recheck((n) => n + 1); return; }
    setPhase('paying');
    const line = cleanNote(note);
    const outcome = await wrapGift({
      itemId: def.id, wrap, deliver, partnerId: partner.id, partnerWishes: ctx.partnerWishes, ...(variant ? { variant } : {}), ...(line ? { note: line } : {}),
    });
    if (outcome === 'sent') {
      sfx.play('coin');
      haptics.success();
      floatText(`-${acts.price}`, price.current);
      setSent(deliver);
      setPhase('wrapping');
      return;
    }
    if (outcome === 'not-for-sale' || outcome === 'unpaired' || outcome === 'needs-partner-ok') { toItem(); return; }
    if (outcome === 'undone') { toast(COPY.gift.undone, { tone: 'warn', key: 'pet-market:undone' }); nav.go('/wishes?who=partner', { replace: true }); return; }
    if (outcome === 'ribbon') setRibbon(false);
    else {
      haptics.error();
      toast(outcome === 'error' ? COPY.failed : outcome === 'offline' ? COPY.offlineBuy : outcome === 'owned' ? COPY.gift.hasWearable(partner.name) : COPY.short(acts.short ?? 0, 'shells'), { tone: 'warn' });
    }
    setPhase('compose');
  };

  if (!welcome) return <Screen title={COPY.gift.title} />;
  if (phase === 'wrapping') {
    return (
      <Screen title={COPY.gift.title} back={false}>
        <WrapAnimation itemId={def.id} wrap={wrap} partnerId={partner.id} quiet={quietCalls} onDone={() => setPhase('sent')} {...(variant ? { variant } : {})} />
      </Screen>
    );
  }
  if (phase === 'sent') {
    const line = pickReaction(REACTIONS, { when: 'wrapped', day: today, item: { id: def.id, name: def.name, wearable: def.kind === 'wearable' }, partnerName: partner.name });
    return (
      <Screen title={COPY.gift.title} back={() => nav.go('/', { replace: true })} footer={<Button block onClick={() => nav.go('/', { replace: true })}>{COPY.back}</Button>}>
        <div className="tm-fade flex min-h-[55dvh] flex-col items-center justify-center gap-5 text-center">
          <OtterAvatar memberId={partner.id} size={72} />
          <ItemArt itemId={wrap} size={120} decorative />
          <h2 role="status" className="font-display text-2xl text-ink">{sentLine(sent)}</h2>
          {line && <div className="w-full max-w-sm text-left"><KeeperSays keeper={line.keeper} text={line.text} size={60} wearing={def.kind === 'wearable' ? [def.id] : []} /></div>}
        </div>
      </Screen>
    );
  }

  const why = wearableTaken ? null : !ribbon ? COPY.gift.ribbon : acts.blocked === 'offline' ? COPY.offlineBuy : acts.blocked === 'funds' ? COPY.short(acts.short ?? 0, acts.currency) : null;
  return (
    <Screen title={COPY.gift.title} actions={<WalletPill />} footer={(
      <div ref={price} className="flex flex-col gap-2">
        <p className="text-center text-sm text-ink-2" {...(why ? { 'data-testid': 'why' } : {})}>{why ?? COPY.gift.secret}</p>
        <Button block loading={phase === 'paying'} disabled={cannot} onClick={() => { void send(); }}><PricedLabel text={COPY.gift.send} price={acts.price} currency={acts.currency} /></Button>
      </div>
    )}>
      <div className="flex flex-col gap-5">
        <Card className="flex items-center justify-center gap-5">
          <span className="relative inline-flex shrink-0">
            <span className="absolute -top-3 -right-5 rotate-12"><ItemArt itemId={def.id} size={56} {...(variant ? { variant } : {})} /></span>
            <span className="relative"><ItemArt itemId={wrap} size={112} decorative /></span>
          </span>
          <span className="ml-2 flex min-w-0 flex-col gap-2">
            <span className="flex items-center gap-2 font-display text-lg text-ink"><OtterAvatar memberId={partner.id} size={32} />{COPY.gift.for(partner.name)}</span>
            <span className="text-sm text-ink-2">{itemName(def.id, variant)}</span>
          </span>
        </Card>
        {has && (
          <p className="rounded-card bg-warn-soft px-4 py-3 text-sm text-ink">
            {wearableTaken ? `${COPY.gift.hasWearable(partner.name)}${def.variants?.length ? ` ${COPY.gift.otherColour}` : ''}` : COPY.gift.hasDecor(partner.name)}
          </p>
        )}
        <VariantChips def={def} value={variant} onChange={(v) => nav.go(withQuery(`/gift/${def.id}`, { variant: v }), { replace: true })} />
        <div>
          <TextArea label={COPY.gift.note} value={note} onChange={(v) => setNote(clipNote(v))} minRows={2} hint={<span className="block text-right tabular-nums">{length} / {NOTE_MAX}</span>} />
          <span className="sr-only" role="status">{length >= 120 && (length < 125 || length === NOTE_MAX) ? COPY.gift.noteLeft(length === NOTE_MAX ? 0 : 20) : ''}</span>
        </div>
        <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="mb-2 p-0 font-bold text-ink">{COPY.gift.wrap}</legend>
          <div className="@container -mx-4">
            {/* one row to swipe; with large text (rem grows, the phone does not) it wraps */}
            <div className="flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-2 @max-[16rem]:flex-wrap">
              {WRAPS.map((w) => (
                <button key={w.id} type="button" aria-pressed={wrap === w.id} onClick={() => { sfx.play('flip'); setWrap(w.id); }}
                  className={cx('flex w-[5.25rem] shrink-0 snap-start flex-col items-center gap-1 rounded-card border-2 bg-surface p-2 text-center text-xs text-ink transition-transform ease-squish active:scale-95 focus-visible:outline-3 focus-visible:outline-tone', wrap === w.id ? 'border-tone font-bold' : 'border-line')}>
                  <ItemArt itemId={w.id} size={56} decorative />{w.name}
                </button>
              ))}
            </div>
          </div>
        </fieldset>
        <div className="flex flex-col gap-3">
          <p className="font-bold text-ink">{COPY.gift.delivery}</p>
          <SegmentedControl<When> label={COPY.gift.delivery} value={when} onChange={setWhen}
            options={[{ value: 'now', label: COPY.gift.now }, { value: 'at', label: COPY.gift.at }, { value: 'rainy-day', label: COPY.gift.rainy }]} />
          {when === 'at' && (
            <TextField label={COPY.gift.arrives} type="datetime-local" value={at} onChange={setAt} min={toField(now() + (GIFT_AT_MIN_MIN + 1) * MINUTE_MS)} max={toField(now() + GIFT_AT_MAX_DAYS * DAY_MS)}
              {...(time === 'ok' ? { hint: COPY.gift.atHelp } : { error: time === 'early' ? COPY.gift.early : COPY.gift.late })} />
          )}
          {when !== 'at' && <p className="px-1 text-sm text-ink-2">{when === 'now' ? COPY.gift.nowHelp(partner.name) : COPY.gift.rainyHelp}</p>}
        </div>
      </div>
    </Screen>
  );
}
