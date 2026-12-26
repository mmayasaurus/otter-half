// One climb on the Match kit.
import { useMemo, useState } from 'react';
import { MatchShell, useMatch } from '@/core/match';
import { useNav } from '@/core/nav';
import { ListRow } from '@/core/ui';
import { MAX_CLIMBS } from '../config';
import { climbGame, type ClimbConfig } from '../game';
import { useBank } from '../hooks/useBank';
import { useMatchAct } from '../hooks/useClimb';
import { useFinish } from '../hooks/useFinish';
import { newClimb } from '../hooks/useStart';
import { useTriviaSessions } from '../hooks/useTriviaSessions';
import { planClimb } from '../logic/plan';
import type { ClimbMove, ClimbState, Seat } from '../logic/types';
import { useSeats } from '../ui/who';
import { ClimbResult, useClimbBoard } from './ClimbBoard';
import { HowSheet } from './sheets';

type ClimbMatchView = ReturnType<typeof useMatch<ClimbState, ClimbMove, ClimbConfig>>;

export function ClimbScreen({ id }: { id: string }) {
  const match = useMatch(climbGame, id);
  const nav = useNav();
  const lobby = (): void => nav.go('/');
  if (!match.match || !match.state || match.mySeat === null) {
    return <MatchShell game={climbGame} match={match} title="Climb" onLobby={lobby} onBack={lobby}>{null}</MatchShell>;
  }
  return <Playing id={id} match={match} state={match.state} mySeat={match.mySeat} seats={match.match.players} lobby={lobby} />;
}

function Playing({ id, match, state, mySeat, seats, lobby }: {
  id: string; match: ClimbMatchView; state: ClimbState; mySeat: Seat; seats: [string, string]; lobby: () => void;
}) {
  const nav = useNav();
  const bank = useBank();
  const people = useSeats(seats);
  const act = useMatchAct(match);
  const trivia = useTriviaSessions();
  const [how, setHow] = useState(false);
  const [again, setAgain] = useState(false);
  const { body, footer, play, status } = useClimbBoard({ id, state, mySeat, act }, people, bank, true);
  const finished = match.status === 'finished';
  const plan = useMemo(() => (finished ? planClimb(id, seats, state, false) : null), [finished, id, seats, state]);
  const finish = useFinish(plan);
  // The last answer gets its moment before the summary.
  const showing = finished && !play.outcome;

  const climbAgain = async (): Promise<void> => {
    if (again) return;
    setAgain(true);
    const started = match.match!.startedAt;
    const open = trivia.climbs.find((m) => m.data.startedAt > started) ?? (trivia.climbs.length >= MAX_CLIMBS ? trivia.climbs[0] : undefined);
    try {
      const next = open?.id ?? await newClimb(trivia.matches, bank);
      if (next) nav.go(`/climb/m/${next}`, { replace: true });
    } catch (error) {
      console.error('[party-trivia] could not start the next climb', error);
    } finally {
      setAgain(false);
    }
  };
  return (
    <>
      <MatchShell game={climbGame} match={match} title="Climb" subtitle={`Step ${state.step} of ${state.cfg.steps}`}
        onLobby={lobby} onBack={lobby} showRematch={false} effects={false}
        banner={(standard) => (showing ? {
          tone: 'good', title: state.end === 'summit' ? 'The top, together' : 'Climb over', detail: state.best ? `Highest step: ${state.best}` : 'The cliff will still be there.',
        } : { tone: finished ? 'neutral' : standard.tone, title: status || standard.title })}
        menu={(close) => <ListRow leading="📖" title="How it works" onClick={() => { close(); setHow(true); }} />}
        resign={{ label: 'Call it here', title: 'Call this climb here?', body: `It ends at step ${state.best} for both of you, and that height counts.` }}
        footer={footer}
        result={showing ? <ClimbResult state={state} finish={finish} primary={{ label: again ? 'Dealing' : 'Climb again', onPress: () => void climbAgain() }} /> : undefined}>
        {showing ? null : <>{body}</>}
      </MatchShell>
      <HowSheet open={how} onClose={() => setHow(false)} />
    </>
  );
}
