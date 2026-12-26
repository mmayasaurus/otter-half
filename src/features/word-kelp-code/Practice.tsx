// Solo practice (spec 3.5): the same board against a word the app picks. Works offline, keeps its place.
import { useEffect, useState } from 'react';
import { Anchor, BookOpen, LifeBuoy } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { db, newId, useDoc, useMe, usePartner } from '@/core/sdk';
import { Button, Card, Chip, Menu, OtterAvatar, Screen, SegmentedControl, Skeleton, confirmDialog } from '@/core/ui';
import { unsealWord, useDictionary } from '@/kits/word-kit';
import { wordMoment } from '@/kits/word-duo-kit';
import { useHowTo } from '@/kits/word-play-kit';
import { useMySetting } from '@/core/services';
import { t } from './copy';
import { MODULE_ID } from './game';
import { HOLD_SETTING, LEN_SETTING } from './HideWord';
import { HowTo } from './HowTo';
import { DictNote, OfflineChip, PlayBoard, StaticBoard, useLinger } from './parts';
import { addPracticeGuess, averageOf, emptyPractice, lengthOf, letGoPractice, markReported, runBoard, startRun, totalsOf } from './practice';
import type { PracticeDoc, PracticeRun, PracticeTotals } from './practice';
import { LENGTHS } from './rules';
import type { BoardView, Len } from './rules';
import { COLL, useAsked } from './store';

