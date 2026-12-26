// The five little trays along the top of a Sense Sweep. State reads by glyph and by label, never by colour alone.
import { Check, Minus } from 'lucide-react';
import { LANES } from '../content/lanes';
import type { Tray } from '../logic/sweep';

const STATE = { waiting: '', open: '', filled: ', full', skipped: ', skipped' } as const;

export function TrayRow({ trays, active }: { trays: Tray[]; active: number | null }) {
  return (
    <ul className="pcl-trays" aria-label="Trays">
      {trays.map((tray, i) => {
        const on = i === active;
        const { glyph, short } = LANES[tray.lane];
        return (
          <li
            key={tray.need}
            aria-current={on ? 'step' : undefined}
            aria-label={`Tray ${i + 1} of ${trays.length}: ${short}, ${tray.got} of ${tray.need} found${STATE[tray.status]}`}
            data-tray={tray.status}
            className="flex min-w-0 flex-col items-center gap-1"
          >
            <span
              aria-hidden="true"
              className={`relative flex aspect-square w-full max-w-[48px] items-center justify-center rounded-t-2xl rounded-b-[1.75rem] ring-inset ${
                on ? 'bg-surface ring-3 ring-cove' : tray.status === 'filled' ? 'bg-cove-soft ring-1 ring-cove' : 'bg-surface-2 ring-1 ring-line-strong'
              }`}
            >
              {tray.status === 'filled' ? (
                <span className="pcl-pop text-xl leading-none">{glyph}</span>
              ) : tray.status === 'skipped' ? (
                <Minus size={20} strokeWidth={3} className="text-ink-2" />
              ) : (
                <span className="nums font-display text-[min(1.25rem,1.75em)] leading-none text-ink">{tray.need}</span>
              )}
              {tray.status === 'filled' && (
                <span className="absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-pill bg-cove text-cove-ink">
                  <Check size={13} strokeWidth={3.5} />
                </span>
              )}
            </span>
            <span aria-hidden="true" data-tray-name className={`text-xs leading-none font-bold ${on ? 'text-ink' : 'text-ink-2'}`}>{short}</span>
          </li>
        );
      })}
    </ul>
  );
}
