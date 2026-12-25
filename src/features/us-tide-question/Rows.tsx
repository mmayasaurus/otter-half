// The rows of the washed-ashore tray and the driftwood pile.
import type { ReactElement } from 'react';
import { Undo2, Waves } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Badge, Menu, formatDay, toast } from '@/core/ui';
import { PILLS, TOASTS } from './copy';
import { fill, hasMark, phaseOf, rowPill, truncate } from './logic';
import { FEATURE, dayPath } from './model';
import type { TideDay } from './model';
import { writeDraft } from './store';
import { useTide } from './tide';

const TONES = { new: 'together', mine: 'good', sent: 'cove', theirs: 'accent' } as const;

export function DayRow({ day, actions = false }: { day: TideDay; actions?: boolean }): ReactElement {
  const { me, partner, partnerName, drafts, say } = useTide();
  const nav = useNav();
  const phase = phaseOf(day, me.id, partner?.id ?? null);
  const pill = rowPill(phase);
  const drifted = drafts.get(day.day)?.drifted === true;
  const answered = phase === 'mine-only' || phase === 'mine-sent';
  const drift = (on: boolean): void => {
    writeDraft(day.day, me.id, { promptId: drafts.get(day.day)?.promptId ?? day.promptId, drifted: on ? true : null })
      .then(() => toast(on ? TOASTS.drifted : TOASTS.broughtBack), (e: unknown) => console.error(`[${FEATURE}] drifting failed`, e));
  };
  const item = drifted
    ? { label: 'Bring it back', icon: Undo2, onSelect: () => drift(false) }
    : { label: 'Let it drift', icon: Waves, onSelect: () => drift(true) };
  return (
    <li className="flex items-center gap-1 border-b border-line last:border-b-0">
      <button type="button" className="flex min-h-14 min-w-0 flex-1 flex-col gap-1 rounded-control px-4 py-3 text-left" onClick={() => nav.go(dayPath(day.day))}>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-bold text-ink-2">{formatDay(day.day)}</span>
          <Badge tone={TONES[pill]}>{fill(PILLS[pill], { name: partnerName })}</Badge>
        </span>
        <span className="text-ink [overflow-wrap:anywhere]">{truncate(say(day.promptText), 60)}</span>
      </button>
      {actions && !answered && (drifted || !hasMark(day) || pill === 'theirs') && (
        <span className="flex-none pr-1"><Menu label={`More for ${formatDay(day.day)}`} items={[item]} /></span>
      )}
    </li>
  );
}
