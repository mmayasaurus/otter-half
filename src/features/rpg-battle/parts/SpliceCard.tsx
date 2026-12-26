import type { JSX } from 'react';
import { Button } from '@/core/ui';
import type { Half, Offer, SpliceVersion } from '../logic/splice';
import { say, T } from '../strings';
import { reasonOf } from './Tray';

export interface SpliceCardProps {
  versions: readonly SpliceVersion[]; partnerName: string; cost: number; chosen: Half | undefined; withFray: boolean;
  /** The half my partner has a paw on before anything is sealed. */
  reaching: Half | null; onPick(v: SpliceVersion): void;
}
export function SpliceCard({ versions, partnerName, cost, chosen, withFray, reaching, onPick }: SpliceCardProps): JSX.Element {
  return (
    <section className="rpgb-splice" aria-label={say(T.spliceReady)}>
      <p className="flex items-baseline justify-between gap-2 text-sm"><b className="font-display">{say(T.spliceReady)}</b><span className="text-xs font-semibold text-ink-2">{say(T.spliceCost, { n: cost })}</span></p>
      <div className="grid gap-1.5">
        {versions.map((v) => {
          const off = withFray && v.half === 'finish';
          return (
            <button
              key={v.half} type="button" className="rpgb-half-card" data-selected={chosen === v.half || undefined} data-offered={(reaching !== null && reaching !== v.half) || undefined}
              aria-pressed={chosen === v.half} disabled={off || !v.ready} onClick={() => onPick(v)}
            >
              <b className="font-display text-base leading-tight">{v.name}</b>
              <span className="text-xs leading-snug text-ink-2">{off ? say(T.fraySplice) : v.option && !v.ready ? reasonOf(v.option) : say(v.half === 'open' ? T.youOpen : T.youFinish, { partner: partnerName })}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function SpliceOffer({ offer, partnerName, taken, canTake, onTake }: { offer: Offer; partnerName: string; taken: boolean; canTake: boolean; onTake(): void }): JSX.Element {
  return (
    <section className="rpgb-offer" role="status">
      <p className="text-sm leading-snug font-semibold">{say(offer.theirs === 'open' ? T.offerOpen : T.offerFinish, { partner: partnerName, n: offer.round })}</p>
      {taken ? <p className="text-sm font-bold">{say(T.endTaken)}</p> : <Button block variant="primary" disabled={!canTake} onClick={onTake}>{say(T.takeEnd)}</Button>}
    </section>
  );
}
