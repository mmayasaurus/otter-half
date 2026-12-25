// Every piece of the kit on one page. The states at the top are fixed examples and need no session; the live part
// at the bottom is the real thing and follows the signed-in Raft when there is one.
// ?section=chart|pad|tide|ashore|pace|live shows one part, ?sheet=<n> opens a milestone.
import { StrictMode, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Card, Chip, OtterAvatar, Section, UiRoot } from '@/core/ui';
import { useSession } from '@/core/sdk';
import { t } from '../strings';
import { AshoreBadge, AshoreSheet, PacePicker, PawHoldPad, RhythmHost, TideChart, TideGoalCard, TuckInButton, stampDay } from '../index';
import { AshoreChip } from '../components/Ashore';
import { MilestoneSheet } from '../components/MilestoneSheet';
import { PadFace } from '../components/PawHoldPad';
import type { PadFaceProps } from '../components/PawHoldPad';
import { ChartRow, TideChartSheet } from '../components/TideChart';
import { TideCard } from '../components/TideGoalCard';
import { DaysCount } from '../components/TogetherDays';
import { TuckedNote } from '../components/TuckInButton';
import { RHYTHM } from '../config';
import { addDays, dayRange } from '../daykey';
import { isoWeekOf } from '../isoweek';
import { nextMilestone, nextTideMark, tierFor } from '../marks';
import { useLocalDay } from '../hooks';
import type { ChartDay, DayMark, TideGoalView } from '../types';

const params = new URLSearchParams(location.search);
const only = params.get('section');

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  if (only && only !== id) return null;
  return <Section title={title}><div className="flex flex-col gap-4">{children}</div></Section>;
}

const exampleWeek = (today: string, marks: readonly (DayMark | 'before')[]): ChartDay[] =>
  dayRange(addDays(today, -6), today).map((day, i) => {
    const mark = marks[i] ?? 'none';
    return {
      day, mark: mark === 'before' ? 'none' : mark, before: mark === 'before', isToday: i === 6,
      stamps: mark === 'both' ? 2 : mark === 'one' ? 1 : 0, held: false,
    };
  });

function ChartPart() {
  const today = useLocalDay();
  const [lit, setLit] = useState(false);
  const [open, setOpen] = useState(params.get('sheet') === 'chart');
  const week = exampleWeek(today, ['both', 'none', 'ashore', 'ashore', 'both', 'one', lit ? 'both' : 'one']);
  return (
    <Part id="chart" title="Tide Chart">
      <Card className="flex flex-col gap-4">
        <ChartRow days={week} litDay={lit ? today : null} />
        <DaysCount size="sm" n={lit ? 48 : 47} next={50} paired />
        <Button size="sm" variant="secondary" onClick={() => setLit((v) => !v)}>{lit ? 'Put today back' : 'Light today'}</Button>
      </Card>
      <Card className="flex flex-col gap-4">
        <ChartRow days={exampleWeek(today, ['before', 'before', 'before', 'before', 'both', 'none', 'none'])} />
        <ChartRow days={week} compact />
        <ChartRow days={week} loading />
      </Card>
      <Card><DaysCount size="lg" n={1204} next={nextMilestone(1204)} paired /></Card>
      <Button variant="secondary" onClick={() => setOpen(true)}>Open the sheet</Button>
      <TideChartSheet open={open} onClose={() => setOpen(false)} days={week} />
    </Part>
  );
}

const FACES: { label: string; props: Omit<PadFaceProps, 'mineColor' | 'theirColor'> }[] = [
  { label: 'Open', props: { state: 'open', canPress: true } },
  { label: 'Holding', props: { state: 'open', canPress: true, active: true, partnerHolding: true } },
  { label: 'Mine', props: { state: 'mine-waiting', canPress: false } },
  { label: 'Mine, earlier', props: { state: 'mine-waiting', canPress: true, earlier: true } },
  { label: 'Theirs', props: { state: 'theirs-waiting', canPress: true } },
  { label: 'Met', props: { state: 'complete', canPress: false } },
];

