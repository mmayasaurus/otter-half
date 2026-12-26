import { useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { useNav } from '@/core/nav';
import { db, useConnection, useMe, usePartner, usePresence } from '@/core/sdk';
import { Badge, Button, Card, Chip, confirmDialog, formatClock, OtterAvatar, PartnerGate, Screen, toast } from '@/core/ui';
import { PuzzleShimmer, useSealedRound } from '@/kits/word-duo-kit';
import { Drained } from '../components/Gate';
import { BOARDS, COLL, ID } from '../config';
import { pickLine, STYLE_LABEL, VERDICT } from '../data/copy';
import { bankSet } from '../hooks/boards';
import { useArrive } from '../hooks/useArrive';
import { useSetView } from '../hooks/useSets';
import { useTick } from '../hooks/useTick';
import { longestOf, standingOf } from '../logic/score';
import type { RunDoc, SetDoc, TidepoolEntry } from '../logic/types';
import { bankable, playedAt, roundIdOf, type BoardRow } from '../logic/views';

export function SetHub({ setId }: { setId: string }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { set, rows, runOf, loading } = useSetView(setId);
  if (!set) return <Screen title="Tidepool" back={() => nav.go('/')}>{loading ? <PuzzleShimmer /> : <Drained />}</Screen>;
  const standing = partner ? standingOf(set, [me.id, partner.id]) : null;
  const wins = (id: string): number => standing?.wins[id] ?? 0;
  return (
    <Screen title={set.name} subtitle={`${BOARDS[set.board].label} · ${STYLE_LABEL[set.style]}`} back={() => nav.go('/')}>
      <PartnerGate>
        {(them) => (
          <div className="flex flex-col gap-5" data-testid="set-hub">
            <Card className="text-center">
              <div className="flex items-end justify-center gap-4">
                <div><OtterAvatar look={me.otter} size={72} mood="happy" /><p className="font-bold">You</p></div>
                <p className="nums pb-6 font-display text-4xl font-bold" aria-label={`Pools won: you ${wins(me.id)}, ${them.name} ${wins(them.id)}`}>{wins(me.id)}–{wins(them.id)}</p>
                <div><OtterAvatar look={them.otter} size={72} mood="happy" /><p className="max-w-24 truncate font-bold">{them.name}</p></div>
              </div>
              <div className="mt-2 flex justify-center gap-2">
                <Chip size="sm">{set.length === 1 ? 'Single pool' : 'Best of three'}</Chip>
                <Chip size="sm">{set.way === 'live' ? 'Live' : 'Ghost'}</Chip>
              </div>
              {set.status === 'banked' ? <p className="mt-3 text-ink-2">Banked as a solo run.</p> : standing?.winner && <Verdict set={set} setId={setId} winner={standing.winner} meId={me.id} partner={them.name} />}
            </Card>
            <ul className="flex flex-col gap-3">
              {rows.map((row) => <li key={row.n}><Row setId={setId} set={set} row={row} run={runOf(row.n)} partner={them.name} partnerId={them.id} /></li>)}
            </ul>
            <Bank setId={setId} set={set} />
          </div>
        )}
      </PartnerGate>
    </Screen>
  );
}

function Verdict({ set, setId, winner, meId, partner }: { set: SetDoc; setId: string; winner: string; meId: string; partner: string }) {
  if (set.length === 1) return null;
  const word = longestOf(Object.values(set.boards ?? {}).map((b) => b.best[meId] ?? '').filter(Boolean)).toUpperCase();
  const lines = VERDICT[winner === 'draw' ? 'setDrawn' : winner === meId ? 'setWon' : 'setLost'].filter((l) => word || !l.includes('{word}'));
  return <p className="mt-3 font-display text-lg text-balance" data-testid="set-verdict">{pickLine(lines, setId, { partner, word })}</p>;
}

function Countdown({ endsAt }: { endsAt: number }) {
  const at = useTick(500);
  return <span className="nums">{endsAt > at ? `${formatClock(endsAt - at)} left` : "Time's up"}</span>;
}

function Row({ setId, set, row, run, partner, partnerId }: { setId: string; set: SetDoc; row: BoardRow; run?: RunDoc; partner: string; partnerId: string }) {
  const nav = useNav();
  const me = useMe();
  const { online } = usePresence();
  const { round } = useSealedRound<TidepoolEntry>(ID, roundIdOf(setId, row.n), { notify: false });
  const board = set.boards?.[String(row.n)];
  const play = `/set/${setId}/b/${row.n}`;
  const closed = set.status === 'banked';
  const live = set.way === 'live' && !row.ghost;

  let text = '';
  let button: { label: string; to: string; quiet?: boolean } | null = null;
  if (row.state === 'locked') text = `After pool ${row.n - 1}`;
  else if (row.state === 'playing') button = { label: row.overdue ? 'Seal it' : 'Back to the pool', to: play };
  else if (row.state === 'sealed') {
    text = `Sealed until ${partner} plays.`;
    button = { label: 'My words', to: `${play}/result`, quiet: true };
  } else if (row.state === 'revealed') button = { label: run && run.seenAt === undefined ? 'Watch' : 'See again', to: `${play}/result`, quiet: run?.seenAt !== undefined };
  else if (closed) text = 'Left for another tide.';
  else if (row.ghost) {
    text = `${partner}'s ghost is waiting.`;
    button = { label: 'Race it', to: play };
  } else {
    text = 'Fresh water. You set the pace.';
    button = live ? (online ? { label: 'Ready up', to: `/live/${setId}` } : { label: 'Play now and leave a ghost', to: play }) : { label: 'Play', to: play };
  }
  return (
    <Card data-testid={`row-${row.n}`} data-state={row.state}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">{row.state === 'locked' && <Lock size={18} aria-label="Locked" />}Pool {row.n}</h2>
        {row.bonus && <Badge>Just for fun</Badge>}
      </div>
      {board && playedAt(set, me.id, row.n) !== null && (
        <p className="nums">
          You <b>{board.score[me.id] ?? 0}</b> · {partner} <b>{board.score[partnerId] ?? 0}</b>
          <span className="text-ink-2"> · {board.winner === 'draw' ? 'in sync' : board.winner === me.id ? 'yours' : `${partner}'s`}</span>
        </p>
      )}
      {row.state === 'sealed' && round.mine && <p><b className="nums">{round.mine.raw}</b> raw points</p>}
      {row.state === 'playing' && run && <Countdown endsAt={run.endsAt} />}
      {text && <p className="text-ink-2">{text}</p>}
      {button && <Button className="mt-3" block variant={button.quiet ? 'secondary' : 'primary'} onClick={() => nav.go(button.to)}>{button.label}</Button>}
    </Card>
  );
}

function Bank({ setId, set }: { setId: string; set: SetDoc }) {
  const arrive = useArrive();
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const [busy, setBusy] = useState(false);
  const at = useTick(60_000);
  const due = useMemo(() => bankable(set, me.id, partner?.id ?? null, at), [set, me.id, partner?.id, at]);
  const first = useSealedRound<TidepoolEntry>(ID, roundIdOf(setId, 1), { notify: false }).round.mine;
  const second = useSealedRound<TidepoolEntry>(ID, roundIdOf(setId, 2), { notify: false }).round.mine;
  const third = useSealedRound<TidepoolEntry>(ID, roundIdOf(setId, 3), { notify: false }).round.mine;
  if (due.length === 0) return null;
  const bank = async (): Promise<void> => {
    const sure = await confirmDialog({ title: 'Bank it as a solo run?', body: 'Your sealed pools count as solo swims, and the set leaves both your lobbies.', confirmLabel: 'Bank it', cancelLabel: 'Leave it open' });
    if (!sure) return;
    setBusy(true);
    try {
      const entries: Record<string, TidepoolEntry | null> = { [roundIdOf(setId, 1)]: first, [roundIdOf(setId, 2)]: second, [roundIdOf(setId, 3)]: third };
      const fresh = db.get<SetDoc>(COLL.sets, setId)?.data ?? set;
      await bankSet({ setId, set: fresh, me, partner }, (round) => entries[round] ?? null);
      arrive('/');
    } catch (err) {
      console.warn('word-tidepool: banking failed', err);
      toast('That did not go through. Try again in a moment.');
      setBusy(false);
    }
  };
  return (
    <Card variant="flat" className="text-center">
      <p className="mb-3 text-ink-2">{due.length === 1 ? 'A pool of yours has' : 'Pools of yours have'} been waiting for three days.</p>
      <Button variant="secondary" loading={busy} disabled={!online} onClick={() => void bank()}>Bank it as a solo run</Button>
    </Card>
  );
}

