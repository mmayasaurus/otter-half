// /purse — the one place that explains and shows the whole economy (spec 3.7).
import { useMemo, useState, type ReactElement } from 'react';
import { useSearch } from 'wouter';
import { Button, Card, CurrencyIcon, ListRow, Screen, Section, Skeleton, Stack } from '@/core/ui';
import { cap, dateLabel, num, useNames } from '@/core/copy';
import { useCollection, useSession } from '@/core/sdk';
import { useLedger as usePurseLedger } from '@/core/services';
import { go } from '@/core/nav';
import { LANTERN } from '../../config';
import { useBond, useDayTallies, useEconomyDay, useGifts, useLanterns, useLedger, useUnlock, useUnlocks, useWallet } from '../../hooks';
import { STRINGS, t } from '../../strings';
import { COLL, RAFT_DOC } from '../../store';
import type { GrantDoc, LedgerEntry, PairDoc, UnlocksDoc } from '../../types';
import { latchOf } from '../../unlocks';
import { RingArt } from '../BondRing';
import { restLine } from '../chips';
import { PouchArt, RestingOtter } from '../icons';
import { useCountUp } from '../WalletChip';
import { amountText } from '../amount';
import { backToPurse } from './back';
import { CoastView } from './CoastView';
import { Explainer } from './Explainer';
import { GiftView } from './GiftView';
import { LedgerList } from './LedgerList';
import { comingUp, pearlNouns, shellsByFamily } from './parts';
import { AtSea } from './shared';
import { surprises, withSurprises } from './surprises';
import { useMeOrNull, useSolo } from '../who';
import '../economy.css';

const RECENT = 20;
const PAGE = 50;

function Balance({ kind, amount, label, ready }: { kind: 'shells' | 'pearls'; amount: number; label: string; ready: boolean }): ReactElement {
  const shown = useCountUp(amount, ready);
  return (
    <div className="min-w-0 flex-[1_0_8.5rem] bg-surface px-4 py-4" data-tone={kind === 'shells' ? 'shell' : 'pearl'}>
      <p className="flex items-center gap-1.5 text-sm font-bold text-ink-2"><CurrencyIcon kind={kind} size={18} />{label}</p>
      <p className="nums mt-1 whitespace-nowrap font-display text-[min(2.25rem,12vw)] font-bold leading-none text-tone">{shown < 100_000 ? num(shown) : amountText(shown)}</p>
    </div>
  );
}

function Balances({ solo }: { solo: boolean }): ReactElement {
  const wallet = useWallet();
  const bond = useBond();
  const { xpFull } = useDayTallies();
  return (
    <Card padded={false}>
      {/* Side by side, or one above the other when the text is large; the gap draws the line between them. */}
      <div className="flex flex-wrap gap-px bg-line">
        <Balance kind="shells" amount={wallet.shells} label={solo ? t('purse.shells.one') : t('purse.shells')} ready={wallet.ready} />
        {!solo && <Balance kind="pearls" amount={wallet.pearls} label={t('purse.pearls')} ready={wallet.ready} />}
      </div>
      {bond.introduced && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-4 py-3">
          <RingArt size={72} value={bond.intoLevel / bond.forNext} level={bond.level} resting={xpFull} />
          <div className="min-w-0 flex-[1_1_9rem]">
            <p className="font-display text-xl font-semibold leading-tight text-ink">{t('purse.bond', { n: bond.level, band: bond.band })}</p>
            <p className="nums text-sm text-ink-2">{t('purse.bond.progress', { into: num(bond.intoLevel), all: num(bond.forNext), next: bond.level + 1 })}</p>
          </div>
        </div>
      )}
    </Card>
  );
}

function Today({ solo }: { solo: boolean }): ReactElement {
  const me = useMeOrNull()?.id ?? '';
  const day = useEconomyDay();
  const { docs: grants } = useCollection<GrantDoc>(COLL.grants);
  const { docs: pairs } = useCollection<PairDoc>(COLL.pairs);
  const rows = useMemo(() => shellsByFamily(grants.map((doc) => doc.data), me, day), [grants, me, day]);
  const nouns = useMemo(() => (solo ? [] : pearlNouns(pairs.map((doc) => doc.data), day)), [pairs, day, solo]);
  return (
    <Section title={t('today.title')} description={rows.length ? t('today.line') : undefined}>
      <Card>
        {rows.length === 0 && nouns.length === 0 && <p className="text-ink-2">{t('today.empty')}</p>}
        {rows.length > 0 && (
          <dl className="flex flex-col gap-2">
            {rows.map(({ family, shells }) => (
              <div key={family} className="flex items-baseline gap-2">
                <dt className="text-ink">{STRINGS[`today.${family}`]}</dt>
                <span aria-hidden="true" className="min-w-4 flex-1 border-b-2 border-dotted border-line" />
                <dd className="nums inline-flex items-center gap-1 font-extrabold text-ink">{shells}<CurrencyIcon kind="shells" size={16} /></dd>
              </div>
            ))}
          </dl>
        )}
        {nouns.length > 0 && (
          <p className={`flex flex-wrap items-baseline gap-x-2 text-ink ${rows.length ? 'mt-3 border-t border-line pt-3' : ''}`}>
            <span className="inline-flex items-center gap-1 font-bold"><CurrencyIcon kind="pearls" size={16} />{t('today.pearls')}</span>
            <span className="text-ink-2">{cap(nouns.join(', '))}</span>
          </p>
        )}
      </Card>
    </Section>
  );
}

