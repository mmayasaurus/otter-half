// Putting a parcel together (spec 3.7, 4.7).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { go } from '@/core/nav';
import { now, useConnection, useSession } from '@/core/sdk';
import { Button, EmptyState, PartnerGate, SegmentedControl, Sheet, Stack, TextArea, TextField, cx, toast } from '@/core/ui';
import { Otter, equip } from '@/kits/pet-otter-kit';
import { ItemArt } from '../art/ItemArt';
import { DEFAULT_WRAP, findItems, getItem, itemName } from '../catalog';
import { DAY_MS, MAX_GIFT_ITEMS, MAX_NOTE, MINUTE } from '../logic/docs';
import { useGiftsLeft, useWrappable } from '../store/hooks';
import type { Wrappable } from '../store/hooks';
import { goods } from '../store/live';
import { S } from '../strings';
import type { Deliver, Gift, GiftSheetProps, GoodsErrorCode, ItemId } from '../types';
import { Parcel } from './Parcel';
import { useOpening } from './useOpening';

type When = 'now' | 'timed' | 'rainy';
const pad = (n: number): string => String(n).padStart(2, '0');
/** What a datetime-local field speaks: this phone's own clock. */
export function localStamp(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function tomorrowMorning(ts: number): string {
  const d = new Date(ts);
  return localStamp(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9).getTime());
}

export function GiftSheet(props: GiftSheetProps): ReactNode {
  return <GiftSheetBody key={useOpening(props.open)} {...props} />;
}

