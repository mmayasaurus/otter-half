// One pouch, up close: closed until it is opened, and there to be read again ever after.
import { useState, type ReactElement } from 'react';
import { Button, CurrencyIcon, Sheet, toast } from '@/core/ui';
import { LABEL, useNames } from '@/core/copy';
import { useReducedMotion } from '@/core/fx';
import { useConnection } from '@/core/sdk';
import { rewards } from '../../engine';
import { useLedger } from '../../hooks';
import { t } from '../../strings';
import type { GiftResult, LedgerEntry } from '../../types';
import { PouchArt } from '../icons';
import { juice } from '../juice';
import { MemberOtter } from '../people';
import { useMeOrNull } from '../who';

const TUMBLE = [[-46, 22, -30], [-24, 34, 14], [0, 38, 4], [25, 33, -12], [47, 21, 28]] as const;

function Tumble({ moving }: { moving: boolean }): ReactElement {
  return (
    <>
      {TUMBLE.map(([x, y, r], i) => (
        <span
          key={i} className={moving ? 'eco-tumble absolute bottom-6' : 'absolute bottom-6'}
          style={moving ? { ['--x' as string]: `${x}px`, ['--y' as string]: `${y}px`, ['--r' as string]: `${r}deg`, ['--d' as string]: `${i * 60}ms` } : { transform: `translate(${x}px, ${y}px) rotate(${r}deg)` }}
        >
          <CurrencyIcon kind="shells" size={24} />
        </span>
      ))}
    </>
  );
}

export function PouchSheet({ entry: first, onClose }: { entry: LedgerEntry; onClose: () => void }): ReactElement {
  const names = useNames();
  const me = useMeOrNull();
  const still = useReducedMotion();
  const { online } = useConnection();
  const ledger = useLedger();
  const live = ledger.find((e) => e.id === first.id);
  const entry = live ?? first;
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<GiftResult | null>(null);

  const mine = entry.giftTo === me?.id; // for me, not from me
  // While this phone is asking, the document already shows the answer it hopes for; the sheet waits for the real one.
  const opened = Boolean(result?.ok) || (!busy && entry.pouch === 'opened');
  const gone = !opened && !busy && (result?.reason === 'taken-back' || !live);
  const fresh = Boolean(result?.ok);

  const again = (): string => {
    const n = entry.amount;
    if (!names.partner) return t('pouch.again', { n });
    return mine ? t('pouch.again.from', { n, sender: names.partner }) : t('pouch.again.to', { n, name: names.partner });
  };
  const open = async (): Promise<void> => {
    setBusy(true);
    const answer = await rewards.openGift(entry.id).catch((): GiftResult => ({ ok: false, amount: 0, reason: 'offline' }));
    setBusy(false);
    if (answer.ok) juice.pouch();
    if (answer.reason === 'offline') toast(t('error.offline.toast'));
    else setResult(answer);
  };

  return (
    <Sheet
      open onClose={onClose} title={t('pouch.open.title')} tone="shell"
      footer={opened || gone
        ? <Button block size="lg" onClick={onClose}>{LABEL.done}</Button>
        : <Button block size="lg" loading={busy} disabled={!online} onClick={() => void open()}>{t('pouch.open.btn')}</Button>}
    >
      <div className="flex flex-col items-center gap-4 pb-2 text-center" aria-live="polite">
        <div className="relative flex h-36 w-full items-end justify-center">
          {!opened && !gone && <span className="absolute top-0"><MemberOtter member={me} size={64} mood="excited" /></span>}
          <PouchArt size={116} open={opened} />
          {opened && <Tumble moving={fresh && !still} />}
        </div>
        {opened ? (
          <div className="mt-4 flex w-full flex-col items-center gap-4">
            <p className="max-w-[28ch] text-balance font-display text-xl font-semibold text-ink">
              {fresh ? t('pouch.inside', { n: entry.amount }) : again()}
            </p>
            <p className={`${fresh && !still ? 'eco-unfold ' : ''}max-w-full whitespace-pre-line break-words rounded-control bg-surface-2 px-4 py-3 text-ink`}>
              {entry.note ?? t('pouch.empty.note')}
            </p>
          </div>
        ) : (
          <p className="max-w-[32ch] text-balance text-ink-2">
            {gone ? t('pouch.gone') : online ? names.partner ? t('pouch.open.line', { sender: names.partner }) : t('waiting.pouch.solo') : t('pouch.open.offline')}
          </p>
        )}
      </div>
    </Sheet>
  );
}
