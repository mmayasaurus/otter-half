// Today: three bites, the seal, the reveal, and the ways onward (spec 3.1 and 3.6).
import { useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Archive as ArchiveIcon, CircleHelp, Settings } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { go, link } from '@/core/nav';
import { now, useConnection, useMe, usePartner } from '@/core/sdk';
import { Avatar, Button, Card, Chip, cx, EmptyState, IconButton, ListRow, OtterAvatar, Screen, Section, Skeleton, TextField, toast } from '@/core/ui';
import { SealedWaiting, TeaseBanner, useBothPlayedTally, useRaftDay } from '@/kits/word-duo-kit';
import { ResultGlyphs, useCalmMode, useVouchCount, VouchInbox } from '@/kits/word-play-kit';
import { BiteMotif, WaxSeal } from './art';
import { BITE_NAME, fill, LINES, TEASES, tideOf } from './content';
import { useHub } from './hub';
import { DayCloser, useDayOutcome, type DayOutcome } from './outcome';
import { CalmTag, codeMarks, DropGlyphs } from './Paths';
import {
  allEnded, biteState, BITES, cleanTease, clock, codeGuesses, codeResult, dayTitle, MODULE, nextBite, previousDay,
  stonesResult, tangleResult, TEASE_MAX,
} from './rules';
import { HowTo, SettingsSheet, useGuide } from './Sheets';
import { keep, saveProgress, teaseIdeas, useDayRecords, usePastTables, useProgress, useStoredTable, useTable, type TableHandle } from './store';
import type { Bite, DayProgress, Drops, OpenTable } from './types';
import { useNeighbours, usePracticeLink, useWaitingWays } from './ways';

const CLOSE_AT_ONCE = 10;

/** Days that still need something: my own line, the tide of a day we both finished, or last, its unpaid rewards. */
export function DayClosers({ today }: { today: string }): ReactElement {
  const me = useMe();
  const { tables } = usePastTables(today);
  const { records } = useDayRecords();
  const open = tables.filter(({ dayKey, table }) => {
    if (!table) return false;
    const record = records.get(dayKey);
    const lines = Object.values(record?.members ?? {});
    return !record?.members?.[me.id] || (!record.settled && lines.filter((l) => l.complete).length === 2);
  });
  const unpaid = tables.filter(({ dayKey, table }) => {
    const record = records.get(dayKey);
    return table && record?.members?.[me.id] && record.settled && !record.paid;
  });
  return <>{[...open, ...unpaid].slice(0, CLOSE_AT_ONCE).map(({ dayKey }) => <DayCloser key={dayKey} dayKey={dayKey} />)}</>;
}

// ---- the three cards -------------------------------------------------------------------------------------------

function summary(bite: Bite, progress: DayProgress, table: OpenTable): { drops: Drops; node: ReactNode } {
  if (bite === 'code') {
    const r = codeResult(progress, table)!;
    return { drops: r.drops, node: <ResultGlyphs rows={codeMarks(r.guesses, table.code.answer)} size={12} maxRows={8} /> };
  }
  if (bite === 'tangle') {
    const r = tangleResult(progress)!;
    return { drops: r.drops, node: r.calm ? <CalmTag /> : <span className="nums font-display text-xl font-bold">{clock(r.ms)}</span> };
  }
  const r = stonesResult(progress, table)!;
  return { drops: r.drops, node: <span className="nums font-bold text-ink-2">{r.laid} laid · par {table.stones.par}</span> };
}

function detail(bite: Bite, progress: DayProgress | null, table: OpenTable, calm: boolean): string {
  const started = biteState(progress, bite) === 'started';
  if (bite === 'code') {
    const rows = codeGuesses(table.code.len);
    return started ? `${progress!.code!.guesses.length} of ${rows} guesses used` : `${table.code.len} letters · ${rows} guesses`;
  }
  if (bite === 'tangle') {
    if (started) return progress!.tangle!.calm ? 'Picked up where you left it' : 'Clock is running';
    return `7 letters · ${calm ? 'no clock' : 'against the clock'}`;
  }
  const laid = progress?.stones?.laid.length ?? 0;
  return started ? `${laid} stone${laid === 1 ? '' : 's'} laid` : `4 letters · par ${table.stones.par}`;
}

