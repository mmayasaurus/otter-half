// The front door: today's six in one tap, and three other ways to play.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import { Button, Menu, PartnerGate, Screen, cx, toast } from '@/core/ui';
import { barnacle } from '@/kits/party-play-kit';
import { HostLine, PartnerOtter, SealedBubble } from '@/kits/party-stage-kit';
import { CLIMB, DAILY_N, MAX_CLIMBS } from '../config';
import { useBank } from '../hooks/useBank';
import { useCarried } from '../hooks/useCarried';
import { useTallies } from '../hooks/useFinish';
import { usePartnerNearby } from '../hooks/useLiveLink';
import { useStart } from '../hooks/useStart';
import { useTriviaSessions, type StackRow, type Trivia } from '../hooks/useTriviaSessions';
import { starsFor } from '../logic/climb';
import { COLL } from '../logic/plan';
import type { SoloStats } from '../logic/types';
import { RopeGlyph, ShellDot, WaveGlyph } from '../ui/glyphs';
import { Totals } from '../ui/Totals';
import { BARNACLE } from '../ui/who';
import { recordLine } from './DuelResult';
import { CategoriesSheet, ComfortSheet, DuelSheet, HowSheet } from './sheets';
import { storedRun } from './Solo';

const TIER_NAMES = { d1: 'easy', d2: 'medium', d3: 'hard' } as const;

function Mode({ title, line, extra, art, children, name }: { title: string; line: string; extra?: ReactNode; art: ReactNode; children?: ReactNode; name: string }) {
  return (
    <section data-mode={name} className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-semibold leading-tight text-ink">{title}</h2>
          <p className="mt-1 text-base leading-snug text-ink-2">{line}</p>
          {extra ? <p className="nums mt-1.5 text-sm font-bold leading-snug text-ink">{extra}</p> : null}
        </div>
        <span aria-hidden="true" className="flex h-14 w-14 flex-none items-center justify-center rounded-control bg-tone-soft text-tone">{art}</span>
      </div>
      {children}
    </section>
  );
}

