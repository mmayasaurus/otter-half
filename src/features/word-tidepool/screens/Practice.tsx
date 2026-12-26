// A private pool: fresh letters, no partner needed, works offline.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { link, useNav } from '@/core/nav';
import { notify, useMySetting, useStats } from '@/core/services';
import { db, newId, now, useConnection, useMe, usePartner } from '@/core/sdk';
import { Badge, Button, Card, Screen, SegmentedControl, Sheet, toast } from '@/core/ui';
import { hashSeed, recordFind, TRACE_SCORE, type Dictionary } from '@/kits/word-kit';
import { ensurePuzzle, saveGhost, useSealedRound, wordMoment } from '@/kits/word-duo-kit';
import { useCalmMode } from '@/kits/word-play-kit';
import { PoolArt } from '../components/art';
import { Gate } from '../components/Gate';
import { Round, type RoundEnd } from '../components/Round';
import { DeepFinds, GotAway, sortWords, WordChip, WordPeek } from '../components/WordViews';
import { BOARDS, COLL, COUNT_IN_MS, GRACE_MS, ID, LOCAL, noticeKey, OPEN_SETS, SETTING } from '../config';
import { OTTER_LINES, pickLine, STYLE_BLURB, STYLE_LABEL, VERDICT } from '../data/copy';
import { boardOpts, extra, saveRecords, setBoardKey } from '../hooks/boards';
import { dropLocal, readLocal, writeLocal } from '../hooks/local';
import { useArrive } from '../hooks/useArrive';
import { useSets } from '../hooks/useSets';
import { makeBoard, solveBoard } from '../logic/boards';
import { buildEntry, buildGhost, readDraft, tallyOf, type Draft } from '../logic/round';
import type { BoardKind, BoardPayload, RunDoc, SetDoc, Setup, Style, TidepoolEntry } from '../logic/types';
import { openSets, roundIdOf, runIdOf } from '../logic/views';

interface Session {
  id: string;
  board: BoardPayload;
  startedAt: number;
  endsAt: number | null;
  draft: Draft;
  end?: { at: number; by: TidepoolEntry['endedBy']; best: boolean; sent?: boolean };
}

function readSession(value: unknown): Session | null {
  const s = value as Partial<Session> | null | undefined;
  const draft = readDraft(s?.draft);
  if (!s || !draft || typeof s.id !== 'string' || typeof s.startedAt !== 'number' || !Array.isArray(s.board?.cells)) return null;
  return { ...(s as Session), draft, endsAt: typeof s.endsAt === 'number' ? s.endsAt : null };
}

export function Practice() {
  return (
    <Screen title="Practice" subtitle="Just you and the water" back>
      <Gate>{(dict) => <PracticeTable dict={dict} />}</Gate>
    </Screen>
  );
}

function PracticeTable({ dict }: { dict: Dictionary }) {
  const me = useMe();
  const { me: record } = useStats(ID);
  const [run, setRun] = useState<Session | null | undefined>(undefined);
  const save = useCallback((next: Session | null) => {
    setRun(next);
    void (next ? writeLocal(LOCAL.practice, next) : dropLocal(LOCAL.practice));
  }, []);

  const finish = useCallback((s: Session, end: Pick<RoundEnd, 'endedAt' | 'endedBy'>) => {
    const { raw, words } = tallyOf(s.draft.words);
    const timed = s.endsAt !== null;
    const before = db.get<{ bestRaw?: Partial<Record<BoardKind, number>> }>(COLL.records, me.id)?.data?.bestRaw?.[s.board.kind] ?? 0;
    const done: Session = { ...s, end: { at: end.endedAt, by: end.endedBy, best: timed && raw > before } };
    save(done);
    const list = words.map(([w]) => w);
    void extra('the practice report', async () => {
      for (const w of list) if (dict.isDeepFind(w)) await recordFind(w, ID);
      await wordMoment(ID, { type: 'finished', ref: s.id, mode: 'solo', ...(timed ? { score: raw } : {}) });
      if (!timed) return;
      if (raw > 0) await wordMoment(ID, { type: 'best', key: `raw-${s.board.kind}`, value: raw, higherIsBetter: true });
      await saveRecords(me.id, s.board.kind, list, raw);
    });
  }, [dict, me.id, save]);

  useEffect(() => {
    let live = true;
    void readLocal(LOCAL.practice).then((stored) => {
      if (!live) return;
      const s = readSession(stored);
      if (s && !s.end && s.endsAt !== null && now() > s.endsAt + GRACE_MS) finish(s, { endedAt: s.endsAt, endedBy: 'recovered' });
      else setRun(s);
    });
    return () => {
      live = false;
    };
  }, [finish]);

  if (run === undefined) return null;
  if (run === null) return <Pick dict={dict} played={record.modes.solo?.plays ?? 0} onStart={save} />;
  if (run.end) return <PracticeResult dict={dict} run={run} onAgain={() => save(null)} onSent={() => save({ ...run, end: { ...run.end!, sent: true } })} />;
  return (
    <Round
      key={run.id} dict={dict} board={run.board} startedAt={run.startedAt} endsAt={run.endsAt} initial={run.draft}
      chip={() => <p className="text-right text-sm font-bold text-ink-2">{run.board.name}</p>}
      onDraft={(draft) => void writeLocal(LOCAL.practice, { ...run, draft })}
      onEnd={(end) => finish({ ...run, draft: { ...run.draft, words: end.tally.words } }, end)}
    />
  );
}

