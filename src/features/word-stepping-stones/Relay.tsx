// A relay (spec 3.4): one path, a stone each in turn, inside the Match kit's frame.
import { useEffect, useState } from 'react';
import { Hand } from 'lucide-react';
import { sfx, useReducedMotion } from '@/core/fx';
import { MatchShell, useMatch } from '@/core/match';
import { useNav } from '@/core/nav';
import { connection, now, useConnection } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Button, ListRow, toast } from '@/core/ui';
import { useHowTo } from '@/kits/word-play-kit';
import { wordMoment } from '@/kits/word-duo-kit';
import { Controls, Field, Strip, useBoard } from './Board';
import { banks, owns, t, up } from './copy';
import { Finish } from './Finish';
import { MODULE_ID, game } from './game';
import { OfflineChip } from './parts';
import { TOSS_MAX } from './rules';
import type { RelayMove, RelayState } from './rules';
import { countCrossing, setFlags, tellUnderPar } from './store';
import type { Stream } from './store';
import { Gone, Loading, Meanwhile } from './Waiting';

type Live = ReturnType<typeof useMatch<RelayState, RelayMove, { v: 1; x: RelayState['x'] }>>;

function toldMove(match: Live, partner: Member): string | undefined {
  const last = match.lastMove;
  if (!last || last.mine) return undefined;
  const { move } = last;
  if (move.t === 'lay') return t('laid', { p: partner.name, w: up(move.w) });
  return t(move.t === 'back' ? 'steppedBack' : 'tossedToYou', { p: partner.name });
}

function Ending({ id, match, state, partner, fresh, stream }: { id: string; match: Live; state: RelayState; partner: Member; fresh: boolean; stream: Stream }) {
  const nav = useNav();
  const { x, steps, end } = state;
  const crossed = end === 'across';
  const reported = stream.flagsOf(id).reported === true;
  useEffect(() => {
    if (reported) return;
    setFlags(id, { seenAt: now(), reported: true });
    if (!crossed) return;
    if (steps <= x.par) void wordMoment(MODULE_ID, { type: 'together', ref: `relay-par.${id}`, reason: 'relay-par' });
    tellUnderPar(id, x, steps, `/m/${id}`);
  }, [reported, crossed, steps, x, id]);
  const ids = (match.match?.players ?? []) as readonly string[];
  return (
    <div className="flex w-full max-w-md flex-col gap-4">
      <Finish
        thing={id} x={x} crossed={crossed} steps={steps} path={state.path.map((p) => p.w)} owners={state.path.map((p) => ids[p.by] ?? '')}
        ears={state.ears} heading="Our crossing" partner={partner} both fresh={fresh} note={end === 'cap' ? t('capHit') : null}
      />
      <Button block disabled={stream.full.relay} onClick={() => nav.go(`/new?mode=relay&len=${x.len}&dist=${x.tier}`)}>Another relay</Button>
      {stream.full.relay && <p className="text-center text-sm text-ink-2">{t('relayFull')}</p>}
    </div>
  );
}

