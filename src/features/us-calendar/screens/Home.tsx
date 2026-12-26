// Home: countdowns, the month or the agenda, what the chosen day holds, and one line to add anything (spec 3.1–3.3).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { Hourglass, Plus, Settings2 } from 'lucide-react';
import { Button, IconButton, Screen, SegmentedControl, TabPanel, Tabs, toast } from '@/core/ui';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { QuickAddBar, type QuickAddResult } from '@/kits/us-plan-kit';
import { DRAG_HOLD_MS, SETTING, routes, type LocalDay } from '../model';
import { ADDED, COPY, PLACEHOLDERS, fill, pick } from '../content/copy';
import { fromQuickAdd, ideaNamed, suggest } from '../logic/quick';
import { dayLong, dayText, shortWhen } from '../logic/time';
import { addIdea, createEvent } from '../data/store';
import { useCalendar, useDefaultRemind } from '../data/hooks';
import { AgendaList } from '../ui/AgendaList';
import { BannerStack } from '../ui/BannerStack';
import { CountdownStrip } from '../ui/CountdownCard';
import { DayList } from '../ui/DayPanel';
import { MonthGrid } from '../ui/MonthGrid';
import { CarriedIdea, SomedayPanel } from '../ui/SomedayPanel';

export interface HomeState { month: LocalDay; selected: LocalDay; tab: 'day' | 'someday' }
type View = 'month' | 'agenda';

