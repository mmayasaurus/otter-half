// Opening a paper parcel (spec 3.4). A tap is enough; holding does it slowly. The opening is recorded when the tie
// comes loose, so closing the sheet at any point keeps the paper.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useDoc, useMe } from '@/core/sdk';
import type { Doc, Member } from '@/core/sdk';
import { Button, Sheet, cx, formatDay, toast } from '@/core/ui';
import { ItemArt } from '@/kits/pet-goods-kit';
import { OtterAvatar, playOtterCall, useMyOtter } from '@/kits/pet-otter-kit';
import { openPaper, thankPaper } from '../act/paper';
import { S } from '../content/strings';
import { C } from '../data';
import { keptId, slipText, triggerOf } from '../logic/parcels';
import type { KeptDoc, OpenedDoc, OtterCall, ParcelDoc, ThanksKind } from '../types';
import { cashIn } from './cashIn';
import { Ticket } from './Ticket';

const HOLD_MS = 600;
const THANKS: { kind: ThanksKind; call: OtterCall }[] = [
  { kind: 'paw-squeeze', call: 'purr' }, { kind: 'nose-boop', call: 'squeak' }, { kind: 'happy-spin', call: 'chuckle' }, { kind: 'shell-clink', call: 'chirp' },
];

export function PaperReveal({ parcel, giver, open, onClose }: { parcel: Doc<ParcelDoc>; giver: Member | null; open: boolean; onClose(): void }): ReactNode {
  const me = useMe();
  const reduced = useReducedMotion();
  const otterName = useMyOtter()?.name ?? S.anOtter;
  const record = useDoc<OpenedDoc>(C.opened, parcel.id).data;
  const kept = useDoc<KeptDoc>(C.kept, keptId(parcel.id, 0)).data;
  const [stage, setStage] = useState<'tied' | 'loosening' | 'open'>('tied');
  const [slow, setSlow] = useState(false);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const step = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  useEffect(() => () => { clearTimeout(hold.current); clearTimeout(step.current); }, []);

  const name = giver?.name ?? S.aPartner;
  const rainy = triggerOf(parcel.data, record) === 'rainy';
  const slip = parcel.data.slips[0];
  const coupon = slip?.k === 'coupon';
  const isOpen = stage === 'open';

  const untie = (slowly: boolean): void => {
    if (stage !== 'tied') return;
    setSlow(slowly);
    setStage('loosening');
    haptics.light();
    openPaper(parcel, me.id).catch((e: unknown) => console.warn('pet-pockets: opening', e));
    step.current = setTimeout(() => {
      setStage('open');
      if (rainy) { playOtterCall('purr', { volume: 0.4 }); return; }
      sfx.play('flip');
      sfx.play('success', { delay: 0.16, volume: 0.35 });
    }, reduced ? 0 : slowly || rainy ? 1400 : 460);
  };
  const thank = (kind: ThanksKind, call: OtterCall): void => {
    haptics.light();
    playOtterCall(call, { memberId: me.id });
    thankPaper(parcel, kind, otterName)
      .then((sent) => { if (sent) toast(S.open.thanked(S.thanks[kind].label), { tone: 'good' }); })
      .catch((e: unknown) => console.warn('pet-pockets: thank-you', e));
  };

  return (
    <Sheet open={open} onClose={onClose} size="full" label={S.open.label(name)}
      footer={isOpen
        ? (
          <div className="flex flex-col gap-2">
            {coupon && kept && kept.cashedAt === undefined && <Button block variant="secondary" onClick={() => { cashIn(keptId(parcel.id, 0), me.name, name).catch((e: unknown) => console.warn('pet-pockets: cashing in', e)); }}>{S.open.cashNow}</Button>}
            <Button block size="lg" onClick={onClose}>{S.open.done}</Button>
          </div>
        )
        : <Button block size="lg" loading={stage === 'loosening'} onClick={() => untie(false)}>{S.open.untie}</Button>}>
      <div className="flex min-h-full flex-col items-center justify-center gap-5 py-4 text-center" data-testid="paper-reveal">
        <div className="flex flex-col items-center gap-2">
          {giver && <OtterAvatar memberId={giver.id} size={56} />}
          <h2 className="text-2xl leading-tight">{S.home.from(name)}</h2>
        </div>
        {!isOpen && (
          <>
            <button type="button" aria-label={S.open.untie} disabled={stage !== 'tied'}
              onPointerDown={() => { held.current = false; hold.current = setTimeout(() => { held.current = true; untie(true); }, HOLD_MS); }}
              onPointerUp={() => clearTimeout(hold.current)} onPointerLeave={() => clearTimeout(hold.current)} onPointerCancel={() => clearTimeout(hold.current)}
              onContextMenu={(e) => e.preventDefault()} onClick={() => { if (!held.current) untie(false); }}
              className="touch-manipulation rounded-card p-3 select-none focus-visible:outline-3 focus-visible:outline-tone">
              <span className={cx('inline-block', stage === 'loosening' ? 'pk-loosen' : 'pk-wobble')} data-slow={slow || rainy}><ItemArt itemId={parcel.data.wrap} size={176} decorative /></span>
            </button>
            <p className="text-sm text-ink-2">{S.open.hint}</p>
          </>
        )}
        {isOpen && slip && (
          <>
            <div className={cx('w-full', rainy ? 'pk-fade-slow' : 'pk-unfold')} data-testid="paper">
              {coupon ? (
                <Ticket small={`${S.home.from(name)}. ${S.slip.ticketExpiry}`} stamp={kept?.cashedAt === undefined ? undefined : S.cash.stamp(formatDay(kept.cashedAt))}>
                  <p className="font-display text-xl leading-snug [overflow-wrap:anywhere] select-text">{slipText(slip)}</p>
                </Ticket>
              ) : (
                <div className="bg-speckle rounded-card border border-line bg-surface px-6 py-8 shadow-pop">
                  <p className="font-display text-2xl leading-snug [overflow-wrap:anywhere] select-text">{slipText(slip)}</p>
                </div>
              )}
            </div>
            <div className="w-full">
              <p className="mb-2 text-sm text-ink-2" role="status">{record?.thanked ? S.open.thanked(S.thanks[record.thanked].label) : S.open.thanks(name)}</p>
              {!record?.thanked && (
                <div className="grid grid-cols-4 gap-2">
                  {THANKS.map((t) => (
                    <button key={t.kind} type="button" onClick={() => thank(t.kind, t.call)}
                      className="pk-press flex min-h-16 flex-col items-center justify-center gap-1 rounded-control bg-surface-2 px-1 py-2 text-xs leading-tight font-bold focus-visible:outline-3 focus-visible:outline-tone">
                      <span className="text-xl" aria-hidden="true">{S.thanks[t.kind].icon}</span>{S.thanks[t.kind].label}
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
