// The end of an Endless run when the arcade's catalog does not keep its records: our own card with the same facts.
import type { Member } from '@/core/sdk';
import { Badge, Button, Card, Screen } from '@/core/ui';
import { copy } from '../content';
import type { CoreState } from '../logic/types';
import { ShorePicture } from './art';

export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-control bg-surface-2 px-3 py-2 text-center">
      <dt className="text-xs font-bold text-ink-2">{label}</dt>
      <dd className="font-display text-lg nums">{children}</dd>
    </div>
  );
}

export function ShoreCard({ core, best, me, onRetry, onExit }: { core: CoreState; best: number; me: Member; onRetry: () => void; onExit: () => void }) {
  return (
    <Screen
      title={copy.modes.endless.title} back={onExit} tone="play"
      footer={(
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onExit}>{copy.shore.back}</Button>
          <Button className="flex-1" size="lg" onClick={onRetry} data-testid="cc-again">{copy.shore.again}</Button>
        </div>
      )}
    >
      <Card tone="play" className="mt-4 text-center" data-testid="cc-shore">
        <ShorePicture me={me} partner={null} />
        <p className="mt-3 font-display text-2xl text-balance">{copy.shore.title(core.rows)}</p>
        {core.rows > best && best > 0 && <p className="mt-2"><Badge tone="good">{copy.shore.record}</Badge></p>}
        <dl className="mt-4 grid grid-cols-3 gap-2">
          <Fact label={copy.shore.best}>{Math.max(best, core.rows)}</Fact>
          <Fact label={copy.shore.clams}>{core.opened}</Fact>
          <Fact label={copy.shore.clatter}>{core.bestClatter}</Fact>
        </dl>
      </Card>
    </Screen>
  );
}
