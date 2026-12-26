import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { db, useConnection, useMe, usePartner } from '@/core/sdk';
import { Button, OtterAvatar, PartnerGate, Screen, SegmentedControl, confirmDialog, toast } from '@/core/ui';
import { BOT_LEVELS } from '@/kits/word-tiles-kit';
import type { BotLevel } from '@/kits/word-tiles-kit';
import { RaftArt } from '../components/art';
import { BOT_LOOK, COLL } from '../config';
import { copy } from '../data/copy';
import { lateStart } from '../game/late-game';
import { anotherName } from '../game/names';
import { soloCounts } from '../game/solo';
import type { SoloDoc } from '../game/solo';
import { canLaunch } from '../game/view';
import type { GameKind } from '../game/view';
import { useStartSolo } from '../hooks/useGame';
import { gamePath, usePartnerGames } from '../platform/match';

export function NewGame({ preset, late = false }: { preset: GameKind | null; late?: boolean }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const games = usePartnerGames();
  const startSolo = useStartSolo();
  const text = copy.create;
  const room = canLaunch(games.active.length);
  const shared = partner !== null && online && room;
  const [chosen, setChosen] = useState<GameKind | null>(preset);
  const kind: GameKind = chosen === 'solo' || !shared ? 'solo' : (chosen ?? 'versus');
  const [level, setLevel] = useState<BotLevel>(1);
  const [name, setName] = useState(() => anotherName());
  const [launching, setLaunching] = useState(false);

  const launchSolo = async (): Promise<void> => {
    await db.load(COLL.solo).catch(() => undefined);
    const old = db.get<SoloDoc>(COLL.solo, me.id)?.data;
    if (old?.status === 'active') {
      const bot = BOT_LEVELS.find((b) => b.level === old.level)!.name;
      const yes = await confirmDialog({ title: text.replaceTitle(bot), body: soloCounts(old) ? text.replaceLoss : text.replaceBody, confirmLabel: text.replaceYes, cancelLabel: copy.resign.no });
      if (!yes) return;
    }
    startSolo({ name, level, humanSeat: 0, ...(late ? { start: lateStart() } : {}) });
    nav.go('/solo', { replace: true });
  };
  const launch = async (): Promise<void> => {
    if (launching) return;
    setLaunching(true);
    try {
      if (kind === 'solo') {
        await launchSolo();
        return;
      }
      const id = await games.create(kind, name, late);
      if (id) nav.go(gamePath(kind, id), { replace: true });
    } finally {
      setLaunching(false);
    }
  };
  // The kit explains a refused launch in its own words.
  const { error, clearError } = games;
  useEffect(() => {
    if (!error) return;
    toast(error, { tone: 'warn' });
    clearError();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clearError is new on every render
  }, [error]);

  const why = !online ? text.offline : !room ? text.limit : null;
  const pair = (
    <>
      <Card kind="versus" current={kind} disabled={!shared} title={copy.mode.versus} body={text.versus(partner?.name ?? 'your partner')} onPick={setChosen} />
      <Card kind="coop" current={kind} disabled={!shared} title={text.coopTitle} body={text.coop} onPick={setChosen} />
      {why && partner && <p className="px-1 text-sm font-semibold text-ink-2" data-testid="why-not">{why}</p>}
    </>
  );
  return (
    <Screen title={text.title} back={() => nav.go('/')} footer={<Button block size="lg" loading={launching || games.creating} onClick={() => void launch()}>{text.launch}</Button>}>
      <div className="flex flex-col gap-3" role="radiogroup" aria-label={text.choose}>
        <PartnerGate compact title={copy.lobby.gateTitle} body={copy.lobby.gateBody}>{pair}</PartnerGate>
        <Card kind="solo" current={kind} title={copy.mode.solo} body={text.solo} onPick={setChosen} />
        {kind === 'solo' && (
          <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
            <OtterAvatar look={BOT_LOOK[level]} size={56} mood="happy" />
            <div className="min-w-0 flex-1">
              <SegmentedControl<BotLevel> label={text.level} size="sm" value={level} onChange={setLevel} options={BOT_LEVELS.map((b) => ({ value: b.level, label: b.name }))} />
              <p className="mt-2 text-sm text-ink-2">{BOT_LEVELS.find((b) => b.level === level)!.blurb}</p>
            </div>
          </div>
        )}
      </div>
      <div className="mt-5 flex flex-col items-center text-center">
        <RaftArt width={150} />
        <p className="text-sm text-ink-2">{text.named}</p>
        <p className="font-display text-xl font-semibold text-ink" data-testid="raft-name">{name}</p>
        <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => setName(anotherName(name))}>{text.another}</Button>
      </div>
    </Screen>
  );
}

function Card({ kind, current, title, body, disabled = false, onPick }: { kind: GameKind; current: GameKind; title: string; body: ReactNode; disabled?: boolean; onPick(kind: GameKind): void }) {
  const on = kind === current;
  return (
    <button
      type="button" role="radio" aria-checked={on} disabled={disabled} onClick={() => onPick(kind)} data-testid={`mode-${kind}`}
      className={`flex w-full items-center gap-3 rounded-2xl border-2 p-4 text-left transition-colors disabled:opacity-55 ${on ? 'border-primary bg-primary-soft' : 'border-line bg-surface'}`}
    >
      <span className={`grid h-6 w-6 flex-none place-items-center rounded-full border-2 ${on ? 'border-primary' : 'border-line-strong'}`} aria-hidden="true">
        {on && <span className="h-3 w-3 rounded-full bg-primary" />}
      </span>
      <span className="min-w-0">
        <span className="block font-display text-lg font-semibold text-ink">{title}</span>
        <span className="block text-sm text-ink-2">{body}</span>
      </span>
    </button>
  );
}
