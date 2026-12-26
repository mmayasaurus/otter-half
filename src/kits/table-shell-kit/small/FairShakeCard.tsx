import { useState, type ReactElement, type ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { FairSeal } from '@/kits/table-core-kit';
import { Button, Card } from '@/core/ui';

type Check = { state: 'idle' | 'busy' | 'bad' } | { state: 'ok'; n: number };

export function FairShakeCard({ fair, children }: { fair: FairSeal; children?: ReactNode }): ReactElement {
  const [check, setCheck] = useState<Check>({ state: 'idle' });
  const run = (): void => {
    setCheck({ state: 'busy' });
    fair.verify().then(
      (r) => setCheck(r.ok ? { state: 'ok', n: r.commitsChecked } : { state: 'bad' }),
      () => setCheck({ state: 'bad' }),
    );
  };
  return (
    <Card variant="flat" className="flex flex-col gap-3">
      <p className="text-sm text-ink-2">
        One shake of the seed decides every shuffle and roll of a game. These four sea words are its fingerprint: the same on both your phones.
      </p>
      <ul className="grid grid-cols-2 gap-2" aria-label="Sea words">
        {fair.words.map((w, i) => (
          <li key={`${i}${w}`} className="rounded-control bg-surface-2 px-3 py-2 text-center font-display text-lg">{w}</li>
        ))}
      </ul>
      <Button variant="secondary" block icon={ShieldCheck} loading={check.state === 'busy'} onClick={run}>Check it</Button>
      <p role="status" className="text-sm empty:hidden">
        {check.state === 'ok' && `Every shuffle and roll checks out. ${check.n} ${check.n === 1 ? 'move' : 'moves'} replayed.`}
        {check.state === 'bad' && "This game didn't replay cleanly on this phone. The result stands; try again when you're both online."}
      </p>
      {children}
    </Card>
  );
}