function Pick({ dict, played, onStart }: { dict: Dictionary; played: number; onStart(s: Session): void }) {
  const me = useMe();
  const [calm, setCalm] = useCalmMode();
  const asked = useNav().query.get('board');
  const [last] = useMySetting<Partial<Setup>>(SETTING.lastSetup, {});
  const [kind, setKind] = useState<BoardKind>(asked === 'lagoon' || asked === 'pool' ? asked : (last.board ?? 'pool'));
  const [busy, setBusy] = useState(false);
  const start = (): void => {
    setBusy(true);
    // Let the button show its state before the letters are laid out.
    setTimeout(() => {
      const board = makeBoard(dict, hashSeed(ID, 'practice', me.id, String(now())), kind);
      const startedAt = now() + COUNT_IN_MS;
      onStart({ id: newId(), board, startedAt, endsAt: calm ? null : startedAt + board.seconds * 1000, draft: { words: [], unknown: [], turns: 0 } });
    }, 30);
  };
  return (
    <div className="flex flex-col gap-5">
      <PoolArt className="mx-auto w-56" />
      <div>
        <SegmentedControl label="Board" value={kind} onChange={setKind} options={[{ value: 'pool', label: 'Pool' }, { value: 'lagoon', label: 'Lagoon' }]} />
        <p className="mt-2 text-center text-ink-2">{BOARDS[kind].blurb}</p>
      </div>
      <div>
        <SegmentedControl label="Clock" value={calm ? 'calm' : 'timed'} onChange={(v) => setCalm(v === 'calm')} options={[{ value: 'timed', label: 'Against the clock' }, { value: 'calm', label: 'Calm' }]} />
        <p className="mt-2 text-center text-ink-2">{calm ? 'No clock and no records. Stay as long as you like.' : 'A fresh pool, and your own best to beat.'}</p>
      </div>
      <Button block size="lg" loading={busy} onClick={start}>{calm ? 'Wade in' : 'Start'}</Button>
      {played > 0 && <p className="text-center text-sm text-ink-2">{played} {played === 1 ? 'practice pool' : 'practice pools'} so far</p>}
    </div>
  );
}

function PracticeResult({ dict, run, onAgain, onSent }: { dict: Dictionary; run: Session; onAgain(): void; onSent(): void }) {
  const me = useMe();
  const partner = usePartner();
  const solution = useMemo(() => solveBoard(dict, run.board), [dict, run.board]);
  const mine = useMemo(() => sortWords(run.draft.words.map(([w]) => w)), [run]);
  const missed = useMemo(() => sortWords(solution.common.filter((w) => !mine.includes(w))), [solution, mine]);
  const [picked, setPicked] = useState<string | null>(null);
  const raw = tallyOf(run.draft.words).raw;
  const calm = run.endsAt === null;
  return (
    <div className="flex flex-col gap-5" data-testid="practice-result">
      <Card className="text-center">
        <p className="text-ink-2">{run.board.name}</p>
        <p className="nums font-display text-5xl font-bold">{raw}</p>
        <p className="text-ink-2">{mine.length} {mine.length === 1 ? 'word' : 'words'}</p>
        <div className="mt-2 flex justify-center gap-2">
          {run.end?.best && <Badge tone="accent">Personal best</Badge>}
          {calm && <Badge icon="🦦">Calm swim</Badge>}
        </div>
        <p className="mt-2 text-balance">{mine.length === 0 ? pickLine(VERDICT.zero, run.id) : pickLine(OTTER_LINES, run.id)}</p>
      </Card>
      <Button block size="lg" onClick={onAgain}>Another pool</Button>
      {!calm && partner && !run.end?.sent && <SendPool dict={dict} run={run} onSent={onSent} />}
      {run.end?.sent && <p className="text-center text-ink-2" role="status">On its way to {partner?.name ?? 'your partner'}, with your ghost in it.</p>}
      {mine.length > 0 && (
        <section aria-label="Your words" className="flex flex-wrap gap-1.5">
          {mine.map((w) => <WordChip key={w} word={w} points={TRACE_SCORE(w.length)} picked={picked === w} onPress={setPicked} />)}
        </section>
      )}
      <GotAway board={run.board} words={missed} picked={picked} onPress={setPicked} />
      <DeepFinds dict={dict} found={mine.map((word) => ({ word, by: [me.id] }))} picked={picked} onPress={setPicked} />
      {picked && <WordPeek board={run.board} word={picked} owner={mine.includes(picked) ? me.id : undefined} onClose={() => setPicked(null)} />}
    </div>
  );
}

