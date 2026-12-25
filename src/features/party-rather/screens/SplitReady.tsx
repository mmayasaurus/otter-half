// Before a storm: three rules, two otters, one button (spec 3.7).
import { Button, Card } from '@/core/ui';
import { PartnerOtter } from '@/kits/party-stage-kit';
import { usePair } from '../hooks/usePair';
import type { SplitPace } from '../logic/run';

const RULES: Record<SplitPace, string> = {
  brisk: '20 pairs. Three seconds each.', easy: '20 pairs. Five seconds each.', untimed: '20 pairs. No clock on yours.',
};

export function SplitReady({ pace, together }: { pace: SplitPace; together: boolean }) {
  const { me, partner, other } = usePair();
  return (
    <Card>
      <div className="flex items-end justify-center gap-3 pb-4 pt-2">
        <PartnerOtter who={me} size={88} mood="curious" silent />
        <span className={partner ? undefined : 'opacity-50'}><PartnerOtter who={other} size={88} mood={together ? 'curious' : 'idle'} silent /></span>
      </div>
      <ul className="flex flex-col gap-2 text-center text-[1.125rem] font-semibold leading-snug">
        <li>{RULES[pace]}</li>
        <li>Swipe or tap the one you&apos;d pick.</li>
        <li>No guessing. No thinking.</li>
      </ul>
      {together ? <p role="status" className="mt-4 rounded-pill bg-accent-soft px-4 py-2 text-center text-sm font-bold text-ink">{other.name} is ready too</p> : null}
    </Card>
  );
}

export function StartButton({ together, onStart }: { together: boolean; onStart: () => void }) {
  return <Button size="lg" block onClick={onStart}>{together ? 'Start together' : 'Start'}</Button>;
}
