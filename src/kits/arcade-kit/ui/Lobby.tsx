// A game's home screen (spec 3.14): today's dip, open challenges, ways to play, bests, rivalry, comfort, how-to.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CircleHelp, Waves } from 'lucide-react';
import { motion } from 'motion/react';
import { go, link as routeTo } from '@/core/nav';
import { usePresence } from '@/core/sdk';
import { useNudge } from '@/core/services';
import { Avatar, Badge, Button, Card, ListRow, OtterAvatar, PartnerGate, Screen, Section, Sheet, WaitingForPartner, cx } from '@/core/ui';
import { approxLabel, getGame, getVariant } from '../catalog';
import { COMFORT_BLURB, KIT_HOW_TO, MODEL_BADGE, copy } from '../copy';
import { useBests, useComfort, useDaily, useKelpTug, useOpenChallenges, usePartnerComfort, useRivalry } from '../hooks';
import { COMFORT_NAME } from '../logic/comfort';
import { dailyLink } from '../logic/links';
import { formatScore } from '../logic/scores';
import type { ArcadeGameId, ArcadeLobbyProps, BestEntry, ComfortLevel, DailyView, ModeCard, ScoreSpec } from '../types';
import { Clam, Crown } from './art';
import { OpenChallengesList } from './Challenge';
import { ComfortMark, nameOf, useCalm, usePeople } from './common';
import { dailyLine } from './lines';
import { HowToList } from './Shell';
import { ComfortPicker, GameIcon } from './Small';

const BESTS_SHOWN = 3;

/** Today's dip. A dip that is in but not open never shows a score. */
export function DipCard({ view }: { view: DailyView }) {
  const { partner } = usePeople();
  const game = getGame(view.gameId);
  const variant = getVariant(view.gameId, view.variantId);
  const waiting = !!view.mine && (!view.revealed || !!view.unopened);
  return (
    <Card tone="play" onClick={() => go(dailyLink(view))} data-testid="ak-dip-card">
      <span className="flex items-center gap-3 text-left">
        {waiting ? <Clam open={false} still size={64} /> : <GameIcon gameId={view.gameId} size={56} />}
        <span className="min-w-0 flex-1">
          <span className="flex min-h-6 items-center justify-between gap-2">
            <span className="text-sm font-bold text-tone">{copy.daily.when(approxLabel(variant.approxSeconds))}</span>
            {view.canPlay && <Badge tone="play" variant="solid">{copy.daily.dipIn}</Badge>}
          </span>
          <span className="block font-display text-lg leading-tight">{copy.daily.card(game.title, variant.title.toLowerCase())}</span>
          <span className="mt-0.5 block text-sm text-ink-2">{view.unopened ? copy.daily.unopened : dailyLine(view, partner?.name)}</span>
        </span>
      </span>
    </Card>
  );
}

// ---------------------------------------------------------------- mode cards

function ModeBests({ gameId, variantId }: { gameId: ArcadeGameId; variantId: string }) {
  const { partner } = usePeople();
  const bests = useBests(gameId, variantId);
  const spec = getVariant(gameId, variantId).score;
  const parts = [
    bests.mine && `Best ${formatScore(spec, bests.mine.score)}`,
    bests.partner && `${nameOf(partner)} ${formatScore(spec, bests.partner.score)}`,
  ].filter(Boolean);
  return parts.length ? <span className="mt-1 block text-sm font-bold nums">{parts.join(' · ')}</span> : null;
}

function ModeButton({ mode, gameId, order, peeking, here, onPick }: {
  mode: ModeCard; gameId: ArcadeGameId; order: number; peeking: boolean; here: boolean; onPick: () => void;
}) {
  const { partner } = usePeople();
  const calm = useCalm();
  return (
    <motion.div
      className="relative" initial={{ opacity: 0, y: calm ? 0 : 14 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: calm ? 0.15 : 0.28, delay: calm ? 0 : order * 0.04 }}
    >
      {peeking && partner && (
        <span className="absolute -top-9 right-6" aria-hidden="true"><OtterAvatar look={partner.otter} size={48} mood="happy" /></span>
      )}
      <Card onClick={onPick} disabled={!!mode.disabledReason} className="relative" data-testid={`ak-mode-${mode.id}`}>
        <span className="block text-left">
          <span className="flex items-start gap-2">
            <span className="min-w-0 flex-1 font-display text-lg leading-tight">{mode.title}</span>
            {mode.badge && <Badge tone="accent" variant="solid">{mode.badge}</Badge>}
          </span>
          <span className="mt-0.5 block text-ink-2">{mode.disabledReason ?? mode.blurb}</span>
          {mode.variantId && <ModeBests gameId={gameId} variantId={mode.variantId} />}
          <span className="mt-2 flex items-center gap-2">
            <Badge tone="play">{MODEL_BADGE[mode.model]}</Badge>
            {mode.needsPartnerOnline && partner && (
              <span className="flex items-center gap-1.5 text-sm text-ink-2">
                <span className={cx('size-2.5 rounded-pill', here ? 'bg-good' : 'bg-line-strong')} aria-hidden="true" />
                {peeking ? copy.lobby.here(partner.name) : here ? copy.lobby.around(partner.name) : copy.lobby.asleep(partner.name)}
              </span>
            )}
          </span>
        </span>
      </Card>
    </motion.div>
  );
}

