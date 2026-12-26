// Both answers are in and I have not looked yet. The opening itself belongs to the seal kit.
import { useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { Button, Card } from '@/core/ui';
import { SyncWave } from '@/kits/us-common-kit';
import { SealedPairView } from '@/kits/us-seal-kit';
import type { PairState } from '@/kits/us-seal-kit';
import type { Prompt } from '@/kits/us-prompt-kit';
import { ClamPair } from '../art';
import { LINES } from '../copy';
import type { TideAnswer, TideDay } from '../model';
import type { Sides } from '../pairs';
import type { Pair } from '../store';
import { useTide } from '../tide';
import { AnswerBody } from './Answer';

const AUTO_OPEN_MS = 400;
const OPEN_LABEL = 'Open together';

export function Ready({ day, prompt, state, pair, sides, autoOpen, onOpened }: {
  day: TideDay; prompt: Prompt; state: PairState<TideAnswer>; pair: Pair; sides: Sides; autoOpen: boolean; onOpened(): void;
}): ReactElement {
  const { me, partner, partnerName } = useTide();
  const bringing = sides.theirs.live && !sides.theirs.body;
  // The ceremony needs both answers in the original pair. After a take-back one of them lives in a later attempt.
  const ceremony = useRef(state.status !== 'revealed');
  const canPlay = ceremony.current && !!state.mine && !state.mine.removed && !!state.theirs && !state.theirs.removed;

  // I just pressed "Tuck it in and open". The kit's view opens itself; the plain stand-in below needs its own timer.
  const plainOpen = autoOpen && !bringing && !canPlay;
  const open = useRef(() => undefined as void);
  useEffect(() => {
    open.current = () => { pair.markSeen(); onOpened(); };
  });
  useEffect(() => {
    if (!plainOpen) return undefined;
    const timer = setTimeout(() => open.current(), AUTO_OPEN_MS);
    return () => clearTimeout(timer);
  }, [plainOpen]);

  if (bringing) {
    return (
      <Card variant="flat">
        <p role="status" className="flex items-center justify-center gap-3 py-3 text-center font-display text-lg text-ink">
          <SyncWave pending size={26} />{LINES.bringing}
        </p>
      </Card>
    );
  }
  return (
    <div>
      {canPlay ? (
        <SealedPairView
          state={state} actions={pair} allowSendNow={false} openAfterMs={autoOpen ? AUTO_OPEN_MS : undefined} quiet={day.depth >= 3} labels={{ open: OPEN_LABEL }} onRevealed={onOpened}
          renderBody={(body, by) => <AnswerBody body={body} prompt={prompt} by={by === me.id ? me : partner} mine={by === me.id} />}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <ClamPair
            mine={{ member: me, name: 'You', state: sides.mine.live ? 'sealed' : 'dim', mood: 'happy', label: 'Your clamshell' }}
            theirs={{ member: partner, name: partnerName, state: sides.theirs.live ? 'sealed' : 'dim', mood: 'happy', label: `${partnerName}'s clamshell` }}
          />
          <p className="text-center font-display text-xl text-ink">{LINES.readyMine}</p>
          <Button block size="lg" variant="accent" onClick={() => open.current()}>{OPEN_LABEL}</Button>
        </div>
      )}
    </div>
  );
}
