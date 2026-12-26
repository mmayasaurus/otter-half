// Calendar: routes, the handoff intake and the reminder runner (spec 3, 4.12).
import './ui/calendar.css';
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { useHandoff } from '@/kits/us-common-kit';
import { isLocalDay } from '@/kits/us-plan-kit';
import { refRoute, routes, type LocalDay, type Occ, type Row, type SlotIndex } from './model';
import { CalendarContext, useArrivalNotice, useCalendar, useCalendarValue } from './data/hooks';
import { DateDetail } from './screens/DateDetail';
import { DateEditor } from './screens/DateEditor';
import { EventDetail } from './screens/EventDetail';
import { EditEvent, NewEvent, type Intake } from './screens/EventEditor';
import { Home, type HomeState } from './screens/Home';
import { Settings } from './screens/Settings';
import { Shelf } from './screens/Shelf';
import { Someday } from './screens/Someday';
import { ThankContext, ThankYouSheet } from './ui/KindCards';
import { NoteSheet, ReadNoteContext } from './ui/NoteCard';

export default function App(): ReactElement {
  const calendar = useCalendarValue();
  const [thanked, setThanked] = useState<Occ | null>(null);
  const [reading, setReading] = useState<Row<SlotIndex> | null>(null);
  return (
    <CalendarContext value={calendar}>
      <ThankContext value={setThanked}>
        <ReadNoteContext value={setReading}>
          <Routes />
        </ReadNoteContext>
        <Arrivals />
        <ThankYouSheet occ={thanked} onClose={() => setThanked(null)} />
        <NoteSheet slot={reading} onClose={() => setReading(null)} />
      </ThankContext>
    </CalendarContext>
  );
}

function Arrivals(): ReactElement {
  return <p aria-live="polite" className="sr-only">{useArrivalNotice()}</p>;
}

function Routes(): ReactElement {
  const nav = useNav();
  const { today } = useCalendar();
  const [home, setHome] = useState<HomeState>({ month: today, selected: today, tab: 'day' });
  const patchHome = useCallback((p: Partial<HomeState>) => setHome((h) => ({ ...h, ...p })), []);
  const showDay = useCallback((day: LocalDay) => setHome({ month: day, selected: day, tab: 'day' }), []);

  // Something sent here from another module opens the editor, wherever in the Calendar it lands.
  const handoff = useHandoff('new-event');
  const [intake, setIntake] = useState<{ draft: Intake; n: number } | null>(null);
  const path = nav.path;
  useEffect(() => {
    if (!handoff) return;
    setIntake((was) => ({ draft: handoff.draft, n: (was?.n ?? 0) + 1 }));
    handoff.done();
    if (path !== '/new') nav.go('/new', { replace: true });
  }, [handoff, nav, path]);
  const inEditor = path === '/new';
  useEffect(() => {
    if (!inEditor) setIntake(null);
  }, [inEditor]);

  // A link to a day selects it once; tapping around afterwards is free.
  const linked = nav.match('/day/:day')?.day;
  const linkedDay = linked && isLocalDay(linked) ? linked : null;
  useEffect(() => {
    if (linkedDay) showDay(linkedDay);
  }, [linkedDay, showDay]);

  if (path === '/') return <Home key="home" state={home} onState={patchHome} forceMonth={false} />;
  if (linked) return <Home key={`day.${linked}`} state={home} onState={patchHome} forceMonth />;
  if (path === '/new') return <NewEvent key={intake?.n ?? 0} intake={intake?.draft ?? null} onSaved={showDay} />;
  if (path === '/someday') return <Someday />;
  if (path === '/settings') return <Settings />;
  if (path === '/countdowns') return <Shelf />;
  if (path === '/countdowns/new') return <DateEditor dateId={null} />;

  const editDate = nav.match('/countdowns/:id/edit');
  if (editDate) return <DateEditor dateId={editDate.id} />;
  const date = nav.match('/countdowns/:id');
  if (date) return <DateDetail key={date.id} dateId={date.id} />;

  const scope = nav.query.get('scope') === 'all' ? 'all' : 'one';
  const editOne = nav.match('/e/:id/edit');
  if (editOne) return <EditEvent key={path} eventId={editOne.id} occDay={null} scope={scope} onSaved={showDay} />;
  const editOcc = nav.match('/e/:id/:day/edit');
  if (editOcc) return <EditEvent key={`${path}.${scope}`} eventId={editOcc.id} occDay={editOcc.day} scope={scope} onSaved={showDay} />;
  const event = nav.match('/e/:id') ?? nav.match('/e/:id/:day');
  if (event) return <EventDetail eventId={event.id} occDay={event.day ?? null} first={nav.query.get('first') === '1'} />;

  const ref = nav.match('/:kind/:id');
  return <Redirect to={(ref && refRoute(ref.kind, ref.id)) ?? routes.home} />;
}

function Redirect({ to }: { to: string }): null {
  const nav = useNav();
  useEffect(() => nav.go(to, { replace: true }), [nav, to]);
  return null;
}