function BiteCard({ bite, dayKey, progress, table, tucked }: { bite: Bite; dayKey: string; progress: DayProgress | null; table: OpenTable; tucked: boolean }): ReactElement {
  const still = useReducedMotion();
  const [calm] = useCalmMode();
  const state = biteState(progress, bite);
  const done = state === 'done' ? summary(bite, progress!, table) : null;
  return (
    <motion.div
      animate={done || still ? { y: 0 } : { y: [0, -3, 0] }}
      transition={done || still ? { duration: 0.3 } : { duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: BITES.indexOf(bite) * 0.5 }}
      className={cx(tucked && bite !== 'code' && '-mt-2')}
    >
      <Card onClick={() => go(link(MODULE, `/bite/${dayKey}/${bite}`))} padded="sm">
        <span className="flex items-center gap-3">
          <BiteMotif bite={bite} size={52} />
          <span className="flex min-w-0 grow flex-col items-start gap-1 text-left">
            <span className="font-display text-lg leading-tight font-bold">{BITE_NAME[bite]}</span>
            {done ? <DropGlyphs drops={done.drops} size={20} /> : <span className="text-ink-2">{detail(bite, progress, table, calm)}</span>}
          </span>
          {done ? <span className="shrink-0">{done.node}</span> : (
            <span className="shrink-0 rounded-pill bg-tone-soft px-3 py-1 font-bold text-tone">{state === 'started' ? 'Continue' : 'Play'}</span>
          )}
        </span>
      </Card>
    </motion.div>
  );
}

// ---- the tease -------------------------------------------------------------------------------------------------