function Playing({ id, match, state, partner, stream }: { id: string; match: Live; state: RelayState; partner: Member; stream: Stream }) {
  const nav = useNav();
  const { online } = useConnection();
  const howTo = useHowTo(MODULE_ID);
  const still = useReducedMotion();
  const [stuck, setStuck] = useState(false);
  const { x, steps, tosses, lastToss } = state;
  const over = match.status !== 'active';
  const [live] = useState(!over);
  const myTurn = match.myTurn && !over;
  const mySeat = match.mySeat === 1 ? 1 : 0;
  const ids = (match.match?.players ?? []) as readonly string[];

  const play = async (move: RelayMove): Promise<boolean> => {
    if (match.busy) return false;
    setStuck(false);
    // The kit is asked even when the socket looks closed: right after opening the app it may only be on its way.
    const landed = await match.play(move);
    console.info('ZZ play', JSON.stringify(move), landed, connection.get().online);
    if (!landed && !connection.get().online) {
      match.clearMessage(); // our own line says it, next to the stone that is waiting
      setStuck(true);
    }
    if (landed && move.t === 'lay' && move.w === x.target) countCrossing(steps + 1, x.par);
    return landed;
  };
  const board = useBoard({
    thing: id, x, from: x.start, path: state.path.map((p) => p.w), steps, goal: x.target, open: myTurn,
    lay: (w, ears) => play(ears ? { t: 'lay', w, ears } : { t: 'lay', w }),
    back: (ears) => play(ears ? { t: 'back', ears } : { t: 'back' }),
  });
  const toss = async () => {
    if (!(await play({ t: 'toss' }))) return;
    sfx.play('whoosh');
    toast(t('tossed', { p: partner.name }));
  };
  const tossUsed = tosses[mySeat] >= TOSS_MAX;
  const told = toldMove(match, partner);

  return (
    <MatchShell
      game={game} match={match} title={banks(x)} subtitle={over ? undefined : `Relay with ${partner.name}`} padded={false} effects={false} showRematch={false}
      onBack={() => nav.go('/')} onLobby={() => nav.go('/')}
      resign={{ label: t('swim'), title: t('swimAsk'), body: t('swimBody') }}
      menu={(close) => <ListRow leading="📖" title="How to play" onClick={() => { close(); howTo.show(); }} />}
      banner={() => {
        if (over) return { tone: state.end === 'across' ? 'good' : 'neutral', title: state.end === 'across' ? 'Across, together!' : 'Everybody in the water', detail: undefined };
        if (myTurn) return { tone: 'you', title: t('yourStone'), detail: told };
        return { tone: 'them', title: t('theirStone', { ps: owns(partner.name) }), detail: undefined };
      }}
      footer={
        <Controls
          board={board}
          extras={<Button size="sm" variant="ghost" icon={Hand} disabled={!myTurn || tossUsed || lastToss || match.busy} onClick={() => void toss()}>{t('toss')}</Button>}
        />
      }
    >
      {over ? (
        <div className="w-full px-4 pb-4"><div className="mx-auto max-w-md"><Ending id={id} match={match} state={state} partner={partner} fresh={live || stream.flagsOf(id).seenAt === undefined} stream={stream} /></div></div>
      ) : (
        <div className="flex w-full flex-col items-center gap-3">
          <OfflineChip />
          <Strip board={board} />
          {lastToss && !still && <span className="relative h-0" aria-hidden="true"><i className="ss-tossed" data-to={myTurn ? 'me' : 'them'}>🪨</i></span>}
          <div className="flex w-full max-w-md flex-col items-center gap-3 px-4 pb-3">
            <Field board={board} owners={state.path.map((p) => ids[p.by] ?? '')} nameOf={(who) => (who === partner.id ? partner.name : 'you')} label="Our stones" />
            {stuck && myTurn && <p role="alert" className="rounded-card bg-warn-soft px-4 py-2 text-center text-sm font-bold text-ink">{t(online ? 'netBack' : 'needsNet')}</p>}
            {!myTurn && (
              <>
                <p className="nums flex items-center gap-2 text-sm text-ink-2" aria-label={`Far bank, ${up(x.target)}`}>Far bank: <strong className="font-display text-lg tracking-widest text-ink">{up(x.target)}</strong></p>
                <Meanwhile stream={stream} except={id} len={x.len} />
              </>
            )}
          </div>
        </div>
      )}
    </MatchShell>
  );
}

export function Relay({ id, stream }: { id: string; stream: Stream }) {
  const match = useMatch(game, id);
  const { partner } = stream;
  if (match.missing) return <Gone />;
  if (match.loading || !match.state || !partner || stream.loading) return <Loading title="Relay" />;
  return <Playing id={id} match={match} state={match.state} partner={partner} stream={stream} />;
}