// ---------------------------------------------------------------- bests and rivalry

function BestCell({ entry, spec, crown, name }: { entry: BestEntry | undefined; spec: ScoreSpec; crown: boolean; name: string }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-xs font-bold text-ink-2">{name}</span>
      {entry ? (
        <span className="flex items-center gap-1 font-display text-lg leading-tight nums">
          {crown && <><Crown size={16} /><span className="sr-only">{copy.results.raftBadge}</span></>}
          {formatScore(spec, entry.score)}
          <span className="text-sm text-ink-2"><ComfortMark level={entry.comfort} /></span>
        </span>
      ) : <span className="block text-sm text-ink-2">{copy.lobby.noBest}</span>}
    </span>
  );
}

function BestRow({ gameId, variantId }: { gameId: ArcadeGameId; variantId: string }) {
  const { me, partner } = usePeople();
  const { mine, partner: theirs, raft } = useBests(gameId, variantId);
  const variant = getVariant(gameId, variantId);
  return (
    <div className={cx('grid items-end gap-3 border-t border-line px-4 py-2.5 first:border-t-0', partner ? 'grid-cols-[1fr_1fr_1fr]' : 'grid-cols-[1fr_1fr]')}>
      <span className="self-center font-bold">{variant.title}</span>
      <BestCell entry={mine} spec={variant.score} crown={!!raft && raft === mine} name={me?.name ?? 'You'} />
      {partner && <BestCell entry={theirs} spec={variant.score} crown={!!raft && raft === theirs} name={partner.name} />}
    </div>
  );
}