export function Home({ state, onState, forceMonth }: { state: HomeState; onState(patch: Partial<HomeState>): void; /** opened as a link to a day */ forceMonth: boolean }): ReactElement {
  const c = useCalendar();
  const nav = useNav();
  const { online } = useConnection();
  const [stored, setView] = useMySetting<View>(SETTING.view, 'month');
  const [linked, setLinked] = useState(forceMonth);
  const view: View = linked ? 'month' : stored;
  const [defaultRemind] = useDefaultRemind();
  const { selected, month, tab } = state;

  const [dragging, setDragging] = useState<string | null>(null);
  const [hovered, setHovered] = useState<LocalDay | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { delay: DRAG_HOLD_MS, tolerance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: DRAG_HOLD_MS, tolerance: 6 } }),
  );
  const carried = c.ideas.find((i) => i.id === dragging);
  const dayOf = (id: unknown): LocalDay | null => (typeof id === 'string' && id.startsWith('day:') ? id.slice(4) : null);
  const drop = ({ over }: DragEndEvent): void => {
    const day = dayOf(over?.id);
    const id = dragging;
    setDragging(null);
    setHovered(null);
    if (!day || !id) return;
    sfx.play('splash', { volume: 0.5 });
    haptics.light();
    nav.go(routes.create({ day, someday: id }));
  };

  // The day's plans sit under the grid: choosing a day brings the first of them into view, and no more than that.
  const peek = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const [picked, setPicked] = useState(0);
  useEffect(() => {
    if (picked > 0) peek.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }, [picked, reduced]);

  const add = (results: QuickAddResult[]): void => {
    const made: { id: string; when: string; edit: string }[] = [];
    let ideas = 0;
    for (const r of results) {
      const out = fromQuickAdd(r, { day: view === 'month' ? selected : c.today, tz: c.tz, defaultRemind });
      if (!out) continue;
      if (out.type === 'idea') {
        addIdea({ title: out.title, note: out.note, who: out.who }, c);
        ideas += 1;
        continue;
      }
      // Typing an idea's name (or picking it from the suggestions) gives that idea its day.
      const idea = ideaNamed(out.data.title, c.ideas);
      const data = idea ? {
        ...out.data, title: idea.data.title, emoji: idea.data.emoji, notes: out.data.notes ?? idea.data.note, from: idea.data.from,
        who: r.who === undefined ? (idea.data.who ?? out.data.who) : out.data.who,
      } : out.data;
      const id = createEvent(data, idea?.id);
      made.push({ id, edit: data.repeat ? routes.edit(id, data.day, 'all') : routes.edit(id), when: shortWhen({ ...data, endDay: data.endDay ?? data.day, start: data.start ?? undefined, end: undefined }, c.today) });
      if (view === 'month') {
        onState({ selected: data.day, month: data.day, tab: 'day' });
        setPicked((n) => n + 1);
      }
    }
    // Nothing usable: the bar keeps the text and shakes.
    if (made.length + ideas === 0) throw new Error('nothing to add');
    if (made.length === 0) {
      toast(ADDED.idea, { icon: '🫙', key: 'us-calendar.added' });
      return;
    }
    sfx.play('place');
    if (made.length > 1) toast(fill(ADDED.many, { n: made.length }), { icon: '🗓️', key: 'us-calendar.added' });
    else toast(fill(pick(ADDED.one, made[0].id), { when: made[0].when }), {
      icon: '🗓️', key: 'us-calendar.added', duration: 6000, action: { label: 'Edit', onClick: () => nav.go(made[0].edit) },
    });
  };

  const placeholder = useMemo(() => pick(PLACEHOLDERS, c.today), [c.today]);
  return (
    <Screen
      title="Calendar" subtitle={online ? undefined : COPY.offline}
      actions={(
        <>
          <IconButton label="Countdowns" icon={<Hourglass />} onClick={() => nav.go(routes.shelf)} />
          <IconButton label="Calendar settings" icon={<Settings2 />} onClick={() => nav.go(routes.settings)} />
        </>
      )}
      footer={(
        <QuickAddBar
          mode="event" label="Add to the calendar" placeholder={placeholder} onAdd={add} stayOpen weekStartsOn={c.profile.weekStartsOn}
          defaults={view === 'month' ? { day: selected } : undefined}
          suggest={(prefix) => suggest(prefix, c.ideas, c.events, c.today).map((s) => ({ label: s.label, hint: s.hint }))}
        />
      )}
    >
      <div className="space-y-3">
        <BannerStack />
        <CountdownStrip />
        <SegmentedControl<View>
          label="View" size="sm" block value={view} options={[{ value: 'month', label: 'Month' }, { value: 'agenda', label: 'Agenda' }]}
          onChange={(v) => {
            setLinked(false);
            void setView(v);
          }}
        />
        {view === 'agenda' ? <AgendaList /> : (
          <DndContext
            sensors={sensors} collisionDetection={pointerWithin}
            onDragStart={({ active }) => {
              setDragging(String(active.id).slice(5));
              haptics.medium();
              sfx.play('pop', { volume: 0.4 });
            }}
            onDragOver={({ over }) => {
              const day = dayOf(over?.id);
              if (day && day !== hovered) haptics.tap();
              setHovered(day);
            }}
            onDragEnd={drop} onDragCancel={() => {
              setDragging(null);
              setHovered(null);
            }}
          >
            <MonthGrid
              month={month} selected={selected} hovered={hovered} onMonth={(m) => onState({ month: m })}
              onSelect={(d) => onState({ selected: d, month: d, ...(dragging ? {} : { tab: 'day' as const }) })} onPicked={() => setPicked((n) => n + 1)} onAdd={(day) => nav.go(routes.create({ day }))}
            />
            <Tabs<'day' | 'someday'>
              label="Under the month" idPrefix="us-cal-panel" fit value={tab} onChange={(t) => onState({ tab: t })}
              tabs={[{ value: 'day', label: 'Day' }, { value: 'someday', label: `Someday (${c.ideas.length})` }]}
            />
            <TabPanel idPrefix="us-cal-panel" value={tab}>
              {tab === 'day' ? (
                <div className="relative">
                  <span ref={peek} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-28 scroll-mb-4" />
                  <div className="mb-1 flex min-h-11 items-center justify-between gap-2">
                    <h3 className="font-display text-lg" aria-label={dayLong(selected)}>{dayText(selected, c.today)}</h3>
                    <Button size="sm" variant="secondary" icon={<Plus />} onClick={() => nav.go(routes.create({ day: selected }))}>Add</Button>
                  </div>
                  <DayList day={selected} />
                </div>
              ) : <SomedayPanel dragging={dragging} />}
            </TabPanel>
            {/* On the page body: a transformed ancestor would shift what follows the finger. */}
            {createPortal(
              <DragOverlay dropAnimation={null}>{carried ? <CarriedIdea idea={carried} over={hovered && dayText(hovered, c.today)} /> : null}</DragOverlay>,
              document.body,
            )}
          </DndContext>
        )}
      </div>
    </Screen>
  );
}
