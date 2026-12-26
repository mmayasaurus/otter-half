// The finished doodle: word, drawing, verdict, guesses, stamp and heart (spec 3.6). Shared by a round's result,
// a live set and the gallery. Seeing a settled round here is also what pays me for it, once (spec 4.10).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { celebrate, floatText, haptics, prefersReducedMotion, sfx, useReducedMotion } from '@/core/fx';
import { useConnection, useMe, usePresence } from '@/core/sdk';
import { Badge, Button, Currency, IconButton, Menu, confirmDialog, formatDate, toast } from '@/core/ui';
import { DrawingThumb, drawingFacts, isBlank, saveDrawing, useStoredDrawingState } from '@/kits/party-canvas-kit';
import type { Drawing } from '@/kits/party-canvas-kit';
import { STAMP_LABELS, barnacle, useFinishReceipt } from '@/kits/party-play-kit';
import { HostLine, StampTray, partySfx } from '@/kits/party-stage-kit';
import { Heart } from 'lucide-react';
import { KEY, LIVE_RESCUE_MS } from '../config';
import { useMySetting } from '@/core/services';
import { RUN_RESET, SHRUG, SOLVED, STUMPED, withWord } from '../content/lines';
import { useWho } from '../hooks/people';
import type { RoundView } from '../logic/types';
import { utcMonth } from '../logic/views';
import { capitalised } from '../logic/words';
import { forgetDeviceDrawing, readDeviceDrawing } from '../store/draft';
import { addThumb, drawingNow, heartDoodle, rememberDrawing, removeDoodle, stampDoodle } from '../store/gallery';
import type { GalleryRow } from '../store/gallery';
import { entryOf, finishForMe } from '../store/settle';
import { FinishedPage } from '../ui/FinishedPage';
import { GuessBubbles } from '../ui/GuessBubbles';
import { ClueCards } from './GuessView';

/** A finished round that has not been settled yet: everything but its place in the run is known already. */
const provisional = (r: RoundView): GalleryRow => ({
  ...entryOf(r), runAfter: 0, newBest: false, id: r.id, month: utcMonth(r.finishedAt!), pending: true,
});