function PadPart() {
  return (
    <Part id="pad" title="Paw Hold">
      <Card>
        <div className="grid grid-cols-3 gap-x-2 gap-y-5">
          {FACES.map((f) => (
            <div key={f.label} className="flex flex-col items-center gap-2 text-sm text-ink-2">
              <div className="mr-pad" style={{ width: 92, height: 92 }}><PadFace {...f.props} mineColor="var(--oh-primary)" theirColor="var(--oh-accent)" /></div>
              {f.label}
            </div>
          ))}
        </div>
      </Card>
    </Part>
  );
}

function TidePart() {
  const today = useLocalDay();
  const [points, setPoints] = useState(Number(params.get('points') ?? 11));
  const goal: TideGoalView = {
    week: isoWeekOf(today), points, tiers: RHYTHM.tide.tiers, reached: tierFor(points), open: true, next: nextTideMark(points),
    range: { from: '2026-03-09', to: '2026-03-15' },
  };
  return (
    <Part id="tide" title="Tide Goal">
      <TideCard goal={goal} />
      <div className="flex flex-wrap gap-2">
        {[0, 3, 4, 9, 15, 16, 28].map((n) => <Chip key={n} selected={n === points} onClick={() => setPoints(n)}>{n}</Chip>)}
      </div>
    </Part>
  );
}

function AshorePart() {
  const today = useLocalDay();
  const [open, setOpen] = useState(params.get('sheet') === 'ashore');
  return (
    <Part id="ashore" title="Ashore and tucked in">
      <Card className="flex items-center gap-3">
        <OtterAvatar look={undefined} size={56} />
        <AshoreChip until={addDays(today, 4)} color="var(--oh-accent)" title={t('ashore.popover', { partner: 'Robin', date: 'Saturday' })} />
      </Card>
      <Button variant="secondary" onClick={() => setOpen(true)}>{t('ashore.title')}</Button>
      <AshoreSheet open={open} onClose={() => setOpen(false)} />
      <TuckInButton variant="row" />
      <TuckedNote both={false} resting day={today} />
      <TuckedNote both resting={false} day={today} />
    </Part>
  );
}

function LivePart() {
  const { me, partner } = useSession();
  const [ashore, setAshore] = useState(false);
  return (
    <Part id="live" title="On your own Raft">
      <Card className="flex flex-col gap-4">
        <TideChart />
        <TideChart compact />
        <Button size="sm" onClick={() => void stampDay('tool', 'meta-rhythm')}>Be in today</Button>
      </Card>
      <Card className="flex justify-center"><PawHoldPad /></Card>
      <TideGoalCard />
      <div className="flex flex-wrap items-center gap-3">
        <TuckInButton />
        <Button size="sm" variant="secondary" onClick={() => setAshore(true)}>{t('ashore.title')}</Button>
        {me && <AshoreBadge memberId={me.id} />}
        {partner && <AshoreBadge memberId={partner.id} />}
      </div>
      <AshoreSheet open={ashore} onClose={() => setAshore(false)} />
    </Part>
  );
}

function Demo() {
  const [milestone, setMilestone] = useState<number | null>(Number(params.get('sheet')) || null);
  useEffect(() => {
    const theme = params.get('theme');
    if (theme) document.documentElement.dataset.theme = theme;
  }, []);
  return (
    <>
      <main className="h-dvh overflow-y-auto bg-bg px-4 pb-16 pt-6">
        <div className="mx-auto flex max-w-md flex-col gap-8">
          <h1 className="font-display text-2xl font-bold text-ink">Tide Chart kit</h1>
          <ChartPart />
          <PadPart />
          <TidePart />
          <AshorePart />
          <Part id="pace" title="Pace"><Card><PacePicker /></Card></Part>
          <Part id="milestones" title="Milestones">
            <div className="flex flex-wrap gap-2">
              {[10, 25, 50, 100, 200, 365, 730].map((n) => <Chip key={n} onClick={() => setMilestone(n)}>{n}</Chip>)}
            </div>
          </Part>
          <LivePart />
        </div>
      </main>
      <MilestoneSheet n={milestone} onClose={() => setMilestone(null)} />
      <RhythmHost />
      <UiRoot />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Demo /></StrictMode>);
