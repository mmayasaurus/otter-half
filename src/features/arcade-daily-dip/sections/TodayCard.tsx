import { useState } from 'react';
import { CloudOff, Hand } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { link } from '@/core/nav';
import { useConnection, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { notify } from '@/core/services';
import { Badge, Button, Card, EmptyState, OtterAvatar, Skeleton, toast } from '@/core/ui';
import type { OtterMood } from '@/core/ui';
import { Clam } from '../art/Clam';
import { PoolArt } from '../art/PoolArt';
import { useCeremony } from '../hooks/useCeremony';
import type { Dip } from '../hooks/useDip';
import { useOpenGame } from '../hooks/useDip';
import { useWays } from '../hooks/useWays';
import { scoringRule, typicalLength } from '../logic/catalogView';
import type { DipState } from '../logic/dipState';
import { TIDE_BAND_NAMES } from '../logic/pairScore';
import { GameTile } from './common';

const FEATURE = 'arcade-daily-dip';

function Slot({ who, name, mood, look, status, wiggle, bubble, still, testId }: {
  testId: string; who: Member; name: string; mood: OtterMood; look: 'closed' | 'open' | 'empty'; status: string;
  wiggle?: boolean; bubble?: boolean; still: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-[1_1_7.5rem] flex-col items-center">
      <div className="flex items-end justify-center">
        <OtterAvatar look={who.otter} size={48} mood={mood} className="relative z-10 -mr-3 mb-1" />
        <Clam color={who.color} look={look} wiggle={wiggle} bubble={bubble} still={still} size={84} />
      </div>
      <p className="mt-1.5 max-w-full rounded-control bg-surface px-2.5 py-1 text-center text-sm leading-tight text-ink">
        <span className="block truncate font-bold">{name}</span>
        <span className="block text-ink-2" data-testid={testId}>{status}</span>
      </p>
    </div>
  );
}

function EmptySeat() {
  return (
    <div className="flex min-w-0 flex-[1_1_7.5rem] items-center justify-center">
      <p className="rounded-card border-2 border-dashed border-ink-2 bg-surface px-3 py-3 text-center text-sm text-ink-2">
        A spot for your partner’s shell
      </p>
    </div>
  );
}

const STATUS: Partial<Record<DipState, [mine: string, theirs: string]>> = {
  open: ['Not dipped yet', 'Not dipped yet'],
  unavailable: ['Not dipped yet', 'Not dipped yet'],
  'open-partner-in': ['Not dipped yet', 'Under the shell'],
  'pair-ready': ['Ready to open', 'Ready to open'],
};

export function TodayCard({ dip, onBrowse }: { dip: Dip; onBrowse: () => void }) {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const still = useReducedMotion();
  const { enter } = useWays();
  const open = useOpenGame();
  const ceremony = useCeremony(dip, dip.state === 'pair-seen' ? 'pair' : undefined);
  const [waving, setWaving] = useState(false);

  if (dip.empty) {
    return (
      <Card data-testid="dip-today-empty">
        <EmptyState compact icon="🌊" title="The pool is still filling" body="No dip-ready games are on this phone yet. Everything else below still works." />
      </Card>
    );
  }
  const { view, state } = dip;
  if (!view || !state) return <Skeleton variant="card" height={430} />;

  const known = dip.game !== undefined;
  const say = ceremony?.format ?? dip.format;
  const mine = view.mine ? say(view.mine.score) : '';
  const theirs = view.theirs ? say(view.theirs.score) : '';
  const theirName = partner?.name ?? 'your partner';
  const length = dip.game && typicalLength(dip.game);
  const both = state === 'pair-seen';
  const mineIn = view.mine !== undefined;

  const [myStatus, theirStatus]: [string, string] = both ? [mine, theirs]
    : state === 'sealed' ? [mine, 'Not dipped yet'] : STATUS[state] ?? ['', ''];
  const theirLook = both ? 'open' : state === 'pair-ready' || state === 'open-partner-in' ? 'closed' : 'empty';

  const wave = async (): Promise<void> => {
    if (waving || dip.log.wavedOn(view.raftDay)) return;
    setWaving(true);
    try {
      const sent = await notify.partner({
        feature: FEATURE, kind: 'nudge', title: `${me.name} dipped in today's pool`,
        body: `It is ${dip.gameTitle}. Sealed until you have had a go. No rush.`,
        link: link(FEATURE), key: `${FEATURE}:wave:${view.raftDay}:${me.id}`,
      });
      if (sent !== null) {
        dip.log.markWaved(view.raftDay);
        sfx.play('pop');
        haptics.light();
      }
    } catch {
      toast('The wave did not go out. Try again in a moment.');
    } finally {
      setWaving(false);
    }
  };

  const body = state === 'open' ? (partner ? 'One dip each. Same pool for both of you.' : null)
    : state === 'open-partner-in' ? `${theirName} has dipped. Their score is under the shell.`
      : state === 'sealed' ? (partner ? `Tucked under a clam shell until ${theirName} dips too, or until today ends.` : 'Tucked under a clam shell until today ends.')
        : state === 'pair-ready' ? 'You both dipped. The shells open when you are ready.'
          : state === 'unavailable' ? 'Today’s pool is in a game this phone can’t reach yet. Close and reopen Otter Half to update, then come back.'
            : null;

  return (
    <Card padded="sm" data-testid="dip-today" data-state={state} aria-label="Today's pool" as="section">
      <PoolArt still={still}>
        <div className="px-3 pb-3 pt-4">
          <div className="flex flex-wrap items-end justify-center gap-3">
            <Slot
              testId="dip-mine" who={me} name={me.name} status={myStatus} still={still} look={both ? 'open' : mineIn ? 'closed' : 'empty'}
              mood={state === 'pair-ready' ? 'excited' : both ? 'happy' : 'calm'} wiggle={state === 'pair-ready'} bubble={state === 'sealed'}
            />
            {partner
              ? <Slot testId="dip-theirs" who={partner} name={partner.name} status={theirStatus} still={still} look={theirLook} mood={state === 'pair-ready' ? 'excited' : both || theirLook === 'closed' ? 'happy' : 'sleepy'} wiggle={state === 'pair-ready'} />
              : <EmptySeat />}
          </div>
        </div>
      </PoolArt>

      <div className="px-1 pb-1 pt-4">
        <div className="flex items-center gap-3">
          <GameTile icon={dip.gameIcon} size={48} />
          <div className="min-w-0">
            <p className="text-sm font-bold text-tone">Today’s pool</p>
            <h2 className="font-display text-xl leading-tight text-ink" data-testid="dip-game">{known ? dip.gameTitle : 'A brand-new pool'}</h2>
            {(dip.variant || length) && (
              <p className="text-sm text-ink-2" data-testid="dip-variant">{[dip.variant?.title, length].filter(Boolean).join(' · ')}</p>
            )}
          </div>
        </div>

        {both && ceremony ? (
          <div className="mt-3">
            {ceremony.pair !== undefined && ceremony.band && (
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-display text-2xl text-ink">Pair score {ceremony.pair}</span>
                <Badge tone="cove">{TIDE_BAND_NAMES[ceremony.band]}</Badge>
              </p>
            )}
            <p className="mt-1 text-ink-2">{ceremony.line}</p>
          </div>
        ) : (
          <>
            {known && (state === 'open' || state === 'open-partner-in') && <p className="mt-3 font-bold text-ink">{scoringRule(dip.spec)}</p>}
            {body && <p className="mt-1.5 text-ink-2">{body}</p>}
          </>
        )}
        {!partner && (state === 'open' || state === 'sealed') && (
          <p className="mt-1.5 text-ink-2">Dip solo for now. When your partner joins the Raft, your shells will sit side by side.</p>
        )}

        <div className="mt-4 flex flex-col items-stretch gap-1">
          {(state === 'open' || state === 'open-partner-in') && (
            <>
              <Button block size="lg" onClick={() => open.dip(view)}>Dip in</Button>
              <Button variant="ghost" onClick={() => open.lobby(view.gameId)}>Warm up first</Button>
            </>
          )}
          {state === 'sealed' && (
            <>
              {known && <Button block variant="secondary" onClick={() => open.lobby(view.gameId)}>Practise {dip.gameTitle}</Button>}
              {partner && (dip.log.wavedOn(view.raftDay)
                ? <p className="py-3 text-center text-sm font-bold text-ink-2" role="status">Wave sent</p>
                : <Button variant="ghost" icon={Hand} loading={waving} onClick={() => void wave()}>Send a wave</Button>)}
            </>
          )}
          {state === 'pair-ready' && (
            <Button block size="lg" variant="accent" onClick={() => enter(`/reveal/${view.raftDay}`)}>Open the shells</Button>
          )}
          {both && (
            <>
              {known && <Button block variant="secondary" onClick={() => open.lobby(view.gameId)}>Practise {dip.gameTitle}</Button>}
              <Button variant="ghost" onClick={() => enter(`/reveal/${view.raftDay}`)}>Replay the reveal</Button>
            </>
          )}
          {state === 'unavailable' && <Button block variant="secondary" onClick={onBrowse}>Browse all games</Button>}
        </div>
        {!online && (
          <p className="mt-2 flex items-start gap-2 text-sm text-ink-2" role="status">
            <CloudOff className="mt-0.5 size-4 flex-none" aria-hidden="true" />
            Offline. You can still dip; your result washes in when you are back.
          </p>
        )}
      </div>
    </Card>
  );
}