/** The stored ink, or whatever this phone can do to bring it home (spec 4.7 "Safety net"). */
function useInkOf(row: GalleryRow): { drawing?: Drawing; status: string } {
  const me = useMe();
  const { online } = usePresence();
  const connected = useConnection().online;
  const stored = useStoredDrawingState(row.ink?.coll ?? '', row.ink?.id);
  const missing = row.kind === 'ink' && stored.status === 'missing' && connected;
  const { ink } = row;
  useEffect(() => {
    if (!missing || !ink) return;
    let live = true;
    const mine = row.drawer === me.id;
    const timer = setTimeout(() => void (async () => {
      const page = drawingNow(ink.id) ?? (mine ? await readDeviceDrawing(ink.id) : undefined);
      if (!live || !page || isBlank(page)) return;
      await saveDrawing(ink.coll, ink.id, page);
      if (mine) await forgetDeviceDrawing(ink.id);
    })().catch((e: unknown) => console.warn('[party-doodle] the ink could not be brought home yet', e)), mine ? 800 : LIVE_RESCUE_MS);
    if (!mine && online) clearTimeout(timer); // the drawer's phone is there and has the true copy
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [missing, ink, row.drawer, me.id, online]);
  const { drawing } = stored;
  useEffect(() => { if (drawing && ink) rememberDrawing(ink.id, drawing); }, [drawing, ink]);
  return { drawing, status: stored.status };
}

export function DoodleCard({ round, row: settled, onRemoved, extra }: {
  round?: RoundView; row?: GalleryRow; onRemoved?: () => void; extra?: ReactNode;
}) {
  const me = useMe();
  const who = useWho();
  const row = useMemo(() => settled ?? provisional(round!), [settled, round]);
  const [first] = useState(() => !row.seen?.[me.id]);
  const { drawing, status } = useInkOf(row);
  const [speed] = useMySetting<1 | 2>(KEY.replaySpeed, 1);
  const receipt = useFinishReceipt(row.id);
  const drawer = who(row.drawer);
  const solved = row.outcome === 'solved';
  const word = capitalised(row.word);
  const iGuessed = row.guesser === me.id;
  const hearted = Boolean(row.hearts?.[me.id]);

  // my reward, once the entry is really there
  useEffect(() => {
    if (settled && !settled.pending && !settled.seen?.[me.id]) void finishForMe(settled, me.id);
  }, [settled, me.id]);
  // whoever has the ink completes the picture for the grid
  const needsThumb = Boolean(settled && !settled.pending && settled.kind === 'ink' && !settled.thumb);
  useEffect(() => {
    if (needsThumb && drawing && settled) void addThumb(settled, drawing);
  }, [needsThumb, drawing, settled]);

  const rise = useRef<HTMLSpanElement>(null);
  useCelebration({ first, solved, letters: Array.from(row.word).length, points: row.points, rise, best: Boolean(settled?.newBest), pearl: (receipt?.pearls ?? 0) > 0, paid: receipt !== undefined });

  const act = (run: () => Promise<unknown>) => () => {
    run().catch((e: unknown) => {
      console.warn('[party-doodle]', e);
      toast('That did not stick. Give it another go.', { tone: 'warn' });
    });
  };
  const remove = async (): Promise<void> => {
    if (!settled || !(await confirmDialog({ title: 'Remove this doodle for both of you?', body: 'The run and the points stay as they are.', confirmLabel: 'Remove doodle', danger: true }))) return;
    onRemoved?.();
    await removeDoodle(settled);
  };

  let page: ReactNode;
  if (row.kind === 'clue') page = <ClueCards words={row.clue ?? []} />;
  else if (drawing) {
    page = <FinishedPage drawing={drawing} scrub speed={speed} color={drawer.color}
      alt={`${drawer.name} drew for ${drawingFacts(drawing).seconds} seconds; the word was ${row.word}.`} />;
  } else if (row.thumb) page = <div className="flex justify-center"><DrawingThumb drawing={row.thumb} size={280} alt={`A small copy; the word was ${row.word}.`} /></div>;
  else {
    page = (
      <div className="grid aspect-square w-full place-items-center rounded-card bg-surface-2 p-6 text-center text-sm font-semibold text-ink-2">
        {status === 'missing' ? 'The ink of this one is still on its way.' : 'The ink is still arriving.'}
      </div>
    );
  }
  const reset = barnacle.pick(`${row.id}:reset`, RUN_RESET);

  return (
    <article className="flex flex-col gap-4" data-testid="doodle-card" data-outcome={row.outcome}>
      <Word text={word} flip={first && solved} />
      <div className={`relative mx-auto w-full ${row.kind === 'clue' ? 'max-w-sm' : 'max-w-[clamp(13rem,40dvh,24rem)]'}`}>
        {page}
        {row.stamp && (
          <motion.span initial={first ? false : { scale: 1.8, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: -8, opacity: 1 }}
            className="pointer-events-none absolute -top-2 -right-1 rounded-xl border-[3px] border-accent bg-surface px-3 py-1 font-display text-base text-ink shadow-pop" data-testid="stamp">
            {STAMP_LABELS[row.stamp]}
          </motion.span>
        )}
      </div>
      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-sm font-semibold text-ink-2">
        <span>{drawer.name} {row.kind === 'clue' ? 'wrote' : 'drew'} · {formatDate(row.at)}</span>
        {row.source === 'custom' && <Bottle rock={first}>From {who(row.authorId).name}</Bottle>}
        {row.source === 'own' && <Badge>Their own word</Badge>}
      </p>

      {solved ? (
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="font-display text-xl text-ink">{barnacle.pick(row.id, SOLVED)}</p>
          <p className="flex flex-wrap items-center justify-center gap-2">
            <span ref={rise} className="rounded-pill bg-shell-soft px-3 py-1 font-extrabold text-ink" data-testid="points">+{row.points}</span>
            {settled && <span className="rounded-pill bg-play-soft px-3 py-1 font-extrabold text-ink" data-testid="run">Run of {row.runAfter}</span>}
            {settled?.newBest && <Badge tone="shell" variant="solid">Longest yet</Badge>}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <HostLine text={withWord(barnacle.pick(row.id, row.outcome === 'passed' ? STUMPED : SHRUG), row.word)} />
          {settled && <p className="text-center text-sm font-semibold text-ink-2"><span data-testid="run" className="font-extrabold text-ink">Run of {row.runAfter}</span> · {reset}</p>}
        </div>
      )}
      {first && receipt && (receipt.shells > 0 || receipt.pearls > 0) && (
        <p className="flex justify-center gap-3" data-testid="reward">
          {receipt.shells > 0 && <Currency kind="shells" amount={receipt.shells} signed />}
          {receipt.pearls > 0 && <Currency kind="pearls" amount={receipt.pearls} signed />}
        </p>
      )}
      <GuessBubbles guesses={row.guesses} />
      {row.hints > 0 && <p className="text-center text-sm font-semibold text-ink-2">{row.hints === 1 ? 'One hint' : 'Two hints'} along the way</p>}

      {settled && (
        <div className="flex flex-col items-center gap-3">
          {iGuessed && (
            <>
              <StampTray given={row.stamp} onStamp={(s) => { if (!row.stamp) act(() => stampDoodle(row, s))(); }} />
              {row.stamp && <Button variant="ghost" size="sm" onClick={act(() => stampDoodle(row, null))}>Take the stamp back</Button>}
            </>
          )}
          <div className="flex items-center gap-2">
            <IconButton label={hearted ? 'Take my heart back' : 'Heart this doodle'} variant={hearted ? 'solid' : 'soft'} aria-pressed={hearted}
              onClick={() => {
                if (!hearted) { sfx.play('pop'); haptics.light(); }
                act(() => heartDoodle(row, me.id, !hearted, drawing))();
              }}>
              <Heart size={22} strokeWidth={2.6} fill={hearted ? 'currentColor' : 'none'} aria-hidden="true" />
            </IconButton>
            <HeartedBy row={row} />
            {onRemoved && <Menu label="More for this doodle" items={[{ label: 'Remove from gallery', danger: true, onSelect: () => void remove().catch(() => toast('It is still here. Give it another go.', { tone: 'warn' })) }]} />}
          </div>
        </div>
      )}
      {extra}
    </article>
  );
}

function HeartedBy({ row }: { row: GalleryRow }) {
  const me = useMe();
  const who = useWho();
  const names = Object.keys(row.hearts ?? {}).map((id) => (id === me.id ? 'you' : who(id).name));
  return names.length ? <span className="text-sm font-semibold text-ink-2" data-testid="hearted">Hearted by {names.sort().join(' and ')}</span> : null;
}

function Bottle({ rock, children }: { rock: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <motion.span className="inline-flex" animate={rock && !still ? { rotate: [0, -7, 6, -3, 0] } : undefined} transition={{ delay: 1.2, duration: 0.8 }}>
      <Badge icon="🍾">{children}</Badge>
    </motion.span>
  );
}

const LETTER_MS = 70;
function Word({ text, flip }: { text: string; flip: boolean }) {
  const still = useReducedMotion();
  const size = text.length > 16 ? 'text-3xl' : 'text-4xl';
  if (!flip) {
    return <motion.h2 initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} data-testid="result-word" className={`text-center font-display ${size} leading-tight break-words text-ink`}>{text}</motion.h2>;
  }
  let n = -1;
  return (
    <h2 data-testid="result-word" aria-label={text} className={`flex flex-wrap justify-center gap-x-3 font-display ${size} leading-tight text-ink`}>
      {text.split(' ').map((w, i) => (
        <span key={i} aria-hidden="true" className="inline-flex">
          {Array.from(w).map((ch, j) => {
            n += 1;
            return (
              <motion.span key={j} className="inline-block" initial={still ? { opacity: 0 } : { opacity: 0, rotateX: 90, y: -8 }}
                animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ delay: still ? 0 : (n * LETTER_MS) / 1000, duration: 0.28 }}>{ch}</motion.span>
            );
          })}
        </span>
      ))}
    </h2>
  );
}

