// The calm way back after the phone's own "no": nothing is lost, and here is where the switch lives.
import { defineStrings } from '@/core/copy';
import { systemPathFor } from '../logic/state';
import { browserDevice } from '../platform';
import { STRINGS } from '../strings';
import type { PushPlatform } from '../types';

const t = defineStrings(STRINGS);

export function DeniedHelp({ platform, compact = false }: { platform: PushPlatform; compact?: boolean }) {
  return (
    <div className={compact ? 'text-left text-sm' : 'text-left'}>
      {!compact && <p className="font-bold text-ink">{t('signal.denied.head')}</p>}
      <p className={compact ? 'text-ink-2' : 'mt-2 text-ink-2'}>{t('signal.denied.how')}</p>
      <ol className="mt-2 space-y-1.5">
        {systemPathFor(platform).map((step, i) => (
          <li key={step} className="flex items-start gap-3 text-ink">
            <span className="nums mt-px grid size-6 shrink-0 place-items-center rounded-pill bg-tone-soft text-sm font-bold text-tone" aria-hidden="true">{i + 1}</span>
            <span className="min-w-0 pt-0.5">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** `compact` leaves out the opening line, for a settings card that already says it. */
export function PushDeniedHelp({ compact }: { compact?: boolean } = {}) {
  return <DeniedHelp platform={browserDevice.platform} compact={compact} />;
}
