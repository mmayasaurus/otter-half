// /purse?view=coast — the Lantern Coast: an endless, optional place to put Shells. It gives nothing but light.
import { useMemo, useRef, useState, type ReactElement } from 'react';
import { Pencil } from 'lucide-react';
import { Button, Card, EmptyState, IconButton, Screen, Section, Select, Sheet, Stack, TextField, toast } from '@/core/ui';
import { LABEL, cap, dateLabel } from '@/core/copy';
import { useConnection } from '@/core/sdk';
import { LANTERN } from '../../config';
import { PLACEHOLDERS } from '../../content/coast';
import { rewards } from '../../engine';
import { useLanterns, useWallet } from '../../hooks';
import { coastName, currentCoast, numbered, waypointAt } from '../../lanterns';
import { t } from '../../strings';
import type { Lantern } from '../../types';
import { CoastArt } from '../CoastArt';
import { juice } from '../juice';
import { PriceTag } from '../PriceTag';
import { UnlockGate } from '../UnlockGate';
import { WalletChip } from '../WalletChip';
import { backToPurse } from './back';
import { AtSea, spendProblem } from './shared';
import { useMeOrNull } from '../who';

type Placed = ReturnType<typeof numbered>[number];

function DedicationSheet({ edit, onClose, onLit }: { edit: Lantern | null; onClose: () => void; onLit: () => void }): ReactElement {
  const [line, setLine] = useState(edit?.line ?? '');
  const [busy, setBusy] = useState(false);
  const [hint] = useState(() => PLACEHOLDERS[Math.floor(Math.random() * PLACEHOLDERS.length)]);
  const { online } = useConnection();
  const go = async (): Promise<void> => {
    setBusy(true);
    if (edit) {
      await rewards.editLantern(edit.id, line);
      onClose();
      return;
    }
    const result = await rewards.lightLantern({ line }).catch(() => ({ ok: false as const, reason: 'offline' as const }));
    setBusy(false);
    if (result.ok) onLit();
    else if (result.reason === 'insufficient') toast(t('coast.short', { n: LANTERN.price }), { tone: 'shell' });
    else spendProblem(result.reason, () => void go());
  };
  return (
    <Sheet
      open onClose={onClose} tone="shell" title={edit ? t('coast.edit.title') : t('coast.sheet.title')} description={edit ? undefined : t('coast.sheet.line', { n: LANTERN.price })}
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={onClose}>{LABEL.notNow}</Button>
          <Button className="flex-1" loading={busy} disabled={!edit && !online} onClick={() => void go()}>{edit ? LABEL.save : t('coast.btn.go')}</Button>
        </div>
      }
    >
      <TextField label={t('coast.field')} placeholder={hint} value={line} onChange={setLine} maxLength={LANTERN.lineMax} showCount onSubmit={() => void go()} />
    </Sheet>
  );
}

function Dedication({ lantern, mine, onEdit }: { lantern: Placed; mine: boolean; onEdit: () => void }): ReactElement {
  const place = waypointAt(lantern.position);
  const date = dateLabel(new Date(lantern.at));
  return (
    <li>
      {place && <h3 className="px-1 pb-1 pt-4 font-display text-lg font-semibold text-ink">{t('coast.waypoint', { place })}</h3>}
      <div className="flex min-h-14 items-center gap-3 border-b border-line py-2 pl-1">
        <span aria-hidden="true" className="nums w-8 shrink-0 text-right text-sm font-bold text-shell">{lantern.position}</span>
        <div className="min-w-0 flex-1">
          <p className="break-words leading-snug text-ink">{lantern.line ?? t('coast.plain', { date })}</p>
          {lantern.line && <p className="text-sm text-ink-2">{cap(date)}</p>}
        </div>
        {mine && <IconButton size="sm" label={t('coast.edit.title')} icon={Pencil} onClick={onEdit} />}
      </div>
    </li>
  );
}

function Coast(): ReactElement {
  const me = useMeOrNull();
  const { items, total } = useLanterns();
  const wallet = useWallet();
  const { online } = useConnection();
  const placed = items as Placed[];
  const now = currentCoast(total);
  const coasts = Math.max(1, now.inCoast === LANTERN.perCoast ? now.coast + 1 : now.coast);
  const [chosen, setChosen] = useState<number | null>(null);
  const coast = chosen ?? now.coast;
  const name = coastName(coast);
  const here = useMemo(() => placed.filter((l) => l.coast === coast).reverse(), [placed, coast]);
  const [shown, setShown] = useState<number>(LANTERN.pageSize);
  const [sheet, setSheet] = useState<'light' | Lantern | null>(null);
  const [moment, setMoment] = useState('');
  const art = useRef<HTMLDivElement>(null);

  const lit = (): void => {
    const position = (now.inCoast % LANTERN.perCoast) + 1;
    const newCoast = now.inCoast === LANTERN.perCoast ? now.coast + 1 : now.coast;
    const place = waypointAt(position);
    setSheet(null);
    setChosen(null);
    juice.lantern();
    setMoment(
      position === LANTERN.perCoast
        ? newCoast === 1 ? t('coast.moment.done') : t('coast.moment.next', { coast: coastName(newCoast + 1) })
        : place ? t('coast.moment.ten', { place }) : t.any('coast.moment', undefined, { seed: String(total) }),
    );
    art.current?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <Stack gap={5}>
      <AtSea />
      <div ref={art} className="overflow-hidden rounded-card border border-line shadow-card">
        <CoastArt lit={here.length} fresh={moment !== ''} name={cap(name)} />
        <p className="bg-surface px-4 py-3 text-center font-bold text-ink">
          {here.length > 0 ? t('coast.label', { n: here.length, all: LANTERN.perCoast, coast: name }) : t('coast.label.empty', { coast: cap(name) })}
        </p>
      </div>
      {moment && <p role="status" className="text-balance text-center text-ink">{moment}</p>}
      {coasts > 1 && (
        <Select
          label={t('coast.picker')} value={String(coast)} onChange={(value) => setChosen(Number(value))}
          options={Array.from({ length: coasts }, (_, i) => ({ value: String(coasts - i), label: cap(coastName(coasts - i)) }))}
        />
      )}
      <Button
        block size="lg" disabled={!online}
        onClick={() => (wallet.ready && wallet.shells < LANTERN.price ? toast(t('coast.short', { n: LANTERN.price }), { tone: 'shell' }) : setSheet('light'))}
      >
        <span className="inline-flex items-center gap-3">{t('coast.btn.light')} <PriceTag currency="shells" amount={LANTERN.price} /></span>
      </Button>
      {here.length === 0 ? (
        <EmptyState compact icon="🏮" title={t('coast.empty.title')} body={t('coast.empty.body')} />
      ) : (
        <Section>
          <ul>{here.slice(0, shown).map((lantern) => <Dedication key={lantern.id} lantern={lantern} mine={lantern.by === me?.id} onEdit={() => setSheet(lantern)} />)}</ul>
          {here.length > shown && <Button block variant="ghost" onClick={() => setShown((n) => n + LANTERN.pageSize)}>{t('ledger.btn.more')}</Button>}
        </Section>
      )}
      {sheet && <DedicationSheet edit={sheet === 'light' ? null : sheet} onClose={() => setSheet(null)} onLit={lit} />}
    </Stack>
  );
}

export function CoastView(): ReactElement {
  return (
    <Screen title={t('coast.title')} tone="shell" back={backToPurse} actions={<WalletChip currency="shells" />}>
      <UnlockGate id={LANTERN.unlockId}><Coast /></UnlockGate>
    </Screen>
  );
}
