// The lobby: three ways to play, what is waiting, and all matches (spec 3.1 and 3.4).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Layers } from 'lucide-react';
import { MatchLobby } from '@/core/match';
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { Card, ListRow } from '@/core/ui';
import { ArcadeLobby, ChallengeButton, newSeed, type ChallengeView, type ModeCard, type RunContext, type Seed } from '@/kits/arcade-kit';
import { HOW_TO, describeComfort, lobby } from '../content';
import { useRopeSweep } from '../data';
import { GAME_ID, RULES_VERSION, VARIANT_ID } from '../rules/constants';
import { roundOf } from '../rules/duel';
import { passGame } from '../rules/game';
import { StartSheet, useBoards, type PassView } from './StartSheet';

const metersOf = (view: PassView): { mine: number; theirs: number } => {
  const seat = view.mySeat ?? 0;
  const { meters } = view.data.state;
  return { mine: meters[seat], theirs: meters[seat === 0 ? 1 : 0] };
};

export function Lobby({ tap, onTapped, onRun }: {
  /** A mode card asked for by `?mode=`. */
  tap: string | null;
  onTapped: () => void;
  onRun: (seed: Seed, context: RunContext) => void;
}) {
  const nav = useNav();
  const partner = usePartner();
  const boards = useBoards();
  const [sheet, setSheet] = useState(false);
  const { running, practising } = boards;
  const name = partner?.name ?? 'your partner';

  const pick = (mode: string): void => {
    if (mode === 'pass') {
      if (running) boards.open(running.id);
      else setSheet(true);
    } else if (mode === 'tide') onRun(newSeed(), { kind: 'free' });
    else if (mode === 'practice') void boards.practise();
  };
  const latest = useRef(pick);
  latest.current = pick;
  const tapped = useRef<string | null>(null);
  useEffect(() => {
    if (!tap) tapped.current = null;
    if (!tap || boards.loading || tapped.current === tap) return;
    tapped.current = tap;
    onTapped();
    latest.current(tap);
  }, [tap, boards.loading, onTapped]);

  const runningLine = running ? lobby.passRunning(roundOf(running.data.state), metersOf(running).mine, name, metersOf(running).theirs) : null;
  const practiceLine = practising ? lobby.practiceRunning(roundOf(practising.data.state), metersOf(practising).mine, metersOf(practising).theirs) : null;
  const modes = useMemo<ModeCard[]>(() => [
    {
      id: 'pass', title: lobby.pass, model: 'async-turns', blurb: runningLine ?? lobby.passBlurb,
      badge: boards.waiting ? lobby.yourTurn : undefined, onSelect: () => latest.current('pass'),
    },
    { id: 'tide', title: lobby.tide, model: 'async-duel', variantId: VARIANT_ID, needsPartner: false, blurb: lobby.tideBlurb, onSelect: () => latest.current('tide') },
    { id: 'practice', title: lobby.practice, model: 'solo', needsPartner: false, blurb: practiceLine ?? lobby.practiceBlurb, onSelect: () => latest.current('practice') },
  ], [runningLine, practiceLine, boards.waiting]);

  return (
    <>
      <ArcadeLobby
        gameId={GAME_ID} modes={modes} howTo={HOW_TO} describeComfort={describeComfort}
        extras={(
          <div className="flex flex-col gap-4">
            {partner && (
              <div className="flex flex-col gap-1.5">
                <ChallengeButton
                  gameId={GAME_ID} variantId={VARIANT_ID} rulesVersion={RULES_VERSION} label={lobby.sendTitle(partner.name)}
                  onPlayNow={(view: ChallengeView) => onRun(view.seed, { kind: 'challenge', challengeId: view.id })}
                />
                <p className="text-center text-sm text-ink-2">{lobby.sendHint}</p>
              </div>
            )}
            <Card padded={false}>
              <ListRow leading={<Layers size={22} />} title={lobby.all} subtitle={lobby.allHint} clamp={false} onClick={() => nav.go('/pass')} />
            </Card>
          </div>
        )}
      />
      <StartSheet open={sheet} onClose={() => setSheet(false)} boards={boards} />
    </>
  );
}

export function RulesText() {
  return (
    <ol className="flex flex-col gap-3">
      {HOW_TO.map((step) => (
        <li key={step.title}><span className="font-bold text-ink">{step.title}.</span> {step.body}</li>
      ))}
    </ol>
  );
}

/** Every board, in the match kit's own lobby; a new one goes through our start sheet, so the opener rule holds. */
export function AllMatches() {
  useRopeSweep();
  const nav = useNav();
  const boards = useBoards();
  const [sheet, setSheet] = useState(false);
  return (
    <>
      <MatchLobby
        game={passGame} tagline={lobby.all} rules={<RulesText />} onNewGame={() => setSheet(true)} onBack={() => nav.go('/', { replace: true })}
      />
      <StartSheet open={sheet} onClose={() => setSheet(false)} boards={boards} />
    </>
  );
}