function Distribution({ totals, last }: { totals: PracticeTotals; last: number | null }) {
  const top = Math.max(1, ...totals.dist);
  return (
    <figure>
      <figcaption className="mb-2 text-sm font-bold text-ink-2">{t('distribution')}</figcaption>
      <ol className="flex h-24 items-end gap-1">
        {totals.dist.map((n, i) => (
          <li key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" aria-label={`${i + 1}: ${n}`}>
            <span className="nums text-xs text-ink-2" aria-hidden="true">{n > 0 ? n : ''}</span>
            <span className={`w-full rounded-sm ${last === i ? 'bg-accent' : n > 0 ? 'bg-primary' : 'bg-line'}`} style={{ height: `${n > 0 ? Math.max(8, (n / top) * 56) : 3}%` }} aria-hidden="true" />
            <span className="nums text-xs font-bold text-ink-2" aria-hidden="true">{i + 1}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

function Result({ run, board, totals, length }: { run: PracticeRun; board: BoardView; totals: PracticeTotals; length: Len }) {
  const me = useMe();
  const cracked = board.status === 'cracked';
  const average = averageOf(totals);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <Card className="flex flex-col items-center gap-3 text-center">
        <OtterAvatar look={me.otter} size={84} mood={cracked ? 'excited' : 'calm'} />
        <p role="status" className="font-display text-2xl font-bold text-balance">
          {t('answerWas', { word: unsealWord(run.sealed).toUpperCase() })}{cracked && <span className="block text-lg text-good">{t('practiceCracked', { n: board.rows.length })}</span>}
        </p>
        <StaticBoard board={board} length={length} />
      </Card>
      <Card className="flex flex-col gap-3">
        <p className="nums text-center font-bold text-ink">{t('totals', { played: totals.played, cracked: totals.cracked, average: average === null ? '–' : average.toFixed(1) })}</p>
        {totals.cracked > 0 && <Distribution totals={totals} last={cracked ? board.rows.length - 1 : null} />}
      </Card>
    </div>
  );
}

export function Practice() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { query } = nav;
  const howTo = useHowTo(MODULE_ID);
  const asked = useAsked(COLL.practice);
  const { dict, status, retry } = useDictionary();
  const [usualLength] = useMySetting<Len>(LEN_SETTING, 5);
  const [usualHold] = useMySetting(HOLD_SETTING, false);
  const { data } = useDoc<PracticeDoc>(COLL.practice, me.id);

  const wanted = lengthOf(query.get('len'), data?.length ?? usualLength);
  const doc = { ...(data ?? emptyPractice(wanted, usualHold)), length: wanted };
  const run = doc.run[wanted] ?? null;
  const board = run && runBoard(run);
  const open = board?.status === 'open';
  const midWord = open && board.rows.length > 0;

  const save = (next: PracticeDoc) => {
    db.set(COLL.practice, me.id, next, { private: true }).catch((error: unknown) => console.warn(`${MODULE_ID}: practice not stored`, error));
  };

  // The first word of a length lays itself out; every later one waits for "Next word".
  const missing = asked && !run;
  useEffect(() => {
    if (missing && dict) save(startRun(doc, dict, me.id, newId()));
    // Only these two decide it; `doc` is rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing, dict, wanted]);

  const report = run && board && !open && !run.reported ? `${wanted}.${run.idx}` : null;
  useEffect(() => {
    if (!report) return;
    void wordMoment(MODULE_ID, { type: 'finished', ref: `practice.${me.id}.${report}`, mode: 'solo', outcome: board?.status === 'cracked' ? 'win' : 'miss' });
    save(markReported(doc, wanted));
    // Runs once per finished word: `report` names it and turns null when the mark is stored.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report]);

  const setLength = (n: Len) => {
    const next = { ...doc, length: n };
    const old = next.run[n];
    if (dict && old && runBoard(old).status !== 'open') save(startRun(next, dict, me.id, newId()));
    else save(next);
    nav.go(`/practice?len=${n}`, { replace: true });
  };
  const setHold = (holdCourse: boolean) =>
    save({ ...doc, holdCourse, run: run && open ? { ...doc.run, [wanted]: { ...run, holdCourse } } : doc.run });
  const showMe = async () => {
    const ok = await confirmDialog({ title: t('showMeAsk'), body: t('showMeBody'), confirmLabel: t('showMe'), cancelLabel: t('keepGoing') });
    if (!ok) return;
    sfx.play('splash');
    save(letGoPractice(doc, wanted));
  };

  const lingering = useLinger(open === true);
  const playing = !run || open || (lingering && board?.status !== 'let-go');
  const holding = open && run ? run.holdCourse : doc.holdCourse;
  const chrome = {
    title: t('practiceTitle'),
    back: () => nav.go('/'),
    actions: (
      <>
        <OfflineChip />
        <Menu label={t('menu')} items={[
          { label: t('howTo'), icon: BookOpen, onSelect: howTo.show },
          { label: t('showMe'), icon: LifeBuoy, onSelect: () => void showMe(), disabled: !open },
        ]} />
      </>
    ),
    headerExtra: (
      <div className="flex items-center gap-2 pb-2">
        <SegmentedControl
          size="sm" label={t('length')} value={wanted} onChange={setLength} className="min-w-0 flex-1"
          options={LENGTHS.map((n) => ({ value: n, label: String(n), disabled: midWord && n !== wanted }))}
        />
        <Chip size="sm" icon={Anchor} selected={holding} disabled={midWord === true} onClick={() => setHold(!holding)}>{t('holdCourse')}</Chip>
      </div>
    ),
  };
  const sheet = <HowTo open={howTo.open} onClose={howTo.hide} partnerName={partner?.name ?? null} />;

  if (!playing && run && board) {
    return (
      <Screen {...chrome} footer={
        <>
          <DictNote status={status} retry={retry} />
          <Button size="lg" block disabled={!dict} onClick={() => dict && save(startRun(doc, dict, me.id, newId()))}>{t('next')}</Button>
        </>
      }>
        <Result run={run} board={board} totals={totalsOf(doc, wanted)} length={wanted} />
        {sheet}
      </Screen>
    );
  }
  return (
    <Screen {...chrome} scroll={false} padded={false}>
      {run && board ? (
        <PlayBoard key={`${wanted}.${run.idx}`} sealed={run.sealed} board={board} holdCourse={run.holdCourse} onGuess={(word) => save(addPracticeGuess(doc, wanted, word))} />
      ) : (
        <div className="flex flex-col gap-3 p-4">
          <DictNote status={status} retry={retry} />
          {status !== 'error' && <Skeleton lines={4} />}
        </div>
      )}
      {sheet}
    </Screen>
  );
}
