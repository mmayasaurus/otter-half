import type { JSX } from 'react';
import type { CheckBand } from '@/kits/rpg-engine';
import { BAND_INFO, BAND_ORDER, COPY, say } from './copy';
import { oddsPhrase } from './dice';
import type { OddsHintProps } from './types';

type Odds = Record<CheckBand, number>;
const legendOf = (odds: Odds): string =>
  BAND_ORDER.filter((b) => odds[b] > 0).map((b) => `${BAND_INFO[b].label.replace('!', '')} ${odds[b]}%`).join(' · ');

function Bar({ odds }: { odds: Odds }): JSX.Element {
  const sum = BAND_ORDER.reduce((n, b) => n + Math.max(0, odds[b]), 0) || 1;
  return (
    <span className="rpgu-odds" aria-hidden="true">
      {BAND_ORDER.filter((b) => odds[b] > 0).map((b) => <span key={b} className={`rpgu-band-${b}`} style={{ flex: `${odds[b] / sum} 1 0` }} />)}
    </span>
  );
}
function Legend({ odds }: { odds: Odds }): JSX.Element {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs font-semibold text-ink-2" aria-hidden="true">
      {BAND_ORDER.filter((b) => odds[b] > 0).map((b) => (
        <span key={b} className="nums inline-flex items-center gap-1"><i className={`rpgu-band-${b} inline-block size-3 rounded-[4px]`} />{BAND_INFO[b].label.replace('!', '')} {odds[b]}%</span>
      ))}
    </span>
  );
}

export function OddsHint({ odds, withPaw, compact }: OddsHintProps): JSX.Element {
  const paw = withPaw && say(COPY.withPaw);
  const spoken = [compact ? `${oddsPhrase(odds)}. ${legendOf(odds)}` : legendOf(odds), withPaw && `${paw}: ${legendOf(withPaw)}`].filter(Boolean).join('. ');
  return (
    <div role="img" aria-label={spoken} className="flex flex-col gap-1.5">
      <Bar odds={odds} />
      {compact ? <span className="text-sm leading-tight font-bold text-ink-2" aria-hidden="true">{oddsPhrase(odds)}</span> : <Legend odds={odds} />}
      {withPaw && (
        <>
          <span className="mt-1 text-sm leading-tight font-bold" aria-hidden="true">{paw}{compact && `: ${oddsPhrase(withPaw)}`}</span>
          <Bar odds={withPaw} />
          {!compact && <Legend odds={withPaw} />}
        </>
      )}
    </div>
  );
}
