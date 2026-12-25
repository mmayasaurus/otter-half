// A plain rendering of a luck report, for the demo and the bench. The real one is the table shell's result card.
import type { ReactElement } from 'react';
import type { LuckReport } from '@/kits/table-core-kit';
import { Card } from '@/core/ui';

export function LuckCard({ report, names }: { report: LuckReport; names: [string, string] }): ReactElement {
  return (
    <Card>
      <p className="mb-3 font-display text-xl" data-testid="headline">{report.headline}</p>
      <table className="nums w-full text-sm">
        <thead>
          <tr className="text-left text-ink-2"><th /><th>{names[0]}</th><th>{names[1]}</th></tr>
        </thead>
        <tbody>
          {report.lines.map((l) => (
            <tr key={l.label} className="border-t border-line align-top">
              <td className="py-1.5 pr-2 font-bold">
                {l.label}
                {l.expected && <span className="block text-xs font-medium text-ink-3">{l.expected}</span>}
              </td>
              <td className="py-1.5 pr-2">{l.values[0]}</td>
              <td className="py-1.5">{l.values[1]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