function GiftSheetBody({ open, onClose, preset, onSent, ref, giftRef, ctx }: GiftSheetProps): ReactNode {
  const { me, partner } = useSession();
  const { online } = useConnection();
  const things = useWrappable();
  const left = useGiftsLeft();
  const wraps = useMemo(() => findItems({ kind: 'wrap' }), []);
  const [picked, setPicked] = useState<string[]>(preset ?? []);
  const [wrap, setWrap] = useState<ItemId>(DEFAULT_WRAP);
  const [note, setNote] = useState('');
  const [when, setWhen] = useState<When>('now');
  const [stamp, setStamp] = useState(() => tomorrowMorning(now()));
  const [timeError, setTimeError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ gift: Gift; itemIds: { itemId: ItemId; variant?: string }[]; online: boolean } | null>(null);

  // the time and its hint open below the fold, and so would a word about a wrong time
  const reduced = useReducedMotion();
  const whenRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (when !== 'now' || timeError) whenRef.current?.scrollIntoView({ block: 'end', behavior: reduced ? 'auto' : 'smooth' });
  }, [when, timeError, reduced]);

  const who = partner?.name ?? S.partner;
  const title = S.gift.title(partner?.name ?? null);
  const chosen = things.filter((t) => picked.includes(t.item.id));
  const full = chosen.length >= MAX_GIFT_ITEMS;
  // a preset thing comes first, so it is in view
  const shown = useMemo(() => {
    const first = new Set(preset ?? []);
    return [...things.filter((t) => first.has(t.item.id)), ...things.filter((t) => !first.has(t.item.id))];
  }, [things, preset]);

  async function send(): Promise<void> {
    if (!partner || chosen.length === 0) return;
    let deliver: Deliver = when === 'rainy' ? 'rainy-day' : 'now';
    if (when === 'timed') {
      const at = new Date(stamp).getTime();
      if (!Number.isFinite(at) || at < now() + 2 * MINUTE || at > now() + 366 * DAY_MS) { setTimeError(S.gift.error['bad-time']); return; }
      deliver = { at };
    }
    setBusy(true);
    try {
      for (const t of chosen) {
        const slot = t.worn ? getItem(t.item.itemId)?.wearable?.slot : undefined;
        if (slot) await equip(slot, null);
      }
      const stored = ref ?? giftRef;
      const gift = await goods.gifts.sendGift({
        to: partner.id, ownedIds: chosen.map((t) => t.item.id), wrap, deliver, ...(note.trim() ? { note } : {}), ...(stored ? { ref: stored } : {}),
      }, ctx);
      sfx.play('whoosh');
      haptics.success();
      setSent({ gift, online, itemIds: chosen.map((t) => ({ itemId: t.item.itemId, ...(t.item.variant ? { variant: t.item.variant } : {}) })) });
      onSent?.(gift);
    } catch (error) {
      const code = error instanceof Error && error.name === 'GoodsError' ? (error as Error & { code: GoodsErrorCode }).code : null;
      if (!code) goods.deps.report('gift', error);
      sfx.play('error');
      if (code === 'bad-time') setTimeError(S.gift.error['bad-time']);
      else toast(code ? S.gift.error[code] : S.gift.failed, { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  }

  const footer = sent ? <Button block onClick={onClose}>{S.gift.done}</Button>
    : partner && things.length > 0 ? (
      <Stack gap={2}>
        <Button block size="lg" loading={busy} disabled={chosen.length === 0 || left === 0} onClick={() => { void send(); }}>{S.gift.send}</Button>
        <p className="text-center text-sm text-ink-2" role="status">{online || left === 0 ? S.gift.left(left) : S.gift.offline}</p>
      </Stack>
    ) : undefined;

  return (
    <Sheet open={open} onClose={onClose} title={sent ? undefined : title} {...(sent ? { label: title } : {})} dismissible={!busy} footer={footer}>
      {sent ? <SentLine sent={sent} who={who} meId={me?.id} /> : (
        <PartnerGate title={S.gift.alone} body={S.gift.aloneBody}>
          {things.length === 0 ? (
            <EmptyState compact icon="🧺" title={S.gift.empty} body={S.gift.emptyBody}
              action={ctx?.link ? <Button variant="secondary" onClick={() => { onClose(); go(ctx.link as string); }}>{S.gift.toMarket}</Button> : undefined} />
          ) : (
            <Stack gap={5}>
              <Things things={shown} picked={picked} full={full} onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))} />
              {chosen.filter((t) => t.worn).map((t) => <p key={t.item.id} className="-mt-2 text-sm text-ink-2">{S.gift.worn}</p>)}
              {chosen.filter((t) => t.stash).map((t) => (
                <p key={t.item.id} className="-mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-2">
                  <span>{S.gift.boughtLine(itemName(t.item.itemId, t.item.variant))}</span>
                  <Button className="-mx-3" size="sm" variant="ghost" onClick={() => {
                    setPicked((p) => p.filter((x) => x !== t.item.id));
                    goods.gifts.unstash(t.item.id).catch((e: unknown) => goods.deps.report('keep it', e));
                  }}>{S.gift.keepIt}</Button>
                </p>
              ))}
              <div role="radiogroup" aria-label={S.gift.wrap}>
                <p className="mb-2 font-bold">{S.gift.wrap}</p>
                <div className="grid grid-cols-6 gap-1.5">
                  {wraps.map((w) => (
                    <button key={w.id} type="button" role="radio" aria-checked={wrap === w.id} aria-label={w.name} onClick={() => { setWrap(w.id); sfx.play('tap'); }}
                      className={cx('flex min-h-12 items-center justify-center rounded-control border-2 bg-surface-2 py-1 focus-visible:outline-3 focus-visible:outline-tone', wrap === w.id ? 'border-tone' : 'border-transparent')}>
                      <Parcel wrap={w.id} size={40} />
                    </button>
                  ))}
                </div>
              </div>
              <TextArea label={S.gift.note} optional placeholder={S.gift.notePlaceholder} value={note} onChange={setNote} maxLength={MAX_NOTE} showCount minRows={2} />
              <div ref={whenRef} className="flex scroll-mb-5 flex-col gap-2">
                <p className="font-bold">{S.gift.when}</p>
                <SegmentedControl<When> label={S.gift.when} value={when} onChange={setWhen}
                  options={[{ value: 'now', label: S.gift.now }, { value: 'timed', label: S.gift.timed }, { value: 'rainy', label: S.gift.rainy }]} />
                {when === 'timed' && (
                  <TextField label={S.gift.whenField} type="datetime-local" value={stamp} min={localStamp(now() + 2 * MINUTE)} max={localStamp(now() + 365 * DAY_MS)}
                    onChange={(v) => { setStamp(v); setTimeError(''); }} hint={S.gift.timedHint(who)} {...(timeError ? { error: timeError } : {})} />
                )}
                {when === 'rainy' && <p className="rounded-control bg-surface-2 p-3 text-sm text-ink-2">{S.gift.rainyHint(who)}</p>}
              </div>
            </Stack>
          )}
        </PartnerGate>
      )}
    </Sheet>
  );
}