/** Turns a finished practice pool into a one-board ghost set. The set document goes last, so it only appears complete. */
function SendPool({ dict, run, onSent }: { dict: Dictionary; run: Session; onSent(): void }) {
  const me = useMe();
  const partner = usePartner();
  const arrive = useArrive();
  const { online } = useConnection();
  const { sets } = useSets();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const setId = run.id;
  const round = roundIdOf(setId, 1);
  const { submit } = useSealedRound<TidepoolEntry>(ID, round, { notify: false });
  if (!partner) return null;
  const full = openSets(sets) >= OPEN_SETS;

  const send = async (style: Style): Promise<void> => {
    if (!run.end) return;
    setBusy(true);
    try {
      const tally = tallyOf(run.draft.words);
      await ensurePuzzle<BoardPayload>(ID, setBoardKey(setId, 1), () => run.board, boardOpts('set', dict));
      await submit(buildEntry(tally, { asked: [], startedAt: run.startedAt, endedAt: run.end.at, endedBy: run.end.by, dictVersion: dict.version }));
      await saveGhost(ID, round, buildGhost(tally, me.id, run.end.at - run.startedAt), { keep: true, notify: false });
      const at = now();
      await db.set<RunDoc>(COLL.runs, runIdOf(round, me.id), { round, member: me.id, way: 'ghost', startedAt: run.startedAt, endsAt: run.endsAt ?? run.end.at, submittedAt: at });
      await db.set<SetDoc>(COLL.sets, setId, {
        v: 1, style, board: run.board.kind, way: 'ghost', length: 1, name: run.board.name, createdBy: me.id, createdAt: at, status: 'open',
        played: { [me.id]: { '1': at } },
      });
      await extra('the ghost notice', () => notify.partner({
        feature: ID, kind: 'turn', title: `${me.name} left a ghost in the Tidepool`, body: `${run.board.name} · ${BOARDS[run.board.kind].label} · ${STYLE_LABEL[style]}. Race it whenever.`,
        link: link(ID, `/set/${setId}`), key: noticeKey('ghost', setId, partner.id),
      }));
      setOpen(false);
      onSent();
      arrive(`/set/${setId}`);
    } catch (err) {
      console.warn('word-tidepool: could not send the pool', err);
      toast('That did not go out. Try again when you are connected.');
      setBusy(false);
    }
  };
  return (
    <>
      <Button block variant="secondary" disabled={!online || full} onClick={() => setOpen(true)}>Send this pool to {partner.name}</Button>
      {(!online || full) && <p className="-mt-3 text-center text-sm text-ink-2">{online ? 'Three pools are already waiting. Finish one first.' : 'Sending needs a connection.'}</p>}
      <Sheet open={open} onClose={() => setOpen(false)} title={`Send ${run.board.name}`} description={`${partner.name} races your run on these very letters.`}>
        <div className="flex flex-col gap-3">
          {(['clash', 'echo'] as const).map((style) => (
            <div key={style}>
              <Button block disabled={busy} variant={style === 'clash' ? 'primary' : 'secondary'} onClick={() => void send(style)}>Send as {STYLE_LABEL[style]}</Button>
              <p className="mt-1 text-center text-sm text-ink-2">{STYLE_BLURB[style]}</p>
            </div>
          ))}
        </div>
      </Sheet>
    </>
  );
}
