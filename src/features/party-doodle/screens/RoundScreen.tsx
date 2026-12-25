// /m/:id: guess, floating or result, always read from the round itself (spec 3.3).
import { useEffect, useMemo } from 'react';
import { useNav } from '@/core/nav';
import { now, useConnection, useMe } from '@/core/sdk';
import { Button } from '@/core/ui';
import { RESTING_LINE, useResting } from '../hooks/useResting';
import { useRt } from '../hooks/useRt';
import { isOpen } from '../logic/set';
import { lobbyBuckets, monthBefore, roundView, utcMonth } from '../logic/views';
import { useMonths } from '../store/gallery';
import { useRound, useRounds } from '../store/rounds';
import { useSets } from '../store/sets';
import { DriftedAway, PageWidth, PaperSkeleton, RoundShell } from '../ui/Page';
import { DoodleCard } from './DoodleCard';
import { FloatingView } from './FloatingView';
import { GuessView } from './GuessView';
import { roundFrame } from '../ui/Page';

const NONE: ReadonlySet<string> = new Set();

export function RoundScreen({ id }: { id: string }) {
  const nav = useNav();
  const me = useMe();
  const { status, round, play, takeBack } = useRound(id);
  const { rounds } = useRounds();
  const { online, syncing } = useConnection();
  const { sets } = useSets();
  const finishedAt = round?.finishedAt ?? null;
  const months = useMemo(() => {
    const m = utcMonth(finishedAt ?? now());
    return finishedAt === null ? [m, monthBefore(m)] : [m];
  }, [finishedAt]);
  const { rows, loading: monthsLoading } = useMonths(months);
  const row = rows.find((r) => r.id === id);
  const ids = useMemo(() => [round?.config.cardId ?? row?.cardId, ...rounds.filter((r) => r.status === 'active').map((r) => r.config.cardId)], [round, row, rounds]);
  const { resting, loading: checking } = useResting(ids);
  const rt = useRt(id, round?.iDraw ? 'draw' : 'guess');

  const openSets = useMemo(() => new Set(sets.filter((s) => isOpen(s.set, now())).map((s) => s.id)), [sets]);
  const setId = round?.config.set?.id;
  const inSet = round?.status === 'active' && setId && openSets.has(setId) ? setId : null;
  useEffect(() => {
    if (inSet) nav.go(`/set/${inSet}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inSet]);
  const elsewhere = status === 'missing' && row ? `/d/${row.month}/${row.id}` : null;
  useEffect(() => {
    if (elsewhere) nav.go(elsewhere, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elsewhere]);

  const waiting = <RoundShell><PageWidth><PaperSkeleton line="Unrolling the page." /></PageWidth></RoundShell>;
  if (inSet || elsewhere || status === 'loading' || (round && checking)) return waiting;
  if (!round) {
    return monthsLoading || (online && syncing) ? waiting : <RoundShell><DriftedAway /></RoundShell>;
  }
  const buckets = lobbyBuckets(rounds, { resting, seen: NONE, openSets });
  switch (roundView(round, resting)) {
    case 'gone': return <RoundShell><DriftedAway /></RoundShell>;
    case 'resting': return <RoundShell><DriftedAway title={RESTING_LINE} /></RoundShell>;
    case 'floating': return <FloatingView round={round} rt={rt} takeBack={takeBack} floating={buckets.floating.length} />;
    case 'guess': return <GuessView key={round.id} round={round} play={play} rt={rt} frame={roundFrame} />;
    case 'result': {
      const next = buckets.forMe.find((r) => r.id !== id);
      return (
        <RoundShell
          partnerState={rt.partnerState}
          footer={(
            <div className="flex flex-col gap-1">
              {!round.iDraw && next
                ? <Button block size="lg" onClick={() => nav.go(`/m/${next.id}`, { replace: true })}>Next doodle</Button>
                : <Button block size="lg" onClick={() => nav.go('/draw', { replace: true })}>{round.iDraw ? 'Draw another' : 'Draw one back'}</Button>}
              <Button block variant="ghost" onClick={() => nav.go('/', { replace: true })}>Back to the lobby</Button>
            </div>
          )}
        >
          <DoodleCard key={`${me.id}-${round.id}`} round={round} row={row} onRemoved={() => nav.go('/gallery', { replace: true })} />
        </RoundShell>
      );
    }
  }
}
