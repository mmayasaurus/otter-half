import type { ReactElement } from 'react';
import { Check } from 'lucide-react';
import { str } from '../strings';
import type { AutoSave } from './useAutoSave';

export function SaveNote({ state }: { state: AutoSave['state'] }): ReactElement {
  return (
    <p role="status" className="flex min-h-6 items-center gap-1.5 text-sm text-ink-2">
      {state === 'saved' && <><Check size={16} className="text-good" aria-hidden="true" />{str('save.done')}</>}
      {state === 'offline' && str('offline.needs')}
      {state === 'failed' && <span className="lk-clay">{str('save.failed')}</span>}
    </p>
  );
}