function ComingUp(): ReactElement {
  const { opened, next } = useUnlocks();
  const { introduced } = useBond();
  const createdAt = useSession().space?.createdAt ?? 0;
  const latched = useCollection<UnlocksDoc>(COLL.unlocks).docs.find((doc) => doc.id === RAFT_DOC)?.data;
  const [open, setOpen] = useState(false);
  return (
    <Section title={t('next.title')}>
      <Card>
        <p className="text-pretty leading-snug text-ink">{comingUp(next, createdAt, introduced)}</p>
        {opened.length > 0 && (
          <Button size="sm" variant="ghost" className="-ml-3 mt-2" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{t('next.opened.btn')}</Button>
        )}
        {open && (
          <ul className="mt-2 flex flex-col gap-3">
            {opened.map((def) => {
              const latch = latchOf(latched, def.id);
              return (
                <li key={def.id} className="flex items-center gap-3">
                  <span aria-hidden="true" className="w-7 text-center text-xl">{def.icon}</span>
                  <span className="min-w-0 flex-1 font-bold text-ink">{def.title}</span>
                  {latch && <span className="shrink-0 text-sm text-ink-2">{t('next.opened.on', { date: dateLabel(new Date(latch.at)) })}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </Section>
  );
}

function Actions({ solo }: { solo: boolean }): ReactElement {
  const coast = useUnlock(LANTERN.unlockId);
  const { total } = useLanterns();
  const { introduced } = useBond();
  const date = dateLabel(new Date(coast.opensOn ?? 0), 'long');
  const closed = introduced ? t('gate.line', { level: coast.rule.level, date }) : t('gate.line.early', { date });
  return (
    <Card padded={false}>
      <div className="divide-y divide-line">
        {!solo && <ListRow clamp={false} leading={<PouchArt size={44} />} title={t('action.pouch')} subtitle={t('action.pouch.line')} onClick={() => go('/purse?view=gifts')} />}
        <ListRow
          clamp={false} leading="🏮" tone={coast.open ? 'shell' : 'neutral'} title={t('action.coast')}
          subtitle={coast.open ? (total > 0 ? t('coast.aria.total', { n: total }) : t('action.coast.line')) : closed}
          onClick={coast.open ? () => go('/purse?view=coast') : undefined}
        />
      </div>
    </Card>
  );
}

/** Every receipt I may see, and the partner's wrapped gifts as the wallet's own ledger puts them. */
function useReceipts(): LedgerEntry[] {
  const me = useMeOrNull()?.id ?? '';
  const mine = useLedger();
  const { entries: lines } = usePurseLedger(400);
  return useMemo(() => withSurprises(mine, surprises(lines, me)), [mine, lines, me]);
}

function LedgerView(): ReactElement {
  const [shown, setShown] = useState(PAGE);
  const entries = useReceipts();
  return (
    <Screen title={t('ledger.title')} subtitle={t('ledger.all.title')} tone="shell" back={backToPurse}>
      <Stack gap={4}>
        <LedgerList entries={entries.slice(0, shown)} />
        {entries.length > shown && <Button block variant="ghost" onClick={() => setShown((n) => n + PAGE)}>{t('ledger.btn.more')}</Button>}
      </Stack>
    </Screen>
  );
}

function Overview(): ReactElement {
  const names = useNames();
  const solo = useSolo();
  const wallet = useWallet();
  const { introduced } = useBond();
  const { waiting } = useGifts();
  const day = useEconomyDay();
  const entries = useReceipts();
  if (!wallet.ready) {
    return (
      <Screen title={t('purse.title')} tone="shell">
        <Stack gap={4}>
          <Skeleton variant="card" height={180} />
          <p role="status" className="text-center text-ink-2">{t('purse.loading')}</p>
        </Stack>
      </Screen>
    );
  }
  return (
    <Screen title={t('purse.title')} subtitle={solo ? t('purse.subtitle.solo') : t('purse.subtitle')} tone="shell">
      <Stack gap={3}>
        <AtSea />
        <Balances solo={solo} />
        {wallet.resting && (
          <Card variant="inset" padded="sm"><p className="flex items-center gap-3 text-ink-2"><span className="shrink-0"><RestingOtter size={32} /></span>{restLine(day)}</p></Card>
        )}
        {waiting.length > 0 && (
          <Section title={t('waiting.title')}>
            <Card padded={false} tone="shell">
              {waiting.map((entry) => (
                <ListRow
                  key={entry.id} leading={<PouchArt size={44} />} title={t('waiting.pouch', { partner: names.partner })} subtitle={t('waiting.pouch.line')}
                  onClick={() => go('/purse?view=gifts')}
                />
              ))}
            </Card>
          </Section>
        )}
        <Explainer solo={solo} introduced={introduced} />
        <Today solo={solo} />
        <ComingUp />
        <Actions solo={solo} />
        <Section
          title={t('ledger.title')}
          action={entries.length > RECENT ? <Button size="sm" variant="ghost" onClick={() => go('/purse?view=ledger')}>{t('ledger.btn.all')}</Button> : undefined}
        >
          <LedgerList entries={entries.slice(0, RECENT)} />
        </Section>
      </Stack>
    </Screen>
  );
}

export function PurseScreen(): ReactElement {
  const view = new URLSearchParams(useSearch()).get('view');
  if (view === 'coast') return <CoastView />;
  if (view === 'gifts') return <GiftView />;
  if (view === 'ledger') return <LedgerView />;
  return <Overview />;
}
export default PurseScreen;