function TeaseComposer({ dayKey, partnerName, leave }: { dayKey: string; partnerName: string; leave: (text: string) => Promise<void> }): ReactElement {
  const me = useMe();
  const { online } = useConnection();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const ideas = useMemo(() => teaseIdeas(TEASES, dayKey, me.id), [dayKey, me.id]);
  const ready = cleanTease(text) !== '';

  const send = async (): Promise<void> => {
    if (!ready || busy) return;
    if (!online) return void toast('Your tease needs a connection.', { tone: 'warn' });
    setBusy(true);
    try {
      await leave(cleanTease(text));
      sfx.play('pop');
      haptics.tap();
    } catch (error) {
      console.warn('word-tide-table: the tease was not left', error);
      toast("That didn't save. Try again in a moment.", { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card variant="flat" as="section" aria-label="Leave a tease">
      <div className="flex flex-col gap-3">
        <TextField
          label={`Leave ${partnerName} a one-line tease`} hint={LINES.teaseHelper} value={text} onChange={setText}
          onSubmit={() => void send()} maxLength={TEASE_MAX} autoComplete="off" enterKeyHint="send"
        />
        <div className="flex flex-wrap gap-2">
          {ideas.map((idea) => <Chip key={idea} size="sm" selected={text === idea} onClick={() => setText(idea)}>{idea}</Chip>)}
        </div>
        <div className="flex items-center gap-2">
          <p className="grow text-sm text-ink-2">Once it's left, it's left.</p>
          <Button size="sm" variant="ghost" onClick={() => keep(saveProgress(dayKey, me.id, { teaseSkipped: true }))}>Skip</Button>
          <Button size="sm" variant="secondary" disabled={!ready} loading={busy} onClick={() => void send()}>Leave it</Button>
        </div>
      </div>
    </Card>
  );
}

// ---- the day's status ------------------------------------------------------------------------------------------

function DayStatus({ dayKey, outcome, progress, handle, yesterday }: {
  dayKey: string; outcome: DayOutcome; progress: DayProgress; handle: TableHandle; yesterday: string | null;
}): ReactElement | null {
  const me = useMe();
  const partner = usePartner();
  const ways = useWaitingWays(yesterday);
  const { round } = outcome.handle;
  const { mine, theirs, both } = outcome;

  if (!partner) {
    const caught = mine?.total ?? 0;
    return (
      <Card variant="flat" as="section" aria-label="Your day">
        <p className="font-display text-lg font-bold">9 drops possible, {caught} caught.</p>
        <p className="mt-1 text-ink-2">{LINES.soloNote}</p>
      </Card>
    );
  }
  if (both && !progress.revealSeenAt) {
    return (
      <div className="flex flex-col items-center">
        <div className="-mb-3 flex items-end gap-6" aria-hidden="true">
          <OtterAvatar look={me.otter} size={76} mood="excited" />
          <OtterAvatar look={partner.otter} size={76} mood="excited" />
        </div>
        <Button size="lg" variant="accent" block className="relative" onClick={() => go(link(MODULE, `/reveal/${dayKey}`))}>Open the reveal</Button>
      </div>
    );
  }
  if (both) {
    return (
      <Card tone="cove" as="section" aria-label="Today's tide">
        <p className="font-display text-2xl leading-tight font-bold">{tideOf(outcome.tide).name}</p>
        <p className="nums mt-1 text-ink-2">{partner.name} {theirs!.total} · {me.name} {mine!.total} · together {outcome.combined} of 18</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => go(link(MODULE, `/reveal/${dayKey}`))}>Replay the reveal</Button>
          <Button variant="ghost" onClick={() => go(link(MODULE, `/shore/${dayKey}`))}>Today's shoreline</Button>
        </div>
      </Card>
    );
  }
  if (!round.myDone) return null;
  const { tease } = handle;
  return (
    <div className="flex flex-col gap-5">
      {tease ? <TeaseBanner tease={tease} /> : !progress.teaseSkipped && !round.theirDone && (
        <TeaseComposer dayKey={dayKey} partnerName={partner.name} leave={handle.leaveTease} />
      )}
      <SealedWaiting round={round} moduleId={MODULE} actions={ways.map(({ label, hint, icon, href }) => ({ label, hint, icon, href }))} />
    </div>
  );
}

function Seal({ fresh }: { fresh: boolean }): ReactElement {
  const me = useMe();
  const still = useReducedMotion();
  return (
    <motion.div
      role="img" aria-label="Sealed" className="pointer-events-none absolute -bottom-5 left-[46%] z-10 drop-shadow"
      initial={fresh ? (still ? { opacity: 0 } : { scale: 2.4, opacity: 0, rotate: -24 }) : false}
      animate={{ scale: 1, opacity: 1, rotate: -10 }} transition={still ? { duration: 0.2 } : { duration: 0.35, delay: 0.5, ease: [0.5, 0, 0.9, 0.6] }}
      onAnimationComplete={() => {
        if (!fresh) return;
        sfx.play('place');
        haptics.medium();
      }}
    >
      <WaxSeal color={me.color} />
    </motion.div>
  );
}

/** The table itself, once there is one. */
function Table({ dayKey, handle, yesterday }: { dayKey: string; handle: TableHandle & { table: OpenTable }; yesterday: string | null }): ReactElement {
  const { table, tease } = handle;
  const me = useMe();
  const partner = usePartner();
  const { progress, loading } = useProgress(dayKey);
  const outcome = useDayOutcome(dayKey, table);
  const { round } = outcome.handle;
  const [openedAt] = useState(now);
  if (loading || round.loading) return <Loading />;

  const ended = allEnded(progress);
  const next = nextBite(progress);
  const sealed = ended && partner !== null && !outcome.both && round.myDone;
  return (
    <div className="flex flex-col gap-5">
      {partner && round.theirDone && !ended && (
        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-3 font-bold"><Avatar member={partner} size={36} decorative />{fill(LINES.partnerFinished, { p: partner.name })}</p>
          {tease && <TeaseBanner tease={tease} />}
        </div>
      )}
      <div className={cx('relative flex flex-col', sealed ? 'gap-1' : 'gap-3')}>
        {BITES.map((bite) => <BiteCard key={bite} bite={bite} dayKey={dayKey} progress={progress} table={table} tucked={sealed} />)}
        {sealed && <Seal fresh={(progress?.submittedAt ?? 0) > openedAt - 15_000} />}
      </div>
      {next && (
        <div className="flex flex-col">
          <div className="-mb-2 self-end pr-5" aria-hidden="true"><OtterAvatar look={me.otter} size={64} mood={next === 'code' ? 'calm' : 'happy'} /></div>
          <Button size="lg" block className="relative" onClick={() => go(link(MODULE, `/bite/${dayKey}/${next}`))}>
            {biteState(progress, next) === 'started' ? 'Continue' : 'Play'} {BITE_NAME[next]}
          </Button>
        </div>
      )}
      {ended && progress && <DayStatus dayKey={dayKey} outcome={outcome} progress={progress} handle={handle} yesterday={yesterday} />}
    </div>
  );
}

const Loading = ({ line }: { line?: string }): ReactElement => (
  <div className="flex flex-col gap-3" role="status" aria-label={line ?? 'Loading'}>
    {BITES.map((b) => <Skeleton key={b} variant="card" height={84} />)}
    {line && <p className="text-center text-ink-2">{line}</p>}
  </div>
);

function TodayTable({ dayKey, ready, yesterday }: { dayKey: string; ready: boolean; yesterday: string | null }): ReactElement {
  const handle = useTable(dayKey, { create: true, dayReady: ready });
  const practice = usePracticeLink();
  const again = <Button onClick={handle.retry}>Try again</Button>;
  const toPractice = <Button variant="secondary" onClick={() => go(practice)}>Practice tide</Button>;
  switch (handle.status) {
    case 'ready':
      return <Table key={dayKey} dayKey={dayKey} handle={{ ...handle, table: handle.table! }} yesterday={yesterday} />;
    case 'dictionary':
      return <Loading line={LINES.loadingDict} />;
    case 'dictionary-error':
      return <EmptyState icon="📖" title={LINES.dictFailed} action={again} />;
    case 'offline':
      return <EmptyState icon="🌊" title={LINES.tableOffline} action={toPractice} />;
    case 'newer':
      return <EmptyState icon="🌊" title={LINES.tableNewer} action={toPractice} />;
    case 'error':
      return <EmptyState icon="🪨" title={LINES.tableFailed} action={again} />;
    default:
      return <Loading />;
  }
}

export function Today(): ReactElement {
  useHub('/');
  const { dayKey, ready } = useRaftDay();
  const partner = usePartner();
  const howTo = useGuide(MODULE);
  const [settings, setSettings] = useState(false);
  const yesterday = previousDay(dayKey);
  const { stored } = useStoredTable(yesterday);
  const { records } = useDayRecords();
  const { days } = useBothPlayedTally(MODULE);
  const vouches = useVouchCount();
  const neighbours = useNeighbours();
  const practice = usePracticeLink();
  const lastTide = records.get(yesterday)?.bothPlayed ? records.get(yesterday)?.tide : undefined;

  return (
    <Screen
      title="Tide Table" subtitle={dayTitle(dayKey)}
      actions={
        <>
          <IconButton label="Archive" icon={ArchiveIcon} onClick={() => go(link(MODULE, '/archive'))} />
          <IconButton label="How to play" icon={CircleHelp} onClick={howTo.show} />
          <IconButton label="Settings" icon={Settings} onClick={() => setSettings(true)} />
        </>
      }
    >
      <DayClosers today={dayKey} />
      <TodayTable dayKey={dayKey} ready={ready} yesterday={stored?.table ? yesterday : null} />
      <div className="mt-6 flex flex-col gap-5">
        {partner && days > 0 && <p className="text-center font-bold text-ink-2">Days we've both played: <span className="nums">{days}</span></p>}
        {vouches > 0 && <VouchInbox />}
        {stored?.table && (
          <Card padded={false}>
            <ListRow leading="🐚" title="Yesterday's shoreline" subtitle={lastTide && tideOf(lastTide).name} chevron onClick={() => go(link(MODULE, `/shore/${yesterday}`))} />
          </Card>
        )}
        {neighbours.length > 0 && (
          <Section title="More on the Word Shore today">
            <div className="flex flex-wrap gap-2">
              {neighbours.map(({ id, label, href, icon }) => <Chip key={id} icon={icon} onClick={() => go(href)}>{label}</Chip>)}
            </div>
          </Section>
        )}
        <div className="flex justify-center gap-2">
          <Button variant="ghost" onClick={() => go(practice)}>Practice tide</Button>
          <Button variant="ghost" onClick={() => go(link(MODULE, '/archive'))}>Archive</Button>
        </div>
      </div>
      <HowTo topic="table" open={howTo.open} onClose={howTo.hide} />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}
