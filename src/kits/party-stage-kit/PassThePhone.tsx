import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { Button } from '@/core/ui';
import { useStageLabels } from './labels';
import { Overlay } from './Overlay';
import { PartnerOtter } from './PartnerOtter';
import { Wrap } from './parts';
import type { PassThePhoneProps } from './types';

/** The tap that sealed the first answer must not also dismiss the cover. */
export const PASS_GUARD_MS = 400;

/** One phone, two people: an opaque cover between the two answers. Only its button leaves. */
export function PassThePhone(p: PassThePhoneProps): JSX.Element {
  const labels = useStageLabels();
  const button = useRef<HTMLButtonElement | null>(null);
  const [armed, setArmed] = useState(false);
  const fired = useRef(false);

  useEffect(() => {
    const id = setTimeout(() => setArmed(true), PASS_GUARD_MS);
    return () => clearTimeout(id);
  }, []);

  return (
    <Overlay tone="cover" label={labels.pass.title(p.to.name)} initialFocus={button}>
      <div data-stage="PassThePhone" className="bg-speckle flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-8">
        <div className="m-auto flex w-full max-w-[22rem] flex-col items-center gap-5 text-center">
          <span className="rounded-full bg-surface p-3 shadow-pop"><PartnerOtter who={p.to} size={96} /></span>
          <h2 className="font-display max-w-full text-[1.5rem] font-semibold leading-tight [overflow-wrap:anywhere]">{labels.pass.title(p.to.name)}</h2>
          {p.hint ? <p className="max-w-full text-[1rem] leading-snug text-ink-2 [overflow-wrap:anywhere]">{p.hint}</p> : null}
          {/* aria-disabled, not disabled: the button must be able to hold focus from the first frame. */}
          <Button ref={button} size="lg" block className="mt-3" aria-disabled={armed ? undefined : true}
            onClick={() => {
              if (!armed || fired.current) return;
              fired.current = true;
              p.onReady();
            }}>
            <Wrap>{labels.pass.ready(p.to.name)}</Wrap>
          </Button>
        </div>
      </div>
    </Overlay>
  );
}
