import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { db, now, useConnection } from '@/core/sdk';
import { notify } from '@/core/services';
import { Badge, Button, Card, EmptyState, OtterAvatar, Screen, TextField, confirmDialog, toast } from '@/core/ui';
import { useComfort, type RewardGrant } from '@/kits/arcade-kit';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { SketchTable } from '../board/SketchTable';
import { useSoloGrid } from '../board/grids';
import { COPY, SOLVED_GIFT, pick, ribbonName } from '../content/copy';
import { C, freshCells, giftPuzzle, giftSolvedKey, packStates, unpackStates, type Puzzle, type WorkDoc } from '../data/model';
import { collect, onScreen, settleGift } from '../data/settle';
import { dropWork, later, saveWork, sendReply, takeBack, useDebouncedSave, useGift, usePeople, useWork, type GiftRow } from '../data/store';
import { clueTotal, countTraced, isSolved } from '../logic/clues';
import { GAME_ID, REPLY_MAX } from '../logic/constants';
import { Thumb } from '../render/Thumb';
import { Blank, Frame, Outro } from '../ui/Frame';
import { Parcel } from '../ui/Parcel';
import { openedGift } from '../ui/gallery';

export function GiftScreen({ id }: { id: string }) {
  const nav = useNav();
  const people = usePeople();
  const { gift, loading } = useGift(id);
  const work = useWork(`g-${id}`);
  const calm = useCalmEffects();
  const [opening, setOpening] = useState(false);
  // It was here a moment ago: my partner took it back, and my half-solved sand goes with it.
  const had = useRef(false);
  if (gift) had.current = true;
  const gone = !gift && !loading;
  useEffect(() => { if (gone) dropWork(people.me.id, `g-${id}`); }, [gone, people.me.id, id]);
  /** Playing, once unwrapped; stays on the solving screen after the work itself is put away. */
  const [playing, setPlaying] = useState<{ work: WorkDoc | undefined } | null>(null);

  if (gone) {
    const taken = had.current || !!work.doc;
    return (
      <Screen title="A sand sketch">
        <EmptyState icon="🎁" title={taken ? COPY.giftGone(people.partnerName) : 'This sketch isn\'t here any more'} action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the shore</Button>} />
      </Screen>
    );
  }
  if (!gift || work.loading) return <Blank />;
  if (gift.data.from === people.me.id) return <AuthorView gift={gift} />;
  const puzzle = giftPuzzle(id, gift.data);
  if (!puzzle) {
    return <Screen title="A sand sketch"><EmptyState icon="🌊" title={COPY.washedAway} action={<Button onClick={nav.back}>Back</Button>} /></Screen>;
  }
  if (playing) return <Solve gift={gift} puzzle={puzzle} saved={playing.work} />;
  if (gift.data.status === 'solved') return <Reopened id={id} />;
  if (work.doc) return <Resume onReady={() => setPlaying({ work: work.doc })} />;

  const unwrap = (): void => {
    setOpening(true);
    sfx.play('whoosh');
    haptics.medium();
    const fresh: WorkDoc = { key: `g-${id}`, size: gift.data.size, cells: packStates(freshCells(puzzle)), startedAt: now() };
    setTimeout(() => {
      saveWork(people.me.id, fresh);
      setPlaying({ work: fresh });
    }, calm ? 150 : 900);
  };
  const shown = gift.data.givens.length;
  return (
    <Screen title={`A sketch from ${people.partnerName}`} footer={<Button block size="lg" disabled={opening} onClick={unwrap}>Unwrap</Button>}>
      <div className="flex flex-col items-center gap-4 overflow-hidden pt-10 text-center" data-testid="ss-parcel">
        <motion.button
          type="button" aria-label="Unwrap" disabled={opening} onClick={unwrap} className="rounded-card"
          initial={calm ? false : { y: -60, opacity: 0 }}
          animate={opening ? (calm ? { opacity: 0 } : { y: 260, rotate: 14, scale: 0.8, opacity: 0 }) : { y: 0, opacity: 1 }}
          transition={opening ? { duration: calm ? 0.15 : 0.85, ease: 'easeIn' } : { type: 'spring', stiffness: 220, damping: 14 }}
        >
          <Parcel ribbon={gift.data.ribbon} size={200} />
        </motion.button>
        <p className="font-display text-2xl">Tied with {ribbonName(gift.data.ribbon)}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Badge tone="shell">10×10</Badge><Badge tone="neutral">{gift.data.grade}</Badge>
          {shown > 0 && <Badge tone="neutral">{shown} {shown === 1 ? 'grain' : 'grains'} already set</Badge>}
        </div>
        <p className="max-w-xs text-ink-2">There's a picture under the sand, and it can be found without guessing. Take all the time you like.</p>
      </div>
    </Screen>
  );
}

