// /report and everything below it: the shelf of reports, one report (revealed card by card the first time), a Raft
// Day, and First Season Together.
import { Component, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { haptics, prefersReducedMotion, sfx } from '@/core/fx';
import { back, go, useNav } from '@/core/nav';
import { LABEL } from '@/core/copy';
import { Badge, Button, Card, EmptyState, ListRow, Screen, Section, Skeleton } from '@/core/ui';
import type { TideReport } from '../types';
import { FIRST_SEASON_ID } from '../config';
import { rangeLabel, dayLabel } from '../logic/dates';
import { useReportList, useStore, useTideReport, useTideReportState, type TideReportState } from '../hooks';
import { openKey } from '../store';
import { text } from '../strings';
import { FirstSeasonBody } from './FirstSeasonBody';
import { KeepRow, LitShells, QuietNote, ReactionRow } from './parts';
import { RaftDayCard } from './RaftDayCard';
import { ReportCardView } from './ReportCardView';
import { ReportDaySetting } from './ReportDaySetting';
import { Scene } from './Scenes';

const PAGE = 12;

// ---- the shelf ----------------------------------------------------------------------------------------------------

/** Skeletons for at most 400 ms, then whatever there is. */
function Loading() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 400);
    return () => clearTimeout(t);
  }, []);
  return show ? (
    <div className="flex flex-col gap-4">
      <Skeleton variant="card" height={220} />
      <Skeleton variant="card" height={96} />
    </div>
  ) : null;
}

function NewestTile({ week }: { week: string }) {
  const report = useTideReport(week);
  if (!report) return null;
  return (
    <Card padded={false} onClick={() => go(`/report/${week}`)} className="overflow-hidden text-left">
      <Scene scene="bottle" />
      <div className="flex flex-col gap-3 p-4">
        <div>
          <p className="text-sm font-bold text-tone">{text('screen.newest')}</p>
          <h2 className="font-display text-xl font-semibold text-ink">{rangeLabel(report.from, report.to)}</h2>
        </div>
        <ul className="flex flex-col gap-1.5 text-ink-2">
          {[report.moment, report.number, report.suggestion].map((card) => (
            <li key={card.slot} className="flex items-center gap-2">
              <span aria-hidden="true">{card.art}</span>
              <span className="min-w-0">{card.title}</span>
            </li>
          ))}
        </ul>
        <span className="font-bold text-tone">{LABEL.open}</span>
      </div>
    </Card>
  );
}

function Shelf() {
  const { store } = useStore();
  const reports = useReportList();
  const [rows, setRows] = useState(PAGE);
  const raftDay = store.raftDayView();
  const season = store.firstSeasonView().doc;
  const status = store.reportView(reports[0]?.week).status;
  const earlier = reports.slice(1);
  if (reports.length === 0 && status === 'loading') return <Loading />;
  return (
    <div className="flex flex-col gap-6">
      {reports.length > 0 ? (
        <NewestTile week={reports[0].week} />
      ) : (
        <div className="overflow-hidden rounded-card">
          <Scene scene="bottle" />
          <EmptyState title={text('screen.empty.title')} body={text('screen.empty.body')} />
        </div>
      )}
      {raftDay.doc && (
        <Section title={text('screen.raftdays')}>
          <RaftDayCard month={raftDay.doc.month} variant="home" />
        </Section>
      )}
      {season && (
        <Section title={text('screen.special')}>
          <Card padded={false}>
            <ListRow leading="🎐" title={season.card.title} subtitle={dayLabel(season.day, true)} onClick={() => go(`/report/${FIRST_SEASON_ID}`)} />
          </Card>
        </Section>
      )}
      {earlier.length > 0 && (
        <Section title={text('screen.earlier')}>
          <Card padded={false}>
            {earlier.slice(0, rows).map((r) => (
              <ListRow
                key={r.week}
                leading="🍾"
                title={rangeLabel(r.from, r.to, true)}
                clamp={false}
                trailing={r.kept ? <Badge><span aria-hidden="true">📖</span><span className="sr-only">{text('report.kept')}</span></Badge> : undefined}
                onClick={() => go(`/report/${r.week}`)}
              />
            ))}
          </Card>
          {earlier.length > rows && (
            <Button variant="ghost" block onClick={() => setRows(rows + PAGE)}>{text('screen.earlier.more')}</Button>
          )}
        </Section>
      )}
      <Section title={text('screen.settings')}>
        <ReportDaySetting />
      </Section>
    </div>
  );
}