function useCelebration(p: { first: boolean; solved: boolean; letters: number; points: number; rise: { current: HTMLElement | null }; best: boolean; pearl: boolean; paid: boolean }): void {
  const latest = useRef(p);
  useEffect(() => { latest.current = p; });
  const { first, solved } = p;
  useEffect(() => {
    if (!first) return;
    if (!solved) {
      sfx.play('splash', { volume: 0.4 });
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const flips = prefersReducedMotion() ? 0 : Math.min(12, latest.current.letters);
    for (let i = 0; i < flips; i++) timers.push(setTimeout(() => sfx.play('flip', { volume: 0.5 }), i * LETTER_MS));
    timers.push(setTimeout(() => {
      partySfx.twin();
      haptics.success();
      celebrate('stars');
      floatText(`+${latest.current.points}`, latest.current.rise.current);
    }, flips * LETTER_MS + 250));
    return () => timers.forEach(clearTimeout);
  }, [first, solved]);
  const cheered = useRef(false);
  const { best, paid, pearl } = p;
  useEffect(() => {
    if (!first || !best || !paid || cheered.current) return;
    const t = setTimeout(() => {
      cheered.current = true;
      celebrate(pearl ? 'pearls' : 'confetti');
    }, 900);
    return () => clearTimeout(t);
  }, [first, best, paid, pearl]);
}
