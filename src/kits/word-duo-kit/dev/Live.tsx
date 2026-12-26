// A number-picking toy game on real synced documents: parts 1 to 7 of the kit between two phones.
import { useState } from 'react';
import { newId, useSession } from '@/core/sdk';
import { useInbox } from '@/core/services';
import { Badge, Button, Card, EmptyState, Section, SegmentedControl, toast } from '@/core/ui';
import {
  dayKeyAt, DuoSettings, duoLine, GhostBar, HintGiftSheet, MailList, PuzzleShimmer, raftDayClose, saveGhost, SealedRevealCard, SealedWaiting, TeaseBanner,
  useBothPlayedTally, useGhost, useGhostRecorder, useHintGifts, usePuzzle, usePuzzleMail, useRaftDay, useSealedRound, wordMoment, type Sealing,
} from '../index';

const M = 'word-duo-kit';
const HERE = '/src/kits/word-duo-kit/dev/demo.html?page=live';
const WORDS = ['TIDAL', 'BRINE', 'SHOAL', 'DRIFT', 'WHARF', 'CORAL', 'GULLS', 'OTTER'];

/** Different on every phone on purpose, so that a test can see that only one of them was stored. */
const generate = (seed: number): { word: string; maker: string } => ({ word: WORDS[seed % WORDS.length], maker: newId().slice(-6) });

interface Pick {
  number: number;
}

function Puzzle({ dayKey, ready }: { dayKey: string; ready: boolean }) {
  const { puzzle, status, retry, setTease, createdByMe } = usePuzzle(M, dayKey, generate, { genVersion: 1, dictVersion: '', enabled: ready });
  const { me } = useSession();
  if (!puzzle) return status === 'offline' || status === 'error' ? <EmptyState title={duoLine(`puzzle.${status}`, dayKey)} action={<Button onClick={retry}>Try again</Button>} /> : <PuzzleShimmer puzzleKey={dayKey} />;
  return (
    <Card>
      <p className="font-display text-2xl font-bold" data-testid="puzzle">{puzzle.payload.word} {puzzle.payload.maker}</p>
      <p className="text-sm text-ink-2">{dayKey}, {createdByMe ? 'made on this phone' : 'made on the other phone'}</p>
      {puzzle.tease && puzzle.tease.by !== me?.id && <div className="mt-3"><TeaseBanner tease={puzzle.tease} /></div>}
      <Round dayKey={dayKey} tease={puzzle.tease} setTease={setTease} />
    </Card>
  );
}

function Round({ dayKey, tease, setTease }: { dayKey: string; tease?: { by: string; text: string }; setTease: (text: string) => Promise<void> }) {
  const [sealing, setSealing] = useState<Sealing>('casual');
  const roundId = `${dayKey}.${sealing}`;
  const closesAt = raftDayClose(dayKey);
  const { round, submit, markSeen, forceReveal } = useSealedRound<Pick>(M, roundId, { sealing, closesAt, notify: { link: HERE } });
  const { me, partner } = useSession();
  const tally = useBothPlayedTally(M);
  // Also when the curtain closes: if both finish in the same second, neither submit sees a complete pair.
  const together = (): void => void wordMoment(M, { type: 'together', ref: roundId, reason: 'both-played', feedText: 'picked numbers together', link: HERE });
  const pick = (number: number): void => {
    submit({ number }).then(
      ({ completedPair }) => {
        void wordMoment(M, { type: 'finished', ref: roundId, mode: 'versus', score: number });
        if (completedPair) together();
      },
      (err: unknown) => toast(err instanceof Error ? err.message : 'That did not work', { tone: 'bad' }),
    );
  };
  const d = round.mine && round.theirs ? round.mine.number - round.theirs.number : 0;
  const verdict = d === 0 ? duoLine('draw', roundId) : duoLine('win-by', roundId, { w: (d > 0 ? me : partner)?.name ?? '', d: Math.abs(d) });
  const show = (r: Pick | null) => <p className="font-display text-4xl font-black">{r ? `Number ${r.number}` : '–'}</p>;
  return (
    <div className="mt-4 flex flex-col gap-4">
      <SegmentedControl label="Sealing" options={[{ value: 'casual', label: 'Casual' }, { value: 'strict', label: 'Strict' }]} value={sealing} onChange={setSealing} />
      <p className="text-sm text-ink-2" data-testid="phase">{round.phase}</p>
      {(round.phase === 'idle' || round.phase === 'partner-in') && (
        <>
          <p>{round.phase === 'partner-in' ? duoLine('partner-in', roundId, { p: partner?.name ?? '' }) : 'Pick the bigger number.'}</p>
          <div className="grid grid-cols-3 gap-2">{[1, 2, 3, 4, 5, 6].map((n) => <Button key={n} variant="secondary" onClick={() => pick(n)}>Pick {n}</Button>)}</div>
        </>
      )}
      {(round.phase === 'waiting' || round.phase === 'closed') && (
        <>
          <SealedWaiting
            round={round} moduleId={M} closesAt={closesAt} mine={show(round.mine)} theirs={show(round.theirs)}
            actions={[{ label: 'Practise', icon: '🐚', onPress: () => toast('Practice') }, { label: 'Send a hint', icon: '🌿' }, { label: 'Make some mail', icon: '✉️' }]}
            tease={{ current: tease, onSend: (t) => void setTease(t) }}
          />
          {round.phase === 'waiting' && <Button variant="ghost" onClick={() => void forceReveal()}>Close the round now</Button>}
        </>
      )}
      {(round.phase === 'opening' || round.phase === 'ready' || round.phase === 'seen') && (
        <SealedRevealCard
          key={roundId} title="The numbers" left={show(round.mine)} right={show(round.theirs)} ready={round.phase !== 'opening'} instant={round.phase === 'seen'}
          verdict={verdict} verdictTone={d === 0 ? 'draw' : d > 0 ? 'win' : 'loss'} onDone={() => { markSeen(); together(); }}
        />
      )}
      <p className="text-sm text-ink-2">Days we both played: <span data-testid="days">{tally.days}</span></p>
    </div>
  );
}