// ---- one report -----------------------------------------------------------------------------------------------------

function EndPanel({ state, sealed }: { state: TideReportState; sealed: boolean }) {
  return (
    <section className="flex flex-col gap-5 pt-1" aria-label={text('report.end')}>
      <p className="text-center text-ink-2">{text('report.end')}</p>
      {!sealed && <ReactionRow reactions={state.reactions} onReact={state.react} />}
      <KeepRow
        kept={state.kept}
        onKeep={state.keep}
        onOpen={() => {
          void state.keep(); // brings the page back if it was let go in the Logbook
          go('/logbook');
        }}
      />
    </section>
  );
}

function Dots({ step }: { step: number }) {
  return (
    <div role="img" aria-label={text('screen.step.aria', { n: Math.min(step + 1, 3), total: 3 })} className="flex justify-center gap-2">
      {[0, 1, 2].map((i) => (
        <span key={i} className={`h-2 rounded-full transition-all ${i === step ? 'w-6 bg-primary' : 'w-2 bg-line-strong'}`} />
      ))}
    </div>
  );
}

const SWIPE_PX = 48;

/** First visit: one card at a time, then the end panel. */
function Reveal({ report, state, step, onStep }: { report: TideReport; state: TideReportState; step: number; onStep(n: number): void }) {
  const stage = useRef<HTMLDivElement>(null);
  const last = useRef<number | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const cards = [report.moment, report.number, report.suggestion];

  useLayoutEffect(() => {
    const el = stage.current;
    const from = last.current;
    last.current = step;
    if (!el || from === step) return;
    if (prefersReducedMotion()) {
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
    } else if (from === null) {
      sfx.play('pop');
      el.animate(
        [{ clipPath: 'inset(0 0 100% 0 round 24px)', translate: '0 -18px' }, { clipPath: 'inset(0 0 -4% 0 round 24px)', translate: '0 4px', offset: 0.8 }, { clipPath: 'inset(-4% round 24px)', translate: '0 0' }],
        { duration: 320, easing: 'ease-out' },
      );
    } else {
      const dir = step > from ? 1 : -1;
      el.animate(
        [{ opacity: 0, translate: `${dir * 56}px 10px`, rotate: `${dir * 2}deg` }, { opacity: 1, translate: '0 0', rotate: '0deg' }],
        { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }
  }, [step]);

  const onUp = (e: PointerEvent) => {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const dx = e.clientX - from.x;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(e.clientY - from.y) * 1.5) return;
    swiped.current = true;
    onStep(Math.min(3, Math.max(0, step + (dx < 0 ? 1 : -1))));
  };

  return (
    <div
      ref={stage}
      className="flex min-h-[62dvh] touch-pan-y flex-col justify-center"
      onPointerDown={(e) => {
        swiped.current = false;
        start.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={onUp}
      onPointerCancel={() => {
        start.current = null;
      }}
      onClickCapture={(e) => {
        // the click that ends a swipe is not a tap on the card
        if (swiped.current) {
          e.preventDefault();
          e.stopPropagation();
          swiped.current = false;
        }
      }}
    >
      {step < 3 ? <ReportCardView key={step} card={cards[step]} lively /> : (
        <div className="flex flex-col gap-4">
          <div className="overflow-hidden rounded-card"><Scene scene="calm" /></div>
          <EndPanel state={state} sealed={state.status === 'provisional'} />
        </div>
      )}
    </div>
  );
}

function OneReport({ week }: { week: string }) {
  const state = useTideReportState(week);
  const { report, status, opened, markOpened } = state;
  // Decided once, when the report is first here: opening it must not swap the screen under your thumb.
  const [reveal, setReveal] = useState<boolean | null>(null);
  const [step, setStep] = useState(0);
  if (report && reveal === null) setReveal(!opened);

  useEffect(() => {
    if (step === 3 && status === 'ready' && !opened) markOpened();
  }, [step, status, opened, markOpened]);

  const onStep = (n: number) => {
    if (n === step) return;
    sfx.play('flip');
    haptics.light();
    setStep(n);
  };

  const title = report ? rangeLabel(report.from, report.to) : text('screen.report.title');
  const footer = !report || !reveal ? undefined : (
    <div className="flex flex-col gap-3">
      {step < 3 && <Dots step={step} />}
      <div className="flex flex-wrap gap-3">
        {step > 0 && <Button variant="ghost" size="lg" icon={ArrowLeft} aria-label={text('btn.back.aria')} onClick={() => onStep(step - 1)}>{LABEL.back}</Button>}
        {step < 3 ? (
          <Button size="lg" className="flex-auto" iconRight={ArrowRight} onClick={() => onStep(step + 1)}>{LABEL.next}</Button>
        ) : (
          <Button size="lg" variant="secondary" className="flex-auto" onClick={() => back()}>{LABEL.done}</Button>
        )}
      </div>
    </div>
  );

  return (
    <Screen title={title} subtitle={report ? text('screen.report.title') : undefined} footer={footer}>
      {status === 'loading' && <Loading />}
      {!report && status !== 'loading' && <NoReport />}
      {report && reveal !== null && (
        <div className="flex flex-col gap-4">
          <LitShells marks={report.marks} />
          {status === 'provisional' && <p className="mx-auto rounded-pill bg-warn-soft px-4 py-2 text-center text-sm font-bold text-ink">{text('screen.sea.report')}</p>}
          {reveal ? (
            <Reveal report={report} state={state} step={step} onStep={onStep} />
          ) : (
            <>
              {[report.moment, report.number, report.suggestion].map((card) => <ReportCardView key={card.slot} card={card} />)}
              <EndPanel state={state} sealed={status === 'provisional'} />
            </>
          )}
        </div>
      )}
    </Screen>
  );
}

const NoReport = () => (
  <>
    <div className="overflow-hidden rounded-card"><Scene scene="calm" /></div>
    <QuietNote title={text('screen.none.title')} action={<Button variant="secondary" onClick={() => go('/report')}>{text('screen.none.link')}</Button>} />
  </>
);

// ---- Raft Day and First Season --------------------------------------------------------------------------------------------

function RaftDayPage({ month }: { month: string }) {
  const { store } = useStore();
  const { status } = store.raftDayView(month);
  return (
    <Screen title={text('screen.raftday.title')}>
      {status === 'loading' && <Loading />}
      {status === 'none' && <QuietNote title={text('screen.noraftday.title')} action={<Button variant="secondary" onClick={() => go('/report')}>{text('screen.none.link')}</Button>} />}
      {status === 'ready' && <RaftDayCard month={month} variant="full" />}
    </Screen>
  );
}

function FirstSeasonPage() {
  const { store } = useStore();
  const { status, doc, opened } = store.firstSeasonView();
  useEffect(() => {
    if (status === 'ready' && !opened) void store.markOpened(openKey.firstSeason);
  }, [status, opened, store]);
  return (
    <Screen title={text('season.title')}>
      {status === 'loading' && <Loading />}
      {status === 'none' && <QuietNote title={text('screen.noseason.title')} body={text('screen.noseason.body')} action={<Button variant="secondary" onClick={() => go('/report')}>{text('screen.none.link')}</Button>} />}
      {doc && <FirstSeasonBody doc={doc} />}
    </Screen>
  );
}

// ---- routing ----------------------------------------------------------------------------------------------------------------

class Tangled extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  componentDidCatch(error: unknown): void {
    console.error('[meta-recap] the report screen failed', error);
  }
  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <Screen title={text('screen.report.title')}>
        <QuietNote title={text('screen.error.title')} action={<Button onClick={() => this.setState({ failed: false })}>{LABEL.tryAgain}</Button>} />
      </Screen>
    );
  }
}

/** `params['*']` when the shell mounts it; otherwise the part of the address after /report. */
export function TideReportScreen({ params }: { params?: Record<string, string> }) {
  const { full } = useNav();
  const sub = (params?.['*'] ?? /^\/report\/([^?#]*)/.exec(full)?.[1] ?? '').replace(/\/+$/, '');
  const month = /^raft-day\/(.*)$/.exec(sub)?.[1];
  return (
    <Tangled key={sub}>
      {sub === '' ? (
        <Screen title={text('screen.index.title')}><Shelf /></Screen>
      ) : sub === FIRST_SEASON_ID ? (
        <FirstSeasonPage />
      ) : month !== undefined ? (
        <RaftDayPage month={month} />
      ) : (
        <OneReport week={sub} />
      )}
    </Tangled>
  );
}