function Things({ things, picked, full, onToggle }: { things: Wrappable[]; picked: string[]; full: boolean; onToggle(id: string): void }): ReactNode {
  return (
    <div role="group" aria-label={S.gift.items}>
      <p className="mb-2 flex items-baseline justify-between gap-2"><span className="font-bold">{S.gift.items}</span><span className="text-sm text-ink-2">{full ? S.gift.three : S.gift.itemsHint}</span></p>
      <div className="-mx-1 grid max-h-64 grid-cols-3 gap-2 overflow-y-auto p-1">
        {things.map(({ item, stash }) => {
          const on = picked.includes(item.id);
          return (
            <button key={item.id} type="button" aria-pressed={on} disabled={full && !on} onClick={() => { onToggle(item.id); sfx.play('tap'); haptics.tap(); }}
              className={cx('relative flex min-w-0 flex-col items-center gap-1 rounded-control border-2 bg-surface-2 p-2 disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-tone', on ? 'border-tone' : 'border-transparent')}>
              <ItemArt itemId={item.itemId} size={56} decorative {...(item.variant ? { variant: item.variant } : {})} {...(item.meta ? { meta: item.meta } : {})} />
              <span className="text-xs leading-tight font-bold [overflow-wrap:anywhere]">{itemName(item.itemId, item.variant, item.meta)}</span>
              {stash && <span className="text-[11px] leading-tight text-ink-2">{S.gift.boughtToGive}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SentLine({ sent, who, meId }: { sent: { gift: Gift; itemIds: { itemId: ItemId; variant?: string }[]; online: boolean }; who: string; meId?: string | undefined }): ReactNode {
  const reduced = useReducedMotion();
  const [wrapped, setWrapped] = useState(reduced);
  useEffect(() => {
    if (wrapped) return undefined;
    const t = setTimeout(() => setWrapped(true), 420);
    return () => clearTimeout(t);
  }, [wrapped]);
  const { deliver, wrap } = sent.gift;
  const text = deliver === 'now' ? S.gift.sentNow(who) : deliver === 'rainy-day' ? S.gift.sentRainy : S.gift.sentTimed(deliver.at, now());
  return (
    <div className="flex flex-col items-center gap-2 pt-3 pb-2 text-center">
      <div className="relative flex h-36 w-full items-end justify-center gap-1">
        {meId && <Otter memberId={meId} pose="carry" face="cheeky" size={132} />}
        <span className="relative">
          {!wrapped && (
            <span className="absolute -top-14 left-1/2 flex -translate-x-1/2 gap-1">
              {sent.itemIds.map((i, n) => <span key={n} className="gk-shrink"><ItemArt itemId={i.itemId} size={44} decorative {...(i.variant ? { variant: i.variant } : {})} /></span>)}
            </span>
          )}
          <Parcel wrap={wrap} size={84} open={!wrapped} className={wrapped && !reduced ? 'gk-drawing' : ''} />
        </span>
      </div>
      <p className="font-display text-xl" role="status">{text}</p>
      {!sent.online && <p className="text-sm text-ink-2">{S.gift.offline}</p>}
    </div>
  );
}
