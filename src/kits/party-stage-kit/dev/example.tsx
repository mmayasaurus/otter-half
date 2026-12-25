// The README's example, kept here so it is type-checked and rendered by the tests.
import { useState } from 'react';
import type { JSX } from 'react';
import {
  bubbleState, ChoiceRow, derivePartnerState, popDelay, PromptCard, RevealStage, SealButton, SealedBubble, SessionShell, WaitingPanel,
} from '../index';
import type { Who } from '../index';

const OPTIONS = [{ id: 'fog', label: 'Fog picnic' }, { id: 'dark', label: 'Dark museum' }];
const label = (id: string) => OPTIONS.find((o) => o.id === id)?.label ?? id;

export function ExampleRound(p: {
  me: Who; partner: Who; now: () => number; onExit: () => void; onNext: () => void;
  /** what your game's store knows: sealed answers and server times */
  mine?: { answer: string; at: number }; theirs?: { answer: string; at: number };
  partnerOnline: boolean; onSeal: (answer: string) => void;
}): JSX.Element {
  const [pick, setPick] = useState<string>();
  const { mine, theirs } = p;
  if (mine && theirs) {
    return (
      <SessionShell title="Would you rather" me={p.me} partner={p.partner} onExit={p.onExit}>
        <RevealStage
          key={`${mine.at}:${theirs.at}`}
          me={p.me} partner={p.partner}
          left={<p>{label(mine.answer)}</p>} right={<p>{label(theirs.answer)}</p>}
          answers={{ me: label(mine.answer), partner: label(theirs.answer) }}
          verdict={mine.answer === theirs.answer ? 'twin' : 'split'}
          delayMs={popDelay(Math.max(mine.at, theirs.at), p.now())}
          onDone={p.onNext}
        />
      </SessionShell>
    );
  }
  return (
    <SessionShell
      title="Would you rather" step={0} steps={5} me={p.me} partner={p.partner} onExit={p.onExit}
      partnerState={derivePartnerState({ online: p.partnerOnline, inThisGame: p.partnerOnline, sealed: !!theirs })}
      footer={<SealButton ready={!!pick} sealed={!!mine} onSeal={() => { if (pick) p.onSeal(pick); }} />}
    >
      <PromptCard text="A picnic in fog or a museum with the lights off?" depth={1} />
      <ChoiceRow options={OPTIONS} value={mine?.answer ?? pick} onPick={setPick} disabled={!!mine} />
      <SealedBubble state={bubbleState(!!mine, !!theirs)} who={p.partner} />
      {mine ? (
        <WaitingPanel headline="Sealed. It pops when you're both in." actions={[
          { label: 'Play another round', onPress: p.onNext }, { label: 'Back to the Sandbar', onPress: p.onExit },
        ]} />
      ) : null}
    </SessionShell>
  );
}
