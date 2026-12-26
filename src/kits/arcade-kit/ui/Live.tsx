// The live round's furniture (spec 3.14, 4.10): ready check, partner pane, series pips, same-phone split.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Check, Moon, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { useNudge } from '@/core/services';
import { usePresence } from '@/core/sdk';
import { link as routeTo } from '@/core/nav';
import { Avatar, Button, Card, OtterAvatar, PartnerGate, Screen, cx } from '@/core/ui';
import type { OtterMood } from '@/core/ui';
import { findVariant, getGame } from '../catalog';
import { MODEL_BADGE, copy } from '../copy';
import { formatScore } from '../logic/scores';
import { controlsOf } from '../store/linkEngine';
import { viewClock } from '../store/signal';
import type { LiveLobbyProps, PartnerPaneProps, SeriesScoreProps, SplitScreenProps, VersusLink } from '../types';
import { SyncedCount } from './Shell';
import { nameOf, useCalm, usePeople } from './common';

// ---------------------------------------------------------------- series pips

/** Pips for a best-of series, mine on the left. Void rounds are not drawn. */
export function SeriesScore({ rounds, me, partner }: SeriesScoreProps) {
  const real = rounds.filter((r) => !r.void && r.winner);
  const mine = real.filter((r) => r.winner === me.id).length;
  const theirs = real.filter((r) => r.winner === partner.id).length;
  return (
    <div className="flex items-center justify-center gap-3" role="img" aria-label={`${me.name} ${mine}, ${partner.name} ${theirs}`} data-testid="ak-series">
      <Avatar member={me} size={28} decorative />
      <span className="font-display text-xl nums">{mine}</span>
      <span className="flex gap-1.5">
        {real.length === 0 && <span className="size-3 rounded-pill border-2 border-line-strong" />}
        {real.map((round, i) => (
          <span
            key={i} className="size-3 rounded-pill border-2 border-line-strong"
            style={round.winner === me.id ? { background: me.color, borderColor: me.color }
              : round.winner === partner.id ? { background: partner.color, borderColor: partner.color }
                : { background: `linear-gradient(90deg, ${me.color} 50%, ${partner.color} 50%)` }}
          />
        ))}
      </span>
      <span className="font-display text-xl nums">{theirs}</span>
      <Avatar member={partner} size={28} decorative />
    </div>
  );
}

// ---------------------------------------------------------------- live lobby

function Swimmer({ person, ready, resting, mood, side, high }: {
  person: Parameters<typeof nameOf>[0]; ready: boolean; resting: boolean; mood: OtterMood; side: 1 | -1; high: boolean;
}) {
  const calm = useCalm();
  return (
    <motion.div
      className="flex flex-1 flex-col items-center gap-1.5"
      animate={high && !calm ? { x: side * 18, rotate: side * 8 } : { x: 0, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 14 }}
    >
      <OtterAvatar look={person?.otter} size={120} mood={mood} animated={!calm} />
      <p className="max-w-full truncate font-bold">{nameOf(person)}</p>
      <span className={cx('flex h-7 items-center gap-1 rounded-pill px-2.5 text-sm font-bold', resting && !ready && 'invisible', ready ? 'bg-good text-good-ink' : 'bg-surface-2 text-ink-2')}>
        {ready && <Check size={15} aria-hidden="true" />}
        {ready ? copy.live.ready : copy.live.notReady}
      </span>
    </motion.div>
  );
}

function endLine(link: VersusLink<unknown, unknown>, myId: string, name: string): string | null {
  const winner = link.series.winner;
  if (!winner) return null;
  return winner === 'tie' ? copy.live.seriesTie : winner === myId ? copy.live.seriesYou : copy.live.seriesThem(name);
}

