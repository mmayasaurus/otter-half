// How lantern talks work, on one card.
import type { ReactElement } from 'react';
import { Button, Card } from '@/core/ui';
import { HOUSE_RULES } from '../copy';
import { Lantern } from './Lantern';

export function HouseRules({ onGotIt }: { onGotIt?(): void }): ReactElement {
  return (
    <Card padded="lg">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Lantern size={38} />
          <h2 className="min-w-0 font-display text-2xl leading-tight text-ink">{HOUSE_RULES.title}</h2>
        </div>
        <ul className="flex flex-col gap-2.5 text-lg leading-snug text-ink">
          {HOUSE_RULES.lines.map((line) => <li key={line}>{line}</li>)}
        </ul>
        {onGotIt && <Button size="lg" block onClick={onGotIt}>{HOUSE_RULES.button}</Button>}
      </div>
    </Card>
  );
}