function Resume({ onReady }: { onReady: () => void }) {
  useEffect(onReady, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Blank />;
}
function Reopened({ id }: { id: string }) {
  const nav = useNav();
  useEffect(() => nav.go(`/gallery/g-${id}`, { replace: true }), [nav, id]);
  return <Blank />;
}

function Solve({ gift, puzzle, saved }: { gift: GiftRow; puzzle: Puzzle; saved: WorkDoc | undefined }) {
  const { id } = gift;
  const nav = useNav();
  const people = usePeople();
  const [comfort] = useComfort(GAME_ID);
  const [paused, setPaused] = useState(false);
  const [grants, setGrants] = useState<RewardGrant[]>([]);
  const startedAt = useRef(saved?.startedAt ?? now());
  const key = `g-${id}` as const;
  const { save, flush } = useDebouncedSave<Uint8Array>(useCallback((cells) => {
    // A gift that was solved or taken back needs no work kept for it.
    if (db.get<{ status: string }>(C.gifts, id)?.data.status === 'wrapped') {
      saveWork(people.me.id, { key, size: puzzle.size, cells: packStates(cells), startedAt: startedAt.current });
    }
  }, [people.me.id, id, key, puzzle.size]));
  const grid = useSoloGrid(puzzle, useMemo(() => (saved ? unpackStates(saved.cells, puzzle.size) : freshCells(puzzle)), []), save); // eslint-disable-line react-hooks/exhaustive-deps
  const solved = isSolved(grid.cells, puzzle.clues);
  useEffect(() => { if (paused) flush(); }, [paused, flush]);
  useEffect(() => {
    onScreen.add(id);
    return () => { onScreen.delete(id); };
  }, [id]);
  const { online } = useConnection();
  useEffect(() => { if (solved) flush(); }, [solved, flush]); // kept until the gift itself says it is solved
  const settled = useRef(false);
  useEffect(() => {
    if (!solved || !online || settled.current) return;
    settled.current = true;
    later(settleGift(people, id).then((got) => (got ? setGrants(got) : collect('gift.solved', id).then(setGrants))));
  }, [solved, online, people, id]);

  const open = useMemo(() => openedGift(gift), [gift]);
  const smooth = async (): Promise<void> => {
    if (!await confirmDialog({ title: COPY.smoothTitle, body: COPY.smoothBody, confirmLabel: 'Smooth it over' })) return;
    grid.reset(freshCells(puzzle));
    setPaused(false);
  };
  if (!open) return <Blank />;
  return (
    <Frame saved
      title={`From ${people.partnerName} · 10×10`} count={`${countTraced(grid.cells)} of ${clueTotal(puzzle.clues)} grains`} paused={paused} onPausedChange={setPaused}
      onQuit={nav.back} settings={!solved && <Button variant="ghost" block onClick={() => void smooth()}>Smooth it over</Button>}
    >
      <SketchTable
        puzzle={puzzle} grid={grid} comfort={comfort} paused={paused} solved={solved} still={false} picture={open.picture}
        outro={(
          <Outro
            line={pick(SOLVED_GIFT, id)} title={open.title} detail={open.prompt && `Prompt: ${open.prompt}`} grants={grants}
            actions={(
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => nav.go('/draw', { replace: true })}>Draw one back</Button>
                <Button className="flex-1" variant="secondary" onClick={() => nav.go('/gallery', { replace: true })}>Gallery</Button>
              </div>
            )}
          >
            {open.note && <NoteCard name={people.partnerName} note={open.note} />}
            <ReplyBox gift={gift} title={open.title} />
          </Outro>
        )}
      />
    </Frame>
  );
}

