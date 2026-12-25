import type { ReactNode } from 'react';
import { Button, Sheet } from '@/core/ui';
import { copy } from './copy';
import { MarkLegend } from './MarkGlyph';
import { pebbleRadius } from './pebble';
import type { HowToStep } from './types';

export interface HowToSheetProps {
  title: string;
  /** 3 to 5 read best */
  steps: HowToStep[];
  open: boolean;
  onClose: () => void;
  /** append <MarkLegend variant="full" /> */
  legend?: boolean;
  footer?: ReactNode;
}

/** How a game works: a short numbered list you can read by scrolling. Pair it with useHowTo(moduleId). */
export function HowToSheet({ title, steps, open, onClose, legend, footer }: HowToSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title} footer={<Button block onClick={onClose}>{copy.howTo.gotIt}</Button>}>
      <ol className="flex flex-col gap-5">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span
              className="grid h-8 w-8 flex-none place-items-center border-2 border-b-4 border-line bg-surface font-display text-base leading-none font-semibold text-ink"
              style={{ borderRadius: pebbleRadius(i) }}
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <div className="min-w-0 flex-1 pt-1">
              {step.art && <div className="mb-2 max-h-24 overflow-hidden" aria-hidden="true">{step.art}</div>}
              <p className="text-ink">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      {legend && (
        <div className="mt-6 border-t border-line pt-5">
          <p className="mb-3 font-bold text-ink">{copy.marks.legend}</p>
          <MarkLegend variant="full" />
        </div>
      )}
      {footer && <div className="mt-6">{footer}</div>}
    </Sheet>
  );
}
