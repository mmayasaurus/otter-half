// /purse?view=gifts — pouches to open, a new one to set aside, and the ones still closed.
import { useState, type ReactElement } from 'react';
import { Button, Card, CurrencyIcon, EmptyState, ListRow, Screen, Section, SegmentedControl, Stack, TextField } from '@/core/ui';
import { cap, dateLabel, useNames } from '@/core/copy';
import { useConnection } from '@/core/sdk';
import { SPEND } from '../../config';
import { rewards } from '../../engine';
import { useGifts } from '../../hooks';
import { t } from '../../strings';
import type { LedgerEntry, PouchAmount } from '../../types';
import { PouchArt } from '../icons';
import { PriceTag } from '../PriceTag';
import { WalletChip } from '../WalletChip';
import { backToPurse } from './back';
import { LedgerList } from './LedgerList';
import { PouchSheet } from './PouchSheet';
import { AtSea, spendProblem } from './shared';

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
    <Screen title={t('pouch.title')} tone="shell" back={backToPurse} actions={<WalletChip currency="shells" />}>
      <Stack gap={3}>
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
      {opening && <PouchSheet key={opening.id} entry={opening} onClose={() => setOpening(null)} />}
    </Screen>
  );
}