function Hints({ dayKey }: { dayKey: string }) {
  const gifts = useHintGifts(M, dayKey);
  const [open, setOpen] = useState<'incoming' | 'sent' | null>(null);
  return (
    <Section title="Hint gifts">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!gifts.canSend} onClick={() => void gifts.send('letter', { letter: 'K' }, { note: 'Think of the sea', notify: { link: HERE } })}>Wrap a hint</Button>
        <Button size="sm" variant="secondary" onClick={() => setOpen('incoming')}>Hints for me <Badge tone="accent" count={gifts.unopened} label="wrapped" /></Button>
        <Button size="sm" variant="secondary" onClick={() => setOpen('sent')}>Hints I sent</Button>
      </div>
      <HintGiftSheet
        open={open !== null} onClose={() => setOpen(null)} gifts={open === 'sent' ? gifts.sent : gifts.incoming} title={open === 'sent' ? 'Hints I sent' : undefined}
        onOpen={(id) => void gifts.open(id)} render={(g) => <p className="font-display text-xl font-bold">It starts with {(g.payload as { letter: string }).letter}</p>}
      />
    </Section>
  );
}

function Mail() {
  const mail = usePuzzleMail<{ question: string }, { note: string }>(M);
  const [openId, setOpenId] = useState<string | null>(null);
  const current = mail.inbox.find((m) => m.id === openId);
  const secret = openId ? mail.secretOf(openId) : null;
  return (
    <Section title="Puzzle mail">
      <Button size="sm" onClick={() => void mail.send({ kind: 'riddle', title: 'A riddle for you', pub: { question: 'What floats and holds hands?' }, secret: { note: 'You are my favourite answer' }, notify: { link: HERE } })}>Send a riddle</Button>
      <div className="mt-3 flex flex-col gap-3">
        <MailList items={mail.inbox} perspective="inbox" empty={<p className="text-ink-2">Nothing has washed up.</p>} onOpen={(id) => { setOpenId(id); void mail.markOpened(id); }} />
        {mail.sent.length > 0 && <MailList items={mail.sent} perspective="sent" empty={null} onOpen={() => undefined} />}
        {current && (
          <Card>
            <p className="font-display text-xl font-bold">{current.pub.question}</p>
            {current.status === 'solved' ? <p className="mt-2 text-ink-2" data-testid="secret">{secret?.note ?? 'Solved. Something is still folded inside.'}</p> : <Button className="mt-3" onClick={() => void mail.finish(current.id, 'solved', { stars: 3 })}>Otters!</Button>}
          </Card>
        )}
      </div>
    </Section>
  );
}

function Ghosts({ dayKey }: { dayKey: string }) {
  const recorder = useGhostRecorder();
  const theirs = useGhost(M, dayKey);
  const [score, setScore] = useState(0);
  const [saved, setSaved] = useState(false);
  const tap = (): void => {
    if (!recorder.running && score === 0) recorder.start();
    const next = score + 1;
    recorder.mark('w', `tap${next}`, next);
    setScore(next);
    if (next === 5) void saveGhost(M, dayKey, recorder.finish(5), { notify: { link: HERE } }).then((r) => setSaved(r.saved));
  };
  return (
    <Section title="Ghost runs">
      {theirs && <GhostBar run={theirs} elapsedMs={score * 1000} myScore={score} />}
      <Button className="mt-2" size="sm" variant="secondary" disabled={score >= 5} onClick={tap}>Tap five times ({score})</Button>
      {saved && <p className="mt-1 text-sm text-ink-2">Run saved</p>}
    </Section>
  );
}

function Inbox({ onOpen }: { onOpen: () => void }) {
  const { items, markRead } = useInbox();
  const mine = items.filter((i) => i.feature === M && i.readAt === null);
  return (
    <Section title="Inbox">
      {mine.length === 0 && <p className="text-ink-2" data-testid="inbox-empty">All quiet.</p>}
      <div className="flex flex-col gap-2">{mine.map((i) => <Button key={i.id} size="sm" variant="secondary" onClick={() => { void markRead(i.id); onOpen(); }}>{i.title}</Button>)}</div>
    </Section>
  );
}

export function Live() {
  const { status } = useSession();
  const day = useRaftDay();
  const [visit, setVisit] = useState(0);
  if (status !== 'ready') return <EmptyState title="This page needs a signed-in phone" body="node scripts/play.mjs word-duo-kit opens it on two." />;
  // The kit's own maths must agree with the hook.
  const same = dayKeyAt(day.nextRolloverAt, { zone: day.zone, offsetMin: 0, rolloverHour: 4 }) > day.dayKey;
  return (
    <>
      <Inbox onOpen={() => setVisit(visit + 1)} />
      <p className="text-sm text-ink-2">Raft day <span data-testid="day">{day.dayKey}</span> in {day.zone}{same ? '' : ' (mismatch)'}</p>
      <Puzzle key={visit} dayKey={day.dayKey} ready={day.ready} />
      <Hints dayKey={day.dayKey} />
      <Mail />
      <Ghosts dayKey={day.dayKey} />
      <Section title="Settings"><DuoSettings /></Section>
    </>
  );
}
