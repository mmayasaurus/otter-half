// The open record of one day: the answers, and whatever each of you did (spec 3.8).
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { go, link } from '@/core/nav';
import { now, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Avatar, Button, Card, EmptyState, Screen, Section, Skeleton } from '@/core/ui';
import { raftDayKey, TeaseBanner } from '@/kits/word-duo-kit';
import { WordRow } from '@/kits/word-play-kit';
import { BiteMotif } from './art';
import { BITE_NAME, LINES, tideOf } from './content';
import { useHub } from './hub';
import { DayCloser, useDayOutcome } from './outcome';
import { CodePath, DropGlyphs, Stone, StonesPath, TanglePath } from './Paths';
import { Redirect, usePatience } from './Reveal';
import { biteState, BITES, closingResult, dayTitle, didNothing, MODULE } from './rules';
import { useProgress, useTable } from './store';
import type { Bite, DayResult, OpenTable } from './types';

function Answer({ bite, table }: { bite: Bite; table: OpenTable }): ReactElement {
  if (bite === 'code') return <WordRow length={table.code.len} letters={[...table.code.answer]} size="md" label={`The word was ${table.code.answer.toUpperCase()}`} />;
  if (bite === 'tangle') {
    return (
      <div className="flex w-full flex-col items-center gap-1">
        <WordRow length={7} letters={[...table.tangle.answer]} size="md" label={`The word was ${table.tangle.answer.toUpperCase()}`} />
        <p className="font-bold tracking-widest text-ink-2">from {table.tangle.letters.toUpperCase()}</p>
      </div>
    );
  }
  const { start, target, par, commonPath } = table.stones;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex flex-wrap items-center justify-center gap-1">
        {[start, ...commonPath].map((word, i, all) => <Stone key={word} size="sm" word={word} from={all[i - 1]} index={i} end={word === target} />)}
      </div>
      <p className="font-bold text-ink-2">One way across · par {par}</p>
    </div>
  );
}

function Path({ bite, result, table }: { bite: Bite; result: DayResult; table: OpenTable }): ReactElement | null {
  if (bite === 'code') return result.code && <CodePath result={result.code} answer={table.code.answer} letters />;
  if (bite === 'tangle') return result.tangle && <TanglePath result={result.tangle} answer={table.tangle.answer} />;
  return result.stones && <StonesPath result={result.stones} table={table.stones} letters />;
}

function Column({ member, drops, children }: { member: Member; drops: 0 | 1 | 2 | 3; children: ReactNode }): ReactElement {
  return (
    <section aria-label={member.name} className="flex min-w-0 flex-col items-center gap-2 rounded-control bg-surface-2 p-2.5">
      <header className="flex max-w-full items-center gap-1.5"><Avatar member={member} size={24} decorative /><span className="truncate font-bold">{member.name}</span></header>
      <DropGlyphs drops={drops} size={18} />
      {children}
    </section>
  );
}

function BiteSection({ bite, dayKey, table, columns, folded }: {
  bite: Bite; dayKey: string; table: OpenTable; columns: { member: Member; result: DayResult }[]; folded: boolean;
}): ReactElement {
  const [opened, setOpened] = useState(false);
  const shown = columns.filter(({ result }) => result[bite] !== null);
  return (
    <Section title={<span className="flex items-center gap-2"><BiteMotif bite={bite} size={32} />{BITE_NAME[bite]}</span>}>
      <Card>
        {folded && !opened ? (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => go(link(MODULE, `/replay/${dayKey}/${bite}`))}>Play it unscored</Button>
            <Button variant="ghost" onClick={() => setOpened(true)}>Show the answer</Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <Answer bite={bite} table={table} />
            {shown.length > 0 && (
              <div className={shown.length === 2 ? 'grid w-full grid-cols-2 items-start gap-2' : 'w-full'}>
                {shown.map(({ member, result }) => (
                  <Column key={member.id} member={member} drops={result[bite]!.drops}><Path bite={bite} result={result} table={table} /></Column>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>
    </Section>
  );
}

function Record({ dayKey, table, past, tease }: { dayKey: string; table: OpenTable; past: boolean; tease?: { by: string; text: string } }): ReactElement {
  const me = useMe();
  const partner = usePartner();
  const { progress, loading } = useProgress(dayKey);
  const outcome = useDayOutcome(dayKey, table);
  const { round, markSeen } = outcome.handle;
  const { both, theirs, combined } = outcome;
  const spent = usePatience();
  // My own part is mine to read at once, even while this phone has not filed the day yet.
  const mine = useMemo(() => {
    const own = outcome.mine ?? closingResult(dayKey, me.id, progress, table, now());
    return didNothing(own) ? null : own;
  }, [outcome.mine, dayKey, me.id, progress, table]);
  useEffect(() => {
    if (both) markSeen();
  }, [both, markSeen]);

  if (loading || round.loading) return <Skeleton variant="card" height={320} />;
  if (!past && !both) return spent ? <Redirect to="/" /> : <Skeleton variant="card" height={320} />;

  const columns = [...(mine ? [{ member: me, result: mine }] : []), ...(partner && theirs && !didNothing(theirs) ? [{ member: partner, result: theirs }] : [])];
  const complete = columns.filter(({ result }) => result.complete);
  const solo = past && complete.length === 1 ? complete[0]! : null;
  const done = (bite: Bite): boolean => biteState(progress, bite) === 'done' || Boolean(outcome.mine?.complete);
  return (
    <div className="flex flex-col gap-5">
      {past && <DayCloser dayKey={dayKey} />}
      {both && (
        <Card tone="cove" as="section" aria-label="The tide">
          <p className="font-display text-2xl leading-tight font-bold">{tideOf(outcome.tide).name}</p>
          <p className="nums mt-1 text-ink-2">Together {combined} of 18</p>
          <Button className="mt-3" variant="secondary" onClick={() => go(link(MODULE, `/reveal/${dayKey}`))}>Watch the reveal</Button>
        </Card>
      )}
      {solo && (
        <Card variant="flat" as="section" aria-label="Solo paddle">
          <p className="font-display text-xl font-bold">Solo paddle</p>
          <p className="nums mt-1 text-ink-2">{solo.member.name} caught {solo.result.total} of 9 drops</p>
        </Card>
      )}
      {tease && <TeaseBanner tease={tease} />}
      {BITES.map((bite) => <BiteSection key={bite} bite={bite} dayKey={dayKey} table={table} columns={columns} folded={past && !done(bite)} />)}
      <Button variant="secondary" block onClick={() => go(link(MODULE, `/replay/${dayKey}/code`))}>Replay unscored</Button>
    </div>
  );
}

export function Shoreline({ dayKey }: { dayKey: string }): ReactElement {
  useHub(`/shore/${dayKey}`);
  const past = dayKey < raftDayKey();
  const { status, table, tease } = useTable(dayKey, { create: false, dayReady: true });
  const spent = usePatience(2500);
  let body: ReactNode;
  if (table) body = <Record key={dayKey} dayKey={dayKey} table={table} past={past} tease={tease} />;
  else if (status === 'newer') body = <EmptyState icon="🌊" title={LINES.tableNewer} />;
  else if (!spent) body = <Skeleton variant="card" height={320} />;
  else {
    body = (
      <EmptyState
        icon="🐚" title={LINES.noTable} body={LINES.noTableHint}
        action={<Button variant="secondary" onClick={() => go(link(MODULE, '/archive'), { replace: true })}>Open the archive</Button>}
      />
    );
  }
  return <Screen title={past ? 'Shoreline' : "Today's shoreline"} subtitle={dayTitle(dayKey)}>{body}</Screen>;
}
