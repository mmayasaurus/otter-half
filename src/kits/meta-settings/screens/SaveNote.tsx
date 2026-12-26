import type { ReactElement } from 'react';
import { Check } from 'lucide-react';
import { LABEL } from '@/core/copy';
import { useConnection } from '@/core/sdk';
import { str } from '../strings';
import type { AutoSave } from './useAutoSave';

/** Under a field that saves by itself. Without a connection the field's own hint says why trying again has to wait. */
export function SaveNote({ field }: { field: Pick<AutoSave, 'state' | 'flush'> }): ReactElement {
  const { online } = useConnection();
  return (
    <p role="status" className="flex min-h-6 flex-wrap items-center gap-x-2 text-sm text-ink-2">
      {field.state === 'saved' && <><Check size={16} className="text-good" aria-hidden="true" />{str('save.done')}</>}
      {field.state === 'failed' && (
        <>
          <span className="lk-clay">{str('save.failed')}</span>
          {online && <button type="button" className="min-h-11 font-bold underline lk-clay" onClick={field.flush}>{LABEL.tryAgain}</button>}
        </>
      )}
    </p>
  );
}
