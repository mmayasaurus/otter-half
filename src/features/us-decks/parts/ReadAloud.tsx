// The choices of a card, there to be read out: nothing in here is a button.
import type { ReactElement } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { Prompt } from '@/kits/us-prompt-kit';
import { readAloud, readAloudText } from '../readAloud';

export function ReadAloud({ prompt }: { prompt: Prompt }): ReactElement | null {
  const r = readAloud(prompt);
  if (!r) return null;
  return (
    <div className="px-1 text-lg font-semibold leading-snug text-ink">
      <p className="sr-only">{readAloudText(r)}</p>
      <div aria-hidden="true">
        {r.kind === 'list' ? (
          <>
            {r.lead && <p className="mb-1.5 text-base text-ink-2">{r.lead}</p>}
            <ul className="flex flex-col gap-1.5">
              {r.options.map((o) => <li key={o} className="flex gap-2.5"><span className="mt-[0.55em] size-1.5 flex-none rounded-pill bg-cove" /><span className="min-w-0 [overflow-wrap:anywhere]">{o}</span></li>)}
            </ul>
          </>
        ) : r.kind === 'or' ? (
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-center [overflow-wrap:anywhere]">
            <span>{r.a}</span><span className="text-sm font-bold text-ink-2">or</span><span>{r.b}</span>
          </div>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-center [overflow-wrap:anywhere]">
            <span>{r.left}</span><ArrowLeftRight size={20} className="text-cove" /><span>{r.right}</span>
          </div>
        )}
      </div>
    </div>
  );
}
