import type { ReactElement, ReactNode } from 'react';
import { cx } from '@/core/ui';

export interface ScoreSheetProps {
  columns: [string, string];
  rows: { label: string; values: [ReactNode, ReactNode]; open?: [boolean, boolean]; hint?: string }[];
  totals?: [number, number];
  onPick?(rowIndex: number): void;
  pickColumn?: 0 | 1;
  picked?: number | null;
}

/** Two score columns under two names. A real table, so a screen reader can walk it. */
export function ScoreSheet({ columns, rows, totals, onPick, pickColumn = 0, picked }: ScoreSheetProps): ReactElement {
  return (
    <div className="max-h-full overflow-y-auto rounded-control border border-line bg-surface">
      <table className="w-full table-fixed border-collapse text-sm">
        <colgroup>
          <col />
          <col className="w-[27%]" />
          <col className="w-[27%]" />
        </colgroup>
        <thead className="sticky top-0 z-10 bg-surface-2">
          <tr>
            <td />
            {columns.map((name, i) => (
              <th key={i} scope="col" className="truncate px-2 py-1.5 text-center font-bold">{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => {
            const pickable = onPick !== undefined && row.open?.[pickColumn] === true;
            return (
              <tr key={r} className={cx('border-t border-line', pickable ? 'h-11' : 'h-8', picked === r && 'bg-tone-soft')}>
                <th scope="row" className="px-3 py-1 text-left leading-tight font-semibold">
                  {row.label}
                  {row.hint && <span className="block text-xs font-normal text-ink-2">{row.hint}</span>}
                </th>
                {row.values.map((value, c) => (
                  <td key={c} className="nums p-0.5 text-center">
                    {pickable && c === pickColumn ? (
                      <button
                        type="button" aria-pressed={picked === r} onClick={() => onPick(r)}
                        className={cx(
                          'h-11 w-full rounded-lg border border-dashed font-semibold',
                          picked === r ? 'border-tone bg-tone text-tone-ink' : 'border-line-strong text-ink-2',
                        )}
                      >
                        <span className="sr-only">{row.label}: </span>
                        {value}
                      </button>
                    ) : (
                      <span className="font-display text-base">{value}</span>
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
        {totals && (
          <tfoot className="sticky bottom-0 bg-surface-2">
            <tr className="h-10 border-t border-line-strong">
              <th scope="row" className="px-3 text-left font-bold">Total</th>
              {totals.map((n, i) => (
                <td key={i} className="nums text-center font-display text-lg font-bold">{n}</td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
