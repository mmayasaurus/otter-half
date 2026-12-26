// /purse?view=gifts — pouches to open, a new one to set aside, and the ones still closed.
import { useState, type ReactElement } from 'react';
import { Button, Card, CurrencyIcon, EmptyState, ListRow, Screen, Section, SegmentedControl, Sheet, Stack, TextField, toast } from '@/core/ui';
import { LABEL, cap, dateLabel, useNames } from '@/core/copy';
import { useReducedMotion } from '@/core/fx';
import { useConnection } from '@/core/sdk';
import { SPEND } from '../../config';
import { rewards } from '../../engine';
import { useGifts } from '../../hooks';
import { t } from '../../strings';
import type { LedgerEntry, PouchAmount } from '../../types';
import { PouchArt } from '../icons';
import { juice } from '../juice';
import { MemberOtter } from '../people';
import { PriceTag } from '../PriceTag';
import { WalletChip } from '../WalletChip';
import { LedgerList } from './LedgerList';
import { AtSea, spendProblem } from './shared';
import { useMeOrNull } from '../who';

const TUMBLE = [[-46, 22, -30], [-24, 34, 14], [0, 38, 4], [25, 33, -12], [47, 21, 28]] as const;

function OpenPouch({ entry, onClose }: { entry: LedgerEntry; onClose: () => void }): ReactElement {
  const names = useNames();
  const me = useMeOrNull();
  const still = useReducedMotion();
  const [state, setState] = useState<'closed' | 'busy' | { amount: number; note?: string } | 'gone'>('closed');
  const opened = typeof state === 'object';
  const open = async (): Promise<void> => {
    setState('busy');
    const result = await rewards.openGift(entry.id).catch(() => ({ ok: false, amount: 0, note: undefined }));
    if (result.ok) {
      juice.pouch();
      setState({ amount: result.amount, ...(result.note ? { note: result.note } : {}) });
    } else if (navigator.onLine === false) {
      toast(t('error.offline.toast'));
      setState('closed');
    } else setState('gone');
  };
  return (
    <Sheet
      open onClose={onClose} title={t('pouch.open.title')} tone="shell"
      footer={state === 'closed' || state === 'busy'
        ? <Button block size="lg" loading={state === 'busy'} onClick={() => void open()}>{t('pouch.open.btn')}</Button>
        : <Button block size="lg" onClick={onClose}>{LABEL.done}</Button>}
    >
      <div className="flex flex-col items-center gap-4 pb-2 text-center" aria-live="polite">
        <div className="relative flex h-36 w-full items-end justify-center">
          {!opened && <span className="absolute top-0"><MemberOtter member={me} size={64} mood="excited" /></span>}
          <PouchArt size={116} open={opened} />
          {opened && TUMBLE.map(([x, y, r], i) => (
            <span
              key={i} className={still ? 'absolute bottom-6' : 'eco-tumble absolute bottom-6'}
              style={still ? { transform: `translate(${x}px, ${y}px)` } : { ['--x' as string]: `${x}px`, ['--y' as string]: `${y}px`, ['--r' as string]: `${r}deg`, ['--d' as string]: `${i * 60}ms` }}
            >
              <CurrencyIcon kind="shells" size={24} />
            </span>
          ))}
        </div>
        {opened ? (
          <div className="mt-4 flex flex-col items-center gap-4">
            <p className="max-w-[28ch] text-balance font-display text-xl font-semibold text-ink">{t('pouch.inside', { n: state.amount })}</p>
            <p className={`${still ? '' : 'eco-unfold '}max-w-full break-words rounded-control bg-surface-2 px-4 py-3 text-ink`}>{state.note ?? t('pouch.empty.note')}</p>
          </div>
        ) : (
          <p className="text-ink-2">{state === 'gone' ? t('pouch.gone') : t('pouch.open.line', { sender: names.partner ?? '' })}</p>
        )}
      </div>
    </Sheet>
  );
}

function Compose(): ReactElement {
  const names = useNames();
  const { online } = useConnection();
  const [amount, setAmount] = useState<PouchAmount>(25);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (): Promise<void> => {
    setBusy(true);
    const result = await rewards.giftShells({ amount, note }).catch(() => ({ ok: false as const, reason: 'offline' as const }));
    setBusy(false);
    if (result.ok) setNote('');
    else spendProblem(result.reason, () => void send());
  };
  return (
    <Card>
      <Stack gap={4}>
        <div className="flex items-center gap-3">
          <PouchArt size={64} />
          <p className="min-w-0 flex-1 text-pretty text-ink">{t('pouch.intro', { partner: names.partner })}</p>
        </div>
        <SegmentedControl
          label={t('pouch.amount')} value={amount} onChange={setAmount}
          options={(SPEND.pouchAmounts as readonly PouchAmount[]).map((n) => ({ value: n, label: <span className="inline-flex items-center gap-1"><CurrencyIcon kind="shells" size={16} />{n}</span>, ariaLabel: t('aria.wallet.shells', { amount: String(n), n }) }))}
        />
        <TextField label={t('pouch.note')} placeholder={t('pouch.note.hint')} value={note} onChange={setNote} maxLength={SPEND.noteMax} />
        <Button block loading={busy} disabled={!online} onClick={() => void send()}>
          <span className="inline-flex items-center gap-2">{t('pouch.btn.send')} <PriceTag currency="shells" amount={amount} /></span>
        </Button>
      </Stack>
    </Card>
  );
}

export function GiftView(): ReactElement {
  const names = useNames();
  const { waiting, sent } = useGifts();
  const [opening, setOpening] = useState<LedgerEntry | null>(null);
  return (
    <Screen title={t('pouch.title')} tone="shell" actions={<WalletChip currency="shells" />}>
      <Stack gap={5}>
        <AtSea />
        {waiting.length > 0 && (
          <Section title={t('waiting.title')}>
            <Card padded={false} tone="shell">
              {waiting.map((entry) => (
                <ListRow
                  key={entry.id} leading={<PouchArt size={44} />} title={t('waiting.pouch', { partner: names.partner })} subtitle={cap(dateLabel(new Date(entry.at)))}
                  onClick={() => setOpening(entry)}
                />
              ))}
            </Card>
          </Section>
        )}
        {names.partner ? <Compose /> : <Card><EmptyState compact icon={<PouchArt size={72} />} title={t('pouch.title')} body={t('pouch.intro.solo')} /></Card>}
        {sent.length > 0 && <Section title={t('pouch.outgoing.title')} description={t('pouch.outgoing.line')}><LedgerList entries={sent} /></Section>}
      </Stack>
      {opening && <OpenPouch key={opening.id} entry={opening} onClose={() => setOpening(null)} />}
    </Screen>
  );
}