function RivalryLine({ gameId }: { gameId: ArcadeGameId }) {
  const { me, partner } = usePeople();
  const calm = useCalm();
  const r = useRivalry(gameId);
  const week = useKelpTug();
  if (!partner || r.myWins + r.partnerWins + r.ties + r.coopWins === 0) return null;
  const extra = [r.ties > 0 && copy.lobby.ties(r.ties), r.coopWins > 0 && copy.lobby.coop(r.coopWins)].filter(Boolean).join(' · ');
  const captain = week.captainLastWeek === me?.id ? me : week.captainLastWeek === partner.id ? partner : null;
  return (
    <Card variant="flat" padded="sm" data-testid="ak-rivalry">
      <div className="flex items-center gap-3">
        <svg viewBox="0 0 30 34" width="30" height="34" aria-hidden="true" className="flex-none">
          <path d="M5 2 V32" stroke="var(--oh-shell)" strokeWidth="3.5" strokeLinecap="round" />
          <motion.path
            d="M6 5 C14 1 19 10 28 6 C25 12 25 14 28 20 C19 23 14 15 6 19 Z" fill="var(--oh-good)"
            style={{ originX: 0 }}
            animate={calm ? { scaleX: 1 } : { scaleX: [1, 0.86, 1], skewY: [0, 5, 0] }}
            transition={calm ? { duration: 0 } : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          />
        </svg>
        <div className="min-w-0">
          <p className="truncate font-display text-lg leading-tight nums">{copy.lobby.rivalry(r.myWins, partner.name, r.partnerWins)}</p>
          {extra && <p className="text-sm text-ink-2 nums">{extra}</p>}
          {captain && (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-2"><Avatar member={captain} size={20} decorative />{copy.lobby.captain}: {captain.name}</p>
          )}
        </div>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- the screen

type Ask = { kind: 'gate' | 'away'; mode: ModeCard } | null;

function AwaySheet({ gameId, mode, solo, onClose }: { gameId: ArcadeGameId; mode: ModeCard; solo: ModeCard | undefined; onClose: () => void }) {
  const { me, partner } = usePeople();
  const nudge = useNudge(`ak:live:${gameId}`);
  return (
    <WaitingForPartner
      partner={partner} title={mode.title} body={copy.live.away(nameOf(partner))} nudged={!nudge.can} nudgeLabel={copy.live.nudge}
      onNudge={() => nudge.send({
        feature: gameId, title: copy.live.nudgeTitle(nameOf(me), getGame(gameId).title), body: copy.live.nudgeBody, link: routeTo(gameId),
      })}
      action={(
        <>
          {solo && <Button size="sm" onClick={() => { onClose(); solo.onSelect(); }}>{copy.live.solo}</Button>}
          <Button size="sm" variant="ghost" onClick={() => { onClose(); mode.onSelect(); }}>{copy.live.waitThere}</Button>
        </>
      )}
    />
  );
}

export function ArcadeLobby({ gameId, modes, hero, extras, howTo = [], describeComfort }: ArcadeLobbyProps): ReactNode {
  const game = getGame(gameId);
  const { partner } = usePeople();
  const presence = usePresence();
  const daily = useDaily();
  const [level] = useComfort(gameId);
  const theirLevel = usePartnerComfort(gameId);
  const open = useOpenChallenges({ gameId });
  const [sheet, setSheet] = useState<'comfort' | 'how' | null>(null);
  const [ask, setAsk] = useState<Ask>(null);
  const steps = useMemo(() => [...howTo, ...KIT_HOW_TO], [howTo]);
  const solo = modes.find((m) => m.model === 'solo' && !m.disabledReason);
  const inGame = presence.online && !!presence.at?.startsWith(`/f/${gameId}`);
  const describe = describeComfort ?? ((l: ComfortLevel) => [COMFORT_BLURB[l]]);

  const pick = (mode: ModeCard): void => {
    if (!partner && (mode.needsPartner ?? mode.model !== 'solo')) setAsk({ kind: 'gate', mode });
    else if (partner && mode.needsPartnerOnline && !presence.online) setAsk({ kind: 'away', mode });
    else mode.onSelect();
  };

  return (
    <Screen title={game.title} subtitle={game.genre} tone="play" actions={<GameIcon gameId={gameId} size={40} />}>
      <div className="flex flex-col gap-5 pt-3" data-testid="ak-lobby">
        {hero}
        {daily?.gameId === gameId && <DipCard view={daily} />}
        {open.length > 0 && <Section title={copy.list.title}><OpenChallengesList gameId={gameId} /></Section>}
        <Section title={copy.lobby.modes}>
          <div className="flex flex-col gap-3">
            {modes.map((mode, i) => (
              <ModeButton
                key={mode.id} mode={mode} gameId={gameId} order={i} here={presence.online}
                peeking={inGame && mode.model.startsWith('live')} onPick={() => pick(mode)}
              />
            ))}
          </div>
        </Section>
        {game.variants.length > 0 && (
          <Section title={copy.lobby.bests}>
            <Card padded={false}>{game.variants.slice(0, BESTS_SHOWN).map((v) => <BestRow key={v.id} gameId={gameId} variantId={v.id} />)}</Card>
          </Section>
        )}
        <RivalryLine gameId={gameId} />
        {extras}
        <Card padded={false}>
          <div data-testid="ak-comfort-row">
            <ListRow
              leading={<Waves size={22} />} title={copy.comfort.title} chevron clamp={false} onClick={() => setSheet('comfort')}
              subtitle={partner ? copy.lobby.comfortBoth(COMFORT_NAME[level], partner.name, COMFORT_NAME[theirLevel]) : <ComfortMark level={level} word />}
            />
          </div>
          <ListRow leading={<CircleHelp size={22} />} title={copy.lobby.howTo} chevron onClick={() => setSheet('how')} />
        </Card>
      </div>

      <Sheet open={sheet === 'comfort'} onClose={() => setSheet(null)} title={copy.comfort.title} tone="play">
        <ComfortPicker gameId={gameId} describe={describe} />
      </Sheet>
      <Sheet open={sheet === 'how'} onClose={() => setSheet(null)} title={copy.lobby.howTo} tone="play">
        <HowToList steps={steps} />
      </Sheet>
      <Sheet open={ask !== null} onClose={() => setAsk(null)} label={ask?.mode.title ?? copy.lobby.modes} tone="play">
        {ask?.kind === 'gate' && <PartnerGate partner={partner} />}
        {ask?.kind === 'away' && <AwaySheet gameId={gameId} mode={ask.mode} solo={solo} onClose={() => setAsk(null)} />}
      </Sheet>
    </Screen>
  );
}
