// Untying a parcel (spec 3.7, 8). A tap is enough; holding it for a moment does it slowly.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useMembers } from '@/core/sdk';
import { Button, Sheet, cx, toast } from '@/core/ui';
import { OtterAvatar, playOtterCall } from '@/kits/pet-otter-kit';
import type { OtterCall } from '@/kits/pet-otter-kit';
import { unwrapNotes } from '../art/sound';
import { ItemArt } from '../art/ItemArt';
import { getItem, itemName } from '../catalog';
import { useGift } from '../store/hooks';
import { goods } from '../store/live';
import { S } from '../strings';
import type { GiftRevealProps, OwnedItem, ThanksKind } from '../types';
import { Parcel } from './Parcel';
import { Plate } from './bits';
import { useOpening } from './useOpening';

const HOLD_MS = 600;
const THANKS: { kind: ThanksKind; icon: string; call: OtterCall }[] = [
  { kind: 'paw-squeeze', icon: '🐾', call: 'purr' }, { kind: 'nose-boop', icon: '👃', call: 'squeak' },
  { kind: 'happy-spin', icon: '🌀', call: 'chuckle' }, { kind: 'shell-clink', icon: '🐚', call: 'chirp' },
];

export function GiftReveal(props: GiftRevealProps): ReactNode {
  const n = useOpening(props.open);
  return <Reveal key={`${props.giftId}#${n}`} {...props} />;
}

