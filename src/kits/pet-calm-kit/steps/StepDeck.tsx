// A short run of step cards inside one session. Leaving at any point still reports what was done.
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import '../calm.css';
import { STEP_COPY } from '../copy';
import { useStepPrefs } from '../prefs';
import { SafetyNote } from '../SafetyNote';
import { useSession } from '../session/useSession';
import type { StepDeckProps } from '../types';
import { deckInit, deckIsLast, deckReduce, deckSummary, emptyDeckSummary, type DeckAction, type DeckState } from './deck';
import { StepCard } from './StepCard';

/** Once the deck is over, a timer still running on its last card makes no more sound. */
const SILENT = { sound: false, haptics: false };

export function StepDeck(props: StepDeckProps) {
  // A deck with nothing in it is over before it begins.
  return props.steps.length === 0 ? <EmptyDeck onDone={props.onDone} /> : <Deck {...props} />;
}

function EmptyDeck({ onDone }: Pick<StepDeckProps, 'onDone'>) {
  const told = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (told.current) return;
    told.current = true;
    done.current(emptyDeckSummary(now()));
  }, []);
  return null;
}

function Deck({ steps, safety, autoAdvance, keepAwake, countAfterSec, resumeKey, renderExtra, onDone, onExit }: StepDeckProps) {
  const reduced = useReducedMotion();
  const [prefs, setPrefs] = useStepPrefs();
  const [deck, setDeck] = useState<DeckState>(() => deckInit(steps));
  const deckRef = useRef(deck);

  const session = useSession({
    plannedSec: 0,
    countAfterSec,
    keepAwake,
    whenHidden: 'pause',
    resumeKey,
    onFinish: (s) => {
      const d = deckRef.current;
      onDone(deckSummary(d, d.passedLast ? { ...s, endedBy: 'finished' } : s));
    },
  });
  const { start, stop, resume, autoPaused } = session;

  useEffect(() => start(), [start]);

  // The clock waits while the page is hidden and picks up when the person is looking again.
  useEffect(() => {
    if (!autoPaused) return;
    const back = () => {
      if (document.visibilityState === 'visible') resume();
    };
    back();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [autoPaused, resume]);

  const act = (action: DeckAction) => {
    const next = deckReduce(deckRef.current, action);
    if (next === deckRef.current) return;
    deckRef.current = next;
    setDeck(next);
    if (next.passedLast) stop();
  };

  // Once the deck is over its last card stays up until the caller moves on.
  const index = Math.min(deck.index, steps.length - 1);
  const step = steps[index];
  if (!step) return null;

  return (
    <div className="flex w-full flex-1 flex-col gap-2" data-deck={session.state} data-still={reduced ? 'true' : undefined}>
      {safety && index === 0 && <SafetyNote kind={safety} compact />}
      <div key={step.id} className="pck-fade flex flex-1 flex-col">
        <StepCard
          title={step.title}
          body={step.body}
          seconds={step.seconds}
          timeline={step.timeline}
          alt={step.alt}
          altOn={prefs.altOn}
          onAltChange={(altOn) => setPrefs({ altOn })}
          otterPose={step.otterPose}
          step={{ index, total: steps.length }}
          autoAdvance={autoAdvance}
          cues={deck.passedLast ? SILENT : undefined}
          nextLabel={deckIsLast(deck) || deck.passedLast ? STEP_COPY.done : undefined}
          onNext={() => act({ type: 'next' })}
          onSkip={step.skippable === false ? undefined : () => act({ type: 'skip' })}
          onBack={index > 0 ? () => act({ type: 'back' }) : undefined}
        >
          {renderExtra?.(step, index)}
        </StepCard>
      </div>
      {onExit && (
        <div className="flex justify-center">
          <Button
            variant="ghost"
            onClick={() => {
              stop();
              onExit();
            }}
          >
            {STEP_COPY.finish}
          </Button>
        </div>
      )}
    </div>
  );
}
