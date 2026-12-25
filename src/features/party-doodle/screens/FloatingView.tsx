// My doodle is out there (spec 3.3 "floating").
import { useEffect, useState } from 'react';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Button, Menu, confirmDialog, toast } from '@/core/ui';
import { DrawingReplay, DrawingThumb, defaultAlt, useStoredDrawingState } from '@/kits/party-canvas-kit';
import { barnacle } from '@/kits/party-play-kit';
import { WaitingPanel } from '@/kits/party-stage-kit';
import { MAX_FLOATING } from '../config';
import { FLOATING } from '../content/lines';
import type { Rt } from '../hooks/useRt';
import { wordOf } from '../logic/secret';
import type { RoundView } from '../logic/types';
import { capitalised } from '../logic/words';
import { rememberDrawing } from '../store/gallery';
import type { UseRound } from '../store/rounds';
import { GuessBubbles } from '../ui/GuessBubbles';
import { PageWidth, PaperSkeleton, roundFrame } from '../ui/Page';
import { ClueCards } from './GuessView';

export function FloatingView({ round, rt, takeBack, floating }: { round: RoundView; rt: Rt; takeBack: UseRound['takeBack']; floating: number }) {
  const nav = useNav();
  const me = useMe();
  const { config, state } = round;
  const { drawing } = useStoredDrawingState(config.ink?.coll ?? '', config.ink?.id);
  const [replay, setReplay] = useState(false);
  useEffect(() => { if (drawing) rememberDrawing(config.rid, drawing); }, [drawing, config.rid]);
  const word = capitalised(wordOf(round) ?? '');
  const full = floating >= MAX_FLOATING;

  const back = async (): Promise<void> => {
    if (!(await confirmDialog({ title: 'Take this doodle back?', body: 'It leaves both phones. The run stays as it is.', confirmLabel: 'Take it back', danger: true }))) return;
    if (await takeBack()) {
      toast('Back on shore. Nobody saw a thing.');
      nav.go('/', { replace: true });
    } else toast('Too late for that one, or no connection.', { tone: 'warn' });
  };
  const alt = drawing ? defaultAlt(drawing, me.name) : '';
  return roundFrame({
    partnerState: rt.partnerState,
    menu: round.moveCount === 0 ? <Menu label="More" items={[{ label: 'Take it back', danger: true, onSelect: () => void back() }]} /> : undefined,
    children: (
      <div className="flex flex-col items-center gap-4" data-testid="floating">
        <h2 className="text-center font-display text-3xl break-words text-ink">{word}</h2>
        {config.kind === 'clue' ? <ClueCards words={config.clue ?? []} />
          : !drawing ? <PageWidth><PaperSkeleton /></PageWidth>
            : replay ? <PageWidth><DrawingReplay drawing={drawing} alt={alt} skippable tipColor={me.color} /></PageWidth>
              : (
                <button type="button" aria-label="Play my doodle back" onClick={() => setReplay(true)} className="rounded-card">
                  <DrawingThumb drawing={drawing} size={280} alt={alt} />
                </button>
              )}
        <p className="text-center font-display text-lg text-ink-2">{barnacle.pick(config.rid, FLOATING)}</p>
        <GuessBubbles guesses={state.guesses} />
        {full ? (
          <WaitingPanel headline="Five doodles are floating. That's a full tide." actions={[
            { label: 'Write a bottle', onPress: () => nav.go('/bottles') }, { label: 'Open the gallery', onPress: () => nav.go('/gallery') },
          ]} />
        ) : (
          <div className="flex w-full flex-col gap-2">
            <Button block onClick={() => nav.go('/draw')}>Draw another</Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => nav.go('/bottles')}>Write a bottle</Button>
              <Button variant="secondary" onClick={() => nav.go('/gallery')}>Open the gallery</Button>
            </div>
          </div>
        )}
      </div>
    ),
  });
}