function Reveal({ giftId, open, onClose, onUse }: GiftRevealProps): ReactNode {
  const { gift, trigger, items } = useGift(giftId);
  const members = useMembers();
  const reduced = useReducedMotion();
  const [stage, setStage] = useState<'tied' | 'loosening' | 'open'>('tied');
  const [slow, setSlow] = useState(false);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const step = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  useEffect(() => () => { clearTimeout(hold.current); clearTimeout(step.current); }, []);

  const from = members.find((m) => m.id === gift?.from);
  const name = from?.name ?? S.partner;
  const rainy = trigger === 'rainy';
  const kept = gift?.deliver === 'rainy-day' && !rainy;
  const isOpen = stage === 'open' || (stage === 'tied' && gift?.state === 'opened');
  const canOpen = gift?.state === 'in-pocket';

  function untie(slowly: boolean): void {
    if (stage !== 'tied' || !canOpen) return;
    setSlow(slowly);
    setStage('loosening');
    haptics.light();
    if (!rainy) unwrapNotes();
    const wait = reduced ? 0 : slowly || rainy ? 1400 : 460;
    step.current = setTimeout(() => {
      goods.gifts.openGift(giftId).then((got) => {
        setStage('open');
        if (rainy) { playOtterCall('purr', { volume: 0.5 }); return; }
        got.forEach((_, i) => sfx.play('flip', { delay: i * 0.12, pitch: 1 + i * 0.12 }));
        sfx.play('success', { delay: got.length * 0.12 + 0.1 });
        if (got.some((o) => ['rare', 'treasure'].includes(getItem(o.itemId)?.rarity ?? ''))) celebrate('stars');
      }).catch((error: unknown) => {
        goods.deps.report('opening a parcel', error);
        setStage('tied');
        toast(S.gift.error['not-in-pocket'], { tone: 'warn' });
      });
    }, wait);
  }

  function thank(kind: ThanksKind, call: OtterCall): void {
    playOtterCall(call);
    haptics.light();
    goods.gifts.thankGift(giftId, kind).then(() => toast(S.reveal.thanked(S.thanks[kind]), { tone: 'good' }))
      .catch((error: unknown) => {
        goods.deps.report('thank-you', error);
        toast(S.reveal.thankFailed, { tone: 'warn' });
      });
  }

  const appear = reduced ? 'gk-fade' : rainy ? 'gk-fade-slow' : 'gk-fan';
  const heading = isOpen || !rainy ? S.reveal.from(name) : S.reveal.rainyTitle;
  const footer = !gift || gift.state === 'wrapped' || gift.state === 'sent' ? undefined
    : isOpen ? <Button block onClick={onClose}>{S.reveal.done}</Button>
      : (
        <div className="flex flex-col gap-2">
          <Button block size="lg" loading={stage === 'loosening'} onClick={() => untie(false)}>{S.reveal.open}</Button>
          {rainy && <Button block variant="ghost" disabled={stage !== 'tied'} onClick={onClose}>{S.reveal.later}</Button>}
        </div>
      );

  return (
    <Sheet open={open} onClose={onClose} label={heading} dismissible={stage !== 'loosening'} footer={footer}>
      <div className="flex flex-col items-center gap-4 pt-2 text-center">
        <h2 className="text-2xl leading-tight">{heading}</h2>
        {!isOpen && (
          <>
            <button type="button" aria-label={S.reveal.open} disabled={!canOpen || stage !== 'tied'}
              onPointerDown={() => { held.current = false; hold.current = setTimeout(() => { held.current = true; untie(true); }, HOLD_MS); }}
              onPointerUp={() => clearTimeout(hold.current)} onPointerLeave={() => clearTimeout(hold.current)} onPointerCancel={() => clearTimeout(hold.current)}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => { if (!held.current) untie(false); }}
              className="touch-manipulation rounded-card p-3 select-none focus-visible:outline-3 focus-visible:outline-tone">
              <span className={cx('inline-flex', !reduced && (stage === 'loosening' ? 'gk-loosen' : rainy ? 'gk-bob-slow' : 'gk-wobble'))} data-slow={slow || rainy}>
                <Parcel wrap={gift?.wrap ?? ''} size={168} />
              </span>
            </button>
            <p className="max-w-[32ch] text-sm text-ink-2">{rainy ? S.reveal.rainyBody : kept ? S.reveal.kept : S.reveal.hold}</p>
          </>
        )}
        {isOpen && gift && (
          <>
            {items.length === 0 && !gift.note && <p className="text-ink-2">{S.reveal.gone}</p>}
            <ul className="m-0 flex w-full list-none flex-wrap justify-center gap-3 p-0">
              {items.map((o, i) => (
                <li key={o.id} className={cx('flex flex-col items-center gap-1.5', items.length > 2 ? 'w-28' : 'w-36', appear)} style={{ animationDelay: `${i * 120}ms` }}>
                  <Plate className="w-full py-3"><ItemArt itemId={o.itemId} size={80} animate decorative {...(o.variant ? { variant: o.variant } : {})} {...(o.meta ? { meta: o.meta } : {})} /></Plate>
                  <span className="text-sm leading-tight font-bold [overflow-wrap:anywhere]">{itemName(o.itemId, o.variant, o.meta)}</span>
                  {onUse && o.owner === gift.to && <Button className="w-full !px-1 whitespace-nowrap" size="sm" variant="secondary" onClick={() => onUse(o)}>{useLabel(o)}</Button>}
                </li>
              ))}
            </ul>
            {gift.note && (
              <figure className={cx('m-0 flex w-full items-start gap-3 rounded-card bg-surface-2 p-3 text-left', reduced ? 'gk-fade' : 'gk-fade-slow')}>
                {from && <OtterAvatar memberId={from.id} size={40} />}
                <div className="min-w-0 flex-1">
                  <figcaption className="text-sm text-ink-2">{S.reveal.noteFrom(name)}</figcaption>
                  <blockquote className="m-0 font-display text-lg leading-snug whitespace-pre-wrap [overflow-wrap:anywhere]">{gift.note}</blockquote>
                </div>
              </figure>
            )}
            <div className="w-full">
              <p className="mb-2 text-sm text-ink-2">{gift.thanked ? S.reveal.thanked(S.thanks[gift.thanked]) : S.reveal.thanks(name)}</p>
              {!gift.thanked && (
                <div className="grid grid-cols-4 gap-2">
                  {THANKS.map((t) => (
                    <button key={t.kind} type="button" onClick={() => thank(t.kind, t.call)}
                      className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-control bg-surface-2 px-1 py-2 text-xs leading-tight font-bold transition-transform ease-squish active:scale-95 focus-visible:outline-3 focus-visible:outline-tone">
                      <span className="text-xl" aria-hidden="true">{t.icon}</span>{S.thanks[t.kind]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}

const useLabel = (o: OwnedItem): string => (getItem(o.itemId)?.kind === 'wearable' ? S.reveal.wear : S.reveal.place);
