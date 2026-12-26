import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { pulse } from '@/core/fx';
import { SeaTokenIcon, useCalmEffects } from '@/kits/arcade-board-kit';
import { SG_GLASS } from '../constants';
import { objectiveLabel } from '../content';
import { objectiveStatus } from '../engine';
import type { Objective, ObjectiveStatus, SgState } from '../types';

const STROKE = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function Mark({ objective }: { objective: Objective }): ReactElement {
  if (objective.kind === 'collect') return <SeaTokenIcon id={SG_GLASS[objective.glass]} size={26} label="" />;
  const art: Record<Exclude<Objective['kind'], 'collect'>, ReactNode> = {
    score: <path d="M12 3.5l2.5 5.4 5.9.7-4.4 4 1.2 5.8L12 16.5l-5.2 2.9L8 13.6l-4.4-4 5.9-.7z" fill="currentColor" stroke="none" />,
    'clear-sand': <g {...STROKE}><path d="M3 18c3-5 6-5 9-2s6 1 9-3v6H3z" fill="currentColor" stroke="none" /><path d="M7 9h.01M12 6h.01M16 9h.01" strokeWidth={3} /></g>,
    'sink-anchors': <g {...STROKE}><circle cx="12" cy="5" r="2" /><path d="M12 7v13M8.5 10h7M4 14c.5 4 4 6 8 6s7.5-2 8-6" /></g>,
    'crack-barnacles': <g {...STROKE}><path d="M4 19l2.5-10h11L20 19z" /><path d="M9 9l1.5 10M15 9l-1.5 10" /><ellipse cx="12" cy="8" rx="4" ry="1.8" fill="currentColor" /></g>,
  };
  return <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true" className="shrink-0">{art[objective.kind]}</svg>;
}

/** What the number on a chip says: what is left to do, or the running score. */
function remaining(s: ObjectiveStatus): string {
  if (s.objective.kind === 'score') return `${Math.min(s.done, s.goal).toLocaleString('en-US')} / ${s.goal.toLocaleString('en-US')}`;
  return String(Math.max(0, s.goal - s.done));
}

function Goal({ status: s, chip }: { status: ObjectiveStatus; chip: string }): ReactElement {
  const ref = useRef<HTMLLIElement>(null);
  const calm = useCalmEffects();
  const was = useRef(s.met);
  useEffect(() => {
    if (s.met && !was.current && !calm) pulse(ref.current);
    was.current = s.met;
  }, [s.met, calm]);
  return (
    <li ref={ref} className={`${chip} ${s.met ? 'bg-good-soft' : 'bg-surface'}`} data-met={s.met}>
      <span aria-hidden="true" className="inline-flex items-center gap-2">
        <Mark objective={s.objective} />
        <span className="inline-flex justify-center tabular-nums" style={s.met ? undefined : room(remaining({ ...s, done: s.objective.kind === 'score' ? s.goal : 0 }))}>
          {s.met ? <Check size={20} strokeWidth={3} className="text-good" /> : remaining(s)}
        </span>
      </span>
      <span className="sr-only">
        {objectiveLabel(s.objective)}. {s.met ? 'Done.' : s.objective.kind === 'score' ? `${s.done} so far.` : `${Math.max(0, s.goal - s.done)} to go.`}
      </span>
    </li>
  );
}

/** Room for the longest text a chip will show, so that the row does not shuffle about while the numbers run. */
const room = (longest: string) => ({ minWidth: `${longest.length}ch` });

/** Each goal of the level, counting down, with a tick when it is met. A score run shows the score. */
export function ObjectiveBar({ state, compact = false }: { state: SgState; compact?: boolean }): ReactElement {
  const list = objectiveStatus(state);
  const chip = `inline-flex items-center gap-2 rounded-pill font-display font-bold text-ink shadow-card ${compact ? 'px-2.5 py-1 text-sm' : 'px-3 py-1.5 text-base'}`;
  if (list.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-2" data-testid="sg-objectives">
        <span className={`${chip} bg-surface`}><span className="text-ink-2 font-body text-sm font-normal">Score</span><span className="text-right tabular-nums" style={room('9,999')}>{state.score.toLocaleString('en-US')}</span></span>
      </div>
    );
  }
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Goals" data-testid="sg-objectives">
      {list.map((s, i) => <Goal key={i} status={s} chip={chip} />)}
    </ul>
  );
}
