// Dares go out once per round: a line from the list, or just the rack itself.
import { useState } from 'react';
import { Send } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useConnection } from '@/core/sdk';
import { Button, cx, toast } from '@/core/ui';
import { TEASES } from '../data/copy';
import { sendChallenge, type RoundRef } from '../hooks/rounds';

const NONE = 'No message';

export function ChallengePanel({ ref: round }: { ref: RoundRef }) {
  const { online } = useConnection();
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { challenge } = round.round;
  if (!round.partner) return null;
  if (challenge) {
    return <div className="mt-4 border-t border-line pt-3" role="status" data-testid="challenge-sent"><p className="font-bold">Challenge sent</p>{challenge.tease && <p className="text-ink-2">“{challenge.tease}”</p>}</div>;
  }
  const send = async (): Promise<void> => {
    setBusy(true);
    try {
      await sendChallenge(round, pick);
      sfx.play('whoosh');
    } catch (err) {
      console.warn('word-flotsam: the challenge did not go out', err);
      toast('That did not go out. Try again in a moment.');
    }
    setBusy(false);
  };
  return (
    <section className="mt-4 border-t border-line pt-3" data-testid="challenge">
      <h3 className="font-display text-lg font-bold">Send it as a challenge</h3>
      <div className="-mx-4 my-2 flex snap-x gap-2 overflow-x-auto px-4 pb-2" role="radiogroup" aria-label="Message">
        {[NONE, ...TEASES].map((text) => {
          const value = text === NONE ? null : text;
          return (
            <button
              key={text} type="button" role="radio" aria-checked={pick === value} onClick={() => setPick(value)}
              className={cx('min-h-11 max-w-56 shrink-0 snap-start rounded-control border-2 px-3 py-1.5 text-left text-sm font-bold', pick === value ? 'border-primary bg-primary-soft' : 'border-line bg-surface')}
            >
              {text}
            </button>
          );
        })}
      </div>
      <Button block icon={Send} loading={busy} disabled={!online} onClick={() => void send()}>Send to {round.partner.name}</Button>
      {!online && <p className="mt-2 text-center text-sm text-ink-2">Challenges need a connection.</p>}
    </section>
  );
}