export function NoteCard({ name, note, still }: { name: string; note: string; still?: boolean }) {
  const calm = useCalmEffects();
  const { partner } = usePeople();
  return (
    <motion.div initial={still || calm ? false : { y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: still ? 0 : 0.5, duration: 0.35 }}>
      <Card variant="flat" tone="shell" className="text-left" data-testid="ss-note">
        <p className="mb-1 flex items-center gap-2 text-sm font-bold text-ink-2">
          {partner?.name === name && <OtterAvatar look={partner.otter} size={28} mood="love" />}{name} wrote:
        </p>
        <p className="whitespace-pre-wrap break-words text-lg">{note}</p>
      </Card>
    </motion.div>
  );
}

export function ReplyBox({ gift, title }: { gift: GiftRow; title: string }) {
  const people = usePeople();
  const [text, setText] = useState('');
  if (gift.data.reply) return <p className="text-ink-2" data-testid="ss-reply">You said: “{gift.data.reply}”</p>;
  const send = (): void => {
    if (!text.trim()) return;
    sendReply(people, gift, title, text);
    sfx.play('whoosh', { volume: 0.5 });
    toast('Sent', { tone: 'good' });
  };
  return (
    <div className="flex select-text items-end gap-2 text-left">
      <TextField className="min-w-0 flex-1" label="Say something back" optional value={text} onChange={setText} maxLength={REPLY_MAX} onSubmit={send} />
      <Button variant="secondary" disabled={!text.trim()} onClick={send}>Send</Button>
    </div>
  );
}

export async function askTakeBack(gift: GiftRow, partnerName: string): Promise<boolean> {
  if (!await confirmDialog({ title: 'Take this sketch back?', body: `${partnerName} won't see it any more, and any sand they've traced goes with it.`, confirmLabel: 'Take it back', danger: true })) return false;
  const result = await takeBack(gift);
  if (result === 'solved') toast(COPY.giftTooLate(partnerName), { icon: '🎁' });
  if (result === 'offline') toast('Taking it back needs a connection. Try again in a moment.');
  return result === 'ok';
}

function AuthorView({ gift }: { gift: GiftRow }) {
  const nav = useNav();
  const { partnerName, me } = usePeople();
  const open = useMemo(() => openedGift(gift), [gift]);
  const solved = gift.data.status === 'solved';
  useEffect(() => { if (solved) later(notify.clear(giftSolvedKey(gift.id))); }, [solved, gift.id]);
  return (
    <Screen
      title={open?.title ?? 'A sand sketch'} subtitle={solved ? `Uncovered by ${partnerName}` : `Wrapped, waiting on ${partnerName}'s shore`}
      footer={!solved && <Button block variant="secondary" onClick={() => void askTakeBack(gift, partnerName).then((ok) => { if (ok) nav.back(); })}>Take back</Button>}
    >
      <div className="flex flex-col items-center gap-4 pt-4">
        {open && <Thumb picture={open.picture} className="w-60 rounded-xl shadow-card" label={open.title} />}
        {!solved && <Parcel ribbon={gift.data.ribbon} size={72} />}
        <div className="flex w-full max-w-md flex-col gap-3">
          {open?.prompt && <p className="text-center text-sm text-ink-2">Prompt: {open.prompt}</p>}
          {open?.note && <NoteCard name={me.name} note={open.note} still />}
          {gift.data.reply && <Card variant="outline" data-testid="ss-reply">{partnerName} said: “{gift.data.reply}”</Card>}
        </div>
      </div>
    </Screen>
  );
}