/** Ready check with both otters. Show it while `link.status` is idle, waiting or ended. */
export function LiveLobby({ link, onSolo, subtitle }: LiveLobbyProps) {
  const { me, partner } = usePeople();
  const controls = controlsOf(link);
  const presence = usePresence();
  const name = nameOf(partner);
  const gameId = controls?.gameId;
  const game = gameId ? getGame(gameId) : undefined;
  const variant = gameId && controls ? findVariant(gameId, controls.variantId) : undefined;
  const nudge = useNudge(`ak:live:${gameId ?? 'arcade'}`);
  const [busy, setBusy] = useState(false);

  const counting = link.status === 'countdown';
  const ready = link.status === 'waiting' || counting;
  const theirReady = counting || !!controls?.partnerReady;
  const line = link.status === 'ended' ? endLine(link, me?.id ?? '', name) : null;
  const here = presence.online;
  const kept = !ready && controls?.kept !== undefined && variant ? copy.live.kept(formatScore(variant.score, controls.kept)) : null;
  const finishing = controls?.partnerFinishing ? copy.live.finishing(name) : null;

  useEffect(() => {
    if (theirReady && !counting) sfx.play('pop', { volume: 0.6 });
  }, [theirReady, counting]);

  const poke = async (): Promise<void> => {
    if (!gameId || !me) return;
    setBusy(true);
    try {
      await nudge.send({ feature: gameId, title: copy.live.nudgeTitle(me.name, getGame(gameId).title), body: copy.live.nudgeBody, link: routeTo(gameId) });
    } finally {
      setBusy(false);
    }
  };
  const readyUp = (): void => {
    haptics.light();
    link.setReady(true);
  };

  const footer = !partner ? undefined : controls?.versionsDiffer ? (
    <Button block size="lg" icon={RefreshCw} onClick={() => window.location.reload()}>{copy.launch.refresh}</Button>
  ) : ready ? (
    <Button block size="lg" variant="secondary" disabled={counting} onClick={() => link.setReady(false)} data-testid="ak-unready">{copy.live.notYet}</Button>
  ) : controls?.pickUp ? (
    <div className="flex gap-2">
      <Button variant="secondary" onClick={controls.freshSeries}>{copy.live.fresh}</Button>
      <Button className="flex-1" size="lg" onClick={readyUp} data-testid="ak-ready">{copy.live.pickUp(controls.pickUp.mine, controls.pickUp.theirs)}</Button>
    </div>
  ) : (
    <Button block size="lg" onClick={readyUp} data-testid="ak-ready">{line ? copy.live.rematch : copy.live.readyUp}</Button>
  );

  return (
    <Screen title={game?.title ?? MODEL_BADGE['live-versus']} subtitle={subtitle ?? variant?.title} tone="play" footer={footer}>
      <PartnerGate partner={partner}>
        <div className="relative flex flex-col gap-5 pt-[12dvh]" data-testid="ak-live-lobby" data-status={link.status}>
          <div className="flex items-start">
            <Swimmer person={me} ready={ready} resting={!!line} high={counting} side={1} mood={counting ? 'excited' : ready || line ? 'happy' : 'calm'} />
            <Swimmer person={partner} ready={theirReady} resting={!!line} high={counting} side={-1} mood={counting ? 'excited' : theirReady || (line && here) ? 'happy' : here ? 'calm' : 'sleepy'} />
          </div>
          {(link.rounds.length > 0 || line) && me && partner && <SeriesScore rounds={link.rounds} me={me} partner={partner} />}
          <p className="text-balance text-center font-display text-xl" role="status">
            {controls?.versionsDiffer ? copy.live.version : line ?? kept ?? finishing ?? (ready ? copy.live.waiting(name) : theirReady ? copy.live.theyReady(name) : copy.live.prompt)}
          </p>
          {!here && !theirReady && (
            <Card variant="inset" className="flex flex-col gap-3 text-center">
              <p className="text-ink-2">{copy.live.away(name)}</p>
              <Button block variant="secondary" loading={busy} disabled={!nudge.can} onClick={() => void poke()}>{nudge.can ? copy.live.nudge : copy.live.nudged}</Button>
              {onSolo && <Button block variant="ghost" onClick={onSolo}>{copy.live.solo}</Button>}
            </Card>
          )}
        </div>
      </PartnerGate>
      {counting && <div className="pointer-events-none fixed inset-0 z-40"><SyncedCount startAt={link.startAt} /></div>}
    </Screen>
  );
}

// ---------------------------------------------------------------- partner pane

const STALE_MS = 2000;

/** True when mini-views were flowing in this round and have stopped for two seconds. */
function useStale(on: boolean): boolean {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (!on) {
      setStale(false);
      return undefined;
    }
    const look = (): void => setStale(viewClock.at > 0 && Date.now() - viewClock.at > STALE_MS);
    look();
    const timer = setInterval(look, 500);
    return () => clearInterval(timer);
  }, [on]);
  return stale;
}

/** Framed mini-view with a connection mark: dot, icon and words. */
export function PartnerPane({ status, label, children }: PartnerPaneProps) {
  const { partner } = usePeople();
  const name = label ?? nameOf(partner);
  const away = status === 'partner-away';
  const stale = useStale(status === 'playing');
  const state = away ? 'away' : stale ? 'catching up' : status === 'playing' || status === 'countdown' ? 'live' : 'getting ready';
  const Icon = away ? Moon : stale ? WifiOff : Wifi;
  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-control border-2 border-line-strong bg-surface" role="group" aria-label={`${name}: ${state}`} data-testid="ak-pane" data-state={state}>
      <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-bold">
        <span className={cx('size-2.5 flex-none rounded-pill', away ? 'bg-line-strong' : stale ? 'bg-warn' : 'bg-good')} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate" aria-hidden="true">{name}</span>
        <Icon size={13} aria-hidden="true" className="flex-none text-ink-2" />
      </div>
      <div className="relative min-h-0 flex-1">
        {children}
        {away && (
          <span className="absolute inset-0 flex items-center justify-center bg-scrim">
            <OtterAvatar look={partner?.otter} size={48} mood="sleepy" animated={false} />
          </span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- same phone

/** Two equal halves on one phone; the top one faces the person sitting opposite. */
export function SplitScreen({ top, bottom, divider }: SplitScreenProps): ReactNode {
  return (
    <div className="grid h-full min-h-0 grid-rows-[minmax(0,1fr)_28px_minmax(0,1fr)]" data-testid="ak-split">
      <div className="min-h-0 rotate-180 touch-none overflow-hidden">{top}</div>
      <div className="flex items-center justify-center overflow-hidden border-y-2 border-line-strong bg-tone-soft text-sm font-bold">{divider}</div>
      <div className="min-h-0 touch-none overflow-hidden">{bottom}</div>
    </div>
  );
}
