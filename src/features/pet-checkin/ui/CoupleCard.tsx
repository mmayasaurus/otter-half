// "Waters you've shown each other": only what both chose to share, and never a tally of who did (spec 4.14).
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { useToday } from '@/core/services';
import { Card, Section, cx } from '@/core/ui';
import { STATES } from '../content/states';
import { coupleView } from '../couple';
import { weekdayOf } from '../days';
import type { MemberId, SeaState, SharedRow } from '../types';
import { SeaGlyph } from './SeaGlyph';

const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const Tile = ({ state }: { state: SeaState }): ReactNode => (
  <span className={cx('grid size-8 place-items-center rounded-control', STATES[state].soft, STATES[state].text)}><SeaGlyph state={state} size={18} label /></span>
);

export function CoupleCard({ shared, me, partner }: { shared: readonly SharedRow[]; me: MemberId; partner: MemberId }): ReactNode {
  const today = useToday();
  const view = useMemo(() => coupleView(shared, today, [me, partner]), [shared, today, me, partner]);
  if (!view) return null;
  return (
    <Section className="mt-0" title="Waters you've shown each other">
      <Card>
        <ul aria-label="Shared waters, in order" className="flex flex-wrap gap-1">{view.ribbon.map((r) => <li key={r.id}><Tile state={r.state} /></li>)}</ul>
        <p className="mt-3 text-ink">{view.sentence}</p>
        {view.word && <p className="mt-1 text-ink">A word you both reached for: <strong className="font-extrabold">{view.word}</strong>.</p>}
        {view.days.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-2 text-sm font-bold text-ink-2">Days you both shared</h3>
            <ul aria-label="Days you both shared" className="flex flex-wrap gap-2">
              {view.days.map((d) => (
                <li key={d.day} className="flex items-center gap-1.5 rounded-control bg-surface-2 p-1.5 pl-2.5 text-sm font-bold text-ink">
                  {SHORT[weekdayOf(d.day)]} {Number(d.day.slice(8))}<Tile state={d.states[0]} /><Tile state={d.states[1]} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>
    </Section>
  );
}
