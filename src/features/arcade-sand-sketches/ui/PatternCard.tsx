// Under the results of a Tide Pattern: the picture itself, and a way to pass it on sealed. Only sealed: in a chase the
// sender would dip again on a picture they have already seen.
import { useState } from 'react';
import { Mail } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { usePartner } from '@/core/sdk';
import { Button } from '@/core/ui';
import { ChallengeError, createChallenge, type RunResult } from '@/kits/arcade-kit';
import { COPY } from '../content/copy';
import type { Pattern } from '../logic/pattern';
import { Thumb } from '../render/Thumb';
import { patternPicture } from '../render/palette';

export function PatternCard({ run, pattern }: { run: RunResult; pattern: Pattern }) {
  const partner = usePartner();
  return (
    <div className="flex flex-col items-center gap-4" data-testid="ss-pattern-card">
      <figure className="flex flex-col items-center gap-2">
        <Thumb picture={patternPicture(run.seed, pattern.mask)} className="w-40 rounded-xl shadow-card" label="The pattern you uncovered" />
        <figcaption className="text-sm text-ink-2">{COPY.patternLine}</figcaption>
      </figure>
      {partner && run.context.kind === 'free' && <SealIt run={run} name={partner.name} />}
    </div>
  );
}

function SealIt({ run, name }: { run: RunResult; name: string }) {
  const [state, setState] = useState<'ready' | 'busy' | 'sent'>('ready');
  const [problem, setProblem] = useState<string>();
  const send = async (): Promise<void> => {
    setState('busy');
    setProblem(undefined);
    try {
      await createChallenge({
        gameId: run.gameId, variantId: run.variantId, seed: run.seed, rulesVersion: run.rulesVersion, style: 'blind',
        first: { score: run.score, durationMs: run.durationMs, comfort: run.comfort },
      });
      sfx.play('whoosh');
      haptics.light();
      setState('sent');
    } catch (error) {
      if (!(error instanceof ChallengeError)) console.error('[arcade-sand-sketches]', error);
      setProblem(error instanceof ChallengeError && error.code === 'too-many' ? COPY.sealFull : COPY.sealFailed);
      setState('ready');
    }
  };
  if (state === 'sent') return <p className="text-balance text-center font-bold" role="status" data-testid="ss-sealed">{COPY.sealed(name)}</p>;
  return (
    <div className="flex w-full flex-col gap-1.5">
      <Button block variant="secondary" icon={Mail} loading={state === 'busy'} onClick={() => void send()} data-testid="ss-seal">{COPY.sealIt}</Button>
      <p className={problem ? 'text-balance text-center text-sm font-bold text-bad' : 'text-balance text-center text-sm text-ink-2'} role={problem ? 'alert' : undefined}>
        {problem ?? COPY.sealBody(name)}
      </p>
    </div>
  );
}
