// The Someday tab under the month: a few ideas as chips you can pick up and drop on a day (spec 3.2, 4.5).
import { useState, type ReactElement } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { CalendarPlus, ChevronRight, Plus } from 'lucide-react';
import { Button, IconButton, TextField, cx, toast } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { SOMEDAY_MAX, TITLE_MAX, routes, type Row, type SomedayIdea } from '../model';
import { ADDED, COPY } from '../content/copy';
import { addIdea } from '../data/store';
import { useCalendar } from '../data/hooks';
import { PickDaySheet } from './PickDaySheet';

const SHOWN = 8;
export const ideaDragId = (id: string): string => `idea:${id}`;

export function AddIdeaField({ className }: { className?: string }): ReactElement {
  const c = useCalendar();
  const [text, setText] = useState('');
  const full = c.ideas.length >= SOMEDAY_MAX;
  const add = (value: string): void => {
    const title = value.trim();
    if (!title || full) return;
    addIdea({ title }, c);
    setText('');
    sfx.play('pop');
    haptics.light();
    toast(ADDED.idea, { icon: '🫙', key: 'us-calendar.idea' });
  };
  return (
    <TextField
      className={className} label="Add an idea" hideLabel value={text} onChange={setText} onSubmit={add} maxLength={TITLE_MAX} placeholder="Add an idea" disabled={full}
      hint={full ? COPY.trayFull : undefined}
      trailing={<IconButton label="Add idea" size="sm" variant="plain" icon={<Plus />} disabled={!text.trim() || full} onClick={() => add(text)} />}
    />
  );
}

export function SomedayPanel({ dragging }: { dragging: string | null }): ReactElement {
  const { ideas } = useCalendar();
  const nav = useNav();
  const [picking, setPicking] = useState<Row<SomedayIdea> | null>(null);
  return (
    <div className="space-y-3">
      {ideas.length === 0
        ? <p className="py-2 text-center text-sm text-ink-2">{COPY.trayBody}</p>
        : (
          <>
            <p className="text-sm text-ink-2">Hold one and drop it on a day, or tap the little calendar.</p>
            <ul className="flex flex-wrap gap-2">
              {ideas.slice(0, SHOWN).map((i) => <IdeaChip key={i.id} idea={i} lifted={dragging === i.id} onPickDay={() => setPicking(i)} />)}
            </ul>
          </>
        )}
      <AddIdeaField />
      <Button variant="ghost" size="sm" block onClick={() => nav.go(routes.someday)}>
        <span className="inline-flex items-center gap-1">All ideas<ChevronRight className="size-4" aria-hidden="true" /></span>
      </Button>
      <PickDaySheet
        open={picking !== null} title={picking?.data.title ?? ''} onClose={() => setPicking(null)}
        onPick={(day) => {
          const id = picking?.id;
          setPicking(null);
          nav.go(routes.create({ day, someday: id }));
        }}
      />
    </div>
  );
}

function IdeaChip({ idea, lifted, onPickDay }: { idea: Row<SomedayIdea>; lifted: boolean; onPickDay(): void }): ReactElement {
  const { setNodeRef, listeners } = useDraggable({ id: ideaDragId(idea.id) });
  return (
    <li className={cx('flex max-w-full min-w-0 items-center rounded-pill border border-line bg-surface shadow-card', lifted && 'opacity-35')}>
      {/* Dragging is the extra; the button beside it does the same for everyone. */}
      <span ref={setNodeRef} {...listeners} data-idea={idea.id} className="flex min-h-11 min-w-0 touch-manipulation items-center gap-1.5 pl-3 text-sm font-bold select-none [-webkit-touch-callout:none]">
        {idea.data.emoji && <span aria-hidden="true">{idea.data.emoji}</span>}
        <span className="truncate">{idea.data.title}</span>
      </span>
      <IconButton label={`Pick a day for ${idea.data.title}`} size="sm" variant="plain" icon={<CalendarPlus />} onClick={onPickDay} />
    </li>
  );
}

/** What is under the finger while an idea is being carried. */
export function CarriedIdea({ idea, over }: { idea: Row<SomedayIdea>; over: string | null }): ReactElement {
  return (
    <span className="relative inline-flex">
      {over && <span className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-pill bg-ink px-3 py-1 text-sm font-bold whitespace-nowrap text-bg shadow-pop">{over}</span>}
      <span className="inline-flex min-h-11 max-w-64 rotate-3 items-center gap-1.5 rounded-pill border-2 border-primary bg-surface px-3 text-sm font-bold shadow-pop">
        {idea.data.emoji && <span aria-hidden="true">{idea.data.emoji}</span>}
        <span className="truncate">{idea.data.title}</span>
      </span>
    </span>
  );
}
