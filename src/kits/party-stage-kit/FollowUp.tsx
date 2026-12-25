import { useState } from 'react';
import type { JSX } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/core/ui';
import { QuoteGlyph } from './glyphs';
import { useStageLabels } from './labels';
import type { FollowUpProps } from './types';

/** Exactly one nudge after a reveal. No timer, no dismissal, no follow-up to the follow-up. */
export function FollowUp(p: FollowUpProps): JSX.Element {
  const labels = useStageLabels();
  const [savedFor, setSavedFor] = useState<string | null>(null);
  const saved = p.laterDone === true || savedFor === p.text;
  const later = p.onTellMeLater;
  return (
    <section data-stage="FollowUp" className="rounded-card bg-surface p-4 text-ink shadow-card">
      <div className="flex items-start gap-3">
        <QuoteGlyph size={26} className="mt-0.5 text-primary" />
        <p className="min-w-0 pt-0.5 text-[1.0625rem] font-semibold leading-snug [overflow-wrap:anywhere]">{p.text}</p>
      </div>
      {later || p.onTalking ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {later ? (
            <Button variant="ghost" className="flex-1 px-3" aria-disabled={saved || undefined}
              icon={saved ? <Check strokeWidth={3} aria-hidden="true" /> : undefined}
              onClick={() => {
                if (saved) return;
                setSavedFor(p.text);
                later();
              }}>
              {saved ? labels.followUp.laterDone : labels.followUp.later}
            </Button>
          ) : null}
          {p.onTalking ? (
            <Button variant="ghost" className="flex-1 px-3" onClick={p.onTalking}>{labels.followUp.talking}</Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