function Stack({ rows }: { rows: StackRow[] }) {
  const nav = useNav();
  const partner = usePartner();
  if (!rows.length) return null;
  const bubble = { pop: 'both', live: 'both', theirs: 'theirs', climb: 'theirs', resume: 'empty' } as const;
  return (
    <ul data-stack="" className="flex flex-col gap-2" aria-label="Ready for you">
      {rows.map((row) => (
        <li key={row.key}>
          <button type="button" data-row={row.kind} onClick={() => nav.go(row.path)}
            className="flex min-h-16 w-full items-center gap-3 rounded-card bg-surface px-3 py-2 text-left shadow-card active:translate-y-px">
            <SealedBubble state={bubble[row.kind]} size="sm" {...(partner ? { who: partner } : {})} label="" />
            <span className="min-w-0 flex-1 text-base font-bold leading-snug text-ink [overflow-wrap:anywhere]">{row.title}</span>
            <ChevronRight size={20} aria-hidden="true" className="flex-none text-ink-3" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function DailyCard({ trivia, busy, onOpen }: { trivia: Trivia; busy: boolean; onOpen: () => void }) {
  const me = useMe();
  const partner = usePartner();
  const { daily } = trivia;
  // Played without a connection and not handed over yet.
  const kept = useCarried().all.find((c) => c.day === trivia.today);
  const buckets = kept ? { ...trivia.buckets, daily: kept.answers.length === DAILY_N ? 'mine-done' as const : 'started' as const } : trivia.buckets;
  const dailyProgress = kept ? Math.max(kept.answers.length, trivia.dailyProgress) : trivia.dailyProgress;
  const summary = daily?.summary?.kind === 'daily' ? daily.summary : null;
  const mineKnown = kept?.known ?? trivia.dailyKnown;
  const line = buckets.daily === 'both-done' ? (summary ? `Between you, you knew ${summary.known} of ${DAILY_N}.` : 'You have both played. The pearls are ready to count.')
    : buckets.daily === 'mine-done'
      ? `Yours are in: you knew ${mineKnown} of ${DAILY_N}. ${partner ? 'The "between you" line lands when you\'ve both played.' : 'Your partner gets the same six once you are linked.'}`
      : buckets.dailyPartnerDone ? "Today's six is ready when you are. The same six for both of you." : 'Six questions. The same six for both of you.';
  const shells = Array.from({ length: DAILY_N }, (_, i) => {
    if (buckets.daily === 'both-done' && summary) {
      const row = summary.rows[i];
      const a = daily?.steps[i]?.a;
      return row && (row.x === a || row.y === a) ? 'pearl' as const : 'done' as const;
    }
    return i < dailyProgress ? 'done' as const : 'todo' as const;
  });
  const label = buckets.daily === 'both-done' ? 'See it' : buckets.daily === 'started' ? `Carry on (${dailyProgress} of ${DAILY_N})` : "Play today's six";
  return (
    <section data-mode="daily" data-daily={buckets.daily} data-me={me.id} className="relative overflow-hidden rounded-card bg-tone-soft p-5 shadow-card">
      <WaveGlyph className="pointer-events-none absolute -right-3 top-2 h-12 w-32 text-tone opacity-20" />
      <h2 className="font-display text-2xl font-semibold leading-tight text-ink">Daily Six</h2>
      <p className="mt-1.5 text-base leading-snug text-ink">{line}</p>
      <div className="my-4 flex max-w-xs justify-between" aria-hidden="true">{shells.map((state, i) => <ShellDot key={i} state={state} />)}</div>
      {buckets.daily === 'mine-done' ? null
        : <Button size="lg" block variant={buckets.daily === 'both-done' ? 'secondary' : 'primary'} loading={busy} onClick={onOpen}>{label}</Button>}
    </section>
  );
}

export function Lobby() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { online, pendingWrites } = useConnection();
  const trivia = useTriviaSessions();
  const bank = useBank();
  const { starting, openDaily, startLeg, startClimb, startLive } = useStart(trivia, bank);
  const tallies = useTallies();
  const keptHere = useCarried().all.length > 0;
  const nearby = usePartnerNearby(['party-sandbar']);
  const { data: solo } = useDoc<SoloStats>(COLL.solo, me.id);
  const [sheet, setSheet] = useState<'leg' | 'live' | 'categories' | 'how' | 'comfort' | null>(null);
  const close = (): void => setSheet(null);
  const loading = bank.status === 'loading';
  const broken = bank.status === 'error';

  // A difficulty has been all the way round: say so once.
  const [tides, setTides] = useMySetting('party-trivia.tides', { d1: 1, d2: 1, d3: 1 });
  const told = useRef(false);
  useEffect(() => {
    if (bank.status !== 'ready' || told.current) return;
    const turned = (['d1', 'd2', 'd3'] as const).filter((key) => bank.cycles[key] > tides[key]);
    if (!turned.length) return;
    told.current = true;
    toast(`A new tide: the ${turned.map((key) => TIER_NAMES[key]).join(' and ')} questions are reshuffled.`);
    void setTides(bank.cycles);
  }, [bank.status, bank.cycles, tides, setTides]);

  const legId = trivia.buckets.myLegs[0];
  const legRow = trivia.stack.find((row) => row.kind === 'resume' && row.path === `/s/${legId}`);
  const stored = storedRun();
  const best = tallies.climbs ? starsFor(CLIMB, tallies.climbBest) : 0;
  const starWords = best === 0 ? '' : ` · ${['', 'one star', 'two stars', 'three stars'][best]}`;
  const canLive = online && nearby && !!partner;

  return (
    <Screen title="Trivia Tides" back actions={(
      <Menu label="More" items={[
        { label: 'Categories', onSelect: () => setSheet('categories') },
        { label: 'How it works', onSelect: () => setSheet('how') },
        { label: 'Comfort', onSelect: () => setSheet('comfort') },
      ]} />
    )}>
      <div className="flex flex-col gap-4 pb-4">
        <HostLine text={barnacle.line('welcome', day.today())} />
        <Stack rows={trivia.stack} />
        <DailyCard trivia={trivia} busy={starting === 'daily'} onOpen={() => void openDaily()} />
        {broken ? (
          <div role="alert" data-bank-error="" className="flex flex-col gap-3 rounded-card bg-warn-soft p-4 text-ink">
            <p className="text-base font-bold leading-snug">The question bank got tangled. Try again.</p>
            <Button variant="secondary" onClick={bank.retry}>Try again</Button>
          </div>
        ) : null}
        <PartnerGate compact title="Two otters needed" body="Duels and Climbs open as soon as your partner has joined. The Daily Six and the Spar are ready now.">
          <Mode name="duel" title="Duel" line="Seven questions. The last one counts double." art={<DuelArt />}
            extra={tallies.duels && partner ? `Duels between you: ${recordLine(tallies, me.id, partner)}` : undefined}>
            {broken ? null : (
              <div className="flex flex-col gap-2">
                {trivia.liveRoom ? <Button block variant="secondary" onClick={() => nav.go(`/r/${trivia.liveRoom}`)}>Back to your live Duel</Button>
                  : canLive ? <Button block variant="secondary" loading={loading || starting === 'live'} onClick={() => setSheet('live')}>Play live</Button> : null}
                {legRow ? <Button block variant="secondary" onClick={() => nav.go(legRow.path)}>Carry on with your leg</Button>
                  : legId ? (
                    <div className="flex items-center gap-3 rounded-control bg-surface-2 px-3 py-2">
                      <span className="min-w-0 flex-1 text-sm font-bold leading-snug text-ink">Your leg is already floating.</span>
                      <Button size="sm" variant="ghost" onClick={() => nav.go(`/s/${legId}`)}>Look at it</Button>
                    </div>
                  ) : <Button block variant="secondary" loading={loading || starting === 'leg'} onClick={() => setSheet('leg')}>Start a leg</Button>}
              </div>
            )}
          </Mode>
          <Mode name="climb" title="Climb" line="One team, twelve steps, three ropes." art={<RopeGlyph className="h-8 w-8 text-tone" />}
            extra={tallies.climbBest ? `Your best: step ${tallies.climbBest}${starWords}` : undefined}>
            <div className="flex flex-col gap-2">
              {trivia.climbs.map((m) => (
                <Button key={m.id} block variant="secondary" onClick={() => nav.go(`/climb/m/${m.id}`)}>{`Carry on, step ${m.data.state.step}`}</Button>
              ))}
              {broken || trivia.climbs.length >= MAX_CLIMBS ? null : (
                <Button block variant={trivia.climbs.length ? 'ghost' : 'secondary'} loading={loading || starting === 'climb'} onClick={() => void startClimb()}>Start a climb</Button>
              )}
            </div>
          </Mode>
        </PartnerGate>
        <Mode name="solo" title="Spar" line="Barnacle fancies a round." art={<PartnerOtter who={BARNACLE} size={44} silent />}
          extra={solo?.runs ? `${solo.runs} ${solo.runs === 1 ? 'spar' : 'spars'} · ${solo.wins} won · ${solo.correct} of ${solo.answered} answered` : undefined}>
          {broken ? null : <Button block variant="secondary" loading={loading} onClick={() => nav.go('/solo')}>{stored ? 'Carry on with Barnacle' : 'Spar with Barnacle'}</Button>}
        </Mode>
        <section className="flex flex-col gap-2">
          <Totals />
          <Button variant="ghost" block onClick={() => nav.go('/history')}>Past tides</Button>
        </section>
        <p className={cx('nums text-center text-sm font-semibold text-ink-2', loading && 'opacity-0')} data-met="">Questions met: {bank.met.seen} of {bank.met.total}</p>
        {(pendingWrites > 0 || keptHere) && !online ? <p role="status" className="text-center text-sm text-ink-2">Saved on this phone, will sync.</p> : null}
      </div>
      <DuelSheet open={sheet === 'leg' || sheet === 'live'} live={sheet === 'live'} onClose={close} busy={starting === 'leg' || starting === 'live'}
        onLive={(pace) => void startLive(pace).then(close)} onLeg={() => void startLeg().then(close)} />
      <CategoriesSheet open={sheet === 'categories'} onClose={close} bank={bank} />
      <HowSheet open={sheet === 'how'} onClose={close} />
      <ComfortSheet open={sheet === 'comfort'} onClose={close} />
    </Screen>
  );
}

function DuelArt() {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M5 13.5a4 4 0 0 1 4-4h11a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4h-6l-5 4v-4a4 4 0 0 1-4-4z" />
      <path d="M28 17h3a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4v4l-5-4h-6a4 4 0 0 1-3.6-2.3" />
      <path d="M10.5 16h.01M14.5 16h.01M18.5 16h.01" />
    </svg>
  );
}
