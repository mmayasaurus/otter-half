// One live round inside a set: the drawer's pad with live ink, or the guesser's window onto it (spec 4.7).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button } from '@/core/ui';
import { DrawPad, isBlank, saveDrawing, useLiveInk, useStoredDrawingState } from '@/kits/party-canvas-kit';
import type { Drawing } from '@/kits/party-canvas-kit';
import { KEY } from '../config';
import type { Rt } from '../hooks/useRt';
import { wordOf } from '../logic/secret';
import type { Guess, RoundView } from '../logic/types';
import { forgetDeviceDrawing } from '../store/draft';
import { rememberDrawing } from '../store/gallery';
import type { UseRound } from '../store/rounds';
import { GuessBubbles } from '../ui/GuessBubbles';
import { PageWidth, PaperSkeleton } from '../ui/Page';
import type { Frame } from '../ui/Page';
import { WordHeader } from '../ui/WordHeader';
import { GuessView } from './GuessView';
import { useDeviceDrawing, useShortScreen, useTimerMs } from './PadView';

/** Seconds until a server time, at most 3; null once it has passed. */
function useCountIn(at: number | undefined): number | null {
  const [left, setLeft] = useState(() => Math.max(0, (at ?? 0) - now()));
  useEffect(() => {
    if (!at) return;
    const read = (): void => setLeft(Math.max(0, at - now()));
    read();
    const t = setInterval(() => {
      read();
      if (at <= now()) clearInterval(t);
    }, 100);
    return () => clearInterval(t);
  }, [at]);
  return left > 0 ? Math.min(3, Math.ceil(left / 1000)) : null;
}

function CountIn({ n, line }: { n: number; line: string }) {
  const still = useReducedMotion();
  useEffect(() => {
    sfx.play('tap', { pitch: 1 + (3 - n) * 0.15 });
    haptics.light();
  }, [n]);
  return (
    <div className="grid aspect-square w-full place-items-center rounded-card bg-tone-soft" role="status">
      <div className="text-center">
        <motion.p key={n} initial={still ? { opacity: 0 } : { scale: 1.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3 }}
          className="font-display text-8xl leading-none text-ink">{n}</motion.p>
        <p className="mt-3 text-sm font-bold text-ink-2">{line}</p>
      </div>
    </div>
  );
}

export function LiveGuess({ round, play, rt, frame, menu }: { round: RoundView; play: UseRound['play']; rt: Rt; frame: Frame; menu?: ReactNode }) {
  const ink = useLiveInk(KEY.inkChannel(round.config.rid), 'watch');
  const n = useCountIn(round.config.liveAt);
  // the best copy on this phone, kept for the thumb and in case the drawer's phone never comes back
  useEffect(() => {
    const { rid } = round.config;
    return ink.onChange(() => {
      const page = ink.snapshot();
      if (!isBlank(page)) rememberDrawing(rid, page);
    });
  }, [ink, round.config]);
  const drawing = ink.active || ink.strokeCount > 0;
  const down = useStoredDrawingState(round.config.ink?.coll ?? '', round.config.ink?.id).status === 'ready';
  return (
    <>
      <span className="sr-only" role="status" aria-live="polite">{down ? 'Pen down' : drawing ? 'Ink started' : ''}</span>
      <GuessView round={round} play={play} rt={rt} frame={frame} ink={ink} menu={menu}
        intro={n !== null ? <CountIn n={n} line="The page opens in a moment." /> : undefined} />
    </>
  );
}

export function LivePad({ round, rt, frame, menu, echo, onStored }: {
  round: RoundView; rt: Rt; frame: Frame; menu?: ReactNode;
  /** guesses heard on the channel before the document arrived */
  echo: readonly Pick<Guess, 'text' | 'verdict'>[];
  /** the round is over and the final page is safe */
  onStored(): void;
}) {
  const { config, state, status } = round;
  const ink = useLiveInk(KEY.inkChannel(config.rid), 'draw');
  const n = useCountIn(config.liveAt);
  const maxMs = useTimerMs();
  const short = useShortScreen();
  const [drawing, change, latest] = useDeviceDrawing(config.rid);
  const stored = useStoredDrawingState(config.ink?.coll ?? '', config.ink?.id);
  const [penDown, setPenDown] = useState(false);
  const over = status !== 'active';
  const closed = penDown || over || stored.status === 'ready';
  const word = wordOf(round) ?? '';

  // Locking the pad commits the stroke in progress first; the save follows a moment later with the last page.
  const saved = useRef(false);
  const save = useCallback(async (): Promise<void> => {
    const page: Drawing | null = latest.current;
    if (saved.current || !config.ink || !page || isBlank(page)) return;
    saved.current = true;
    rememberDrawing(config.rid, page);
    try {
      await saveDrawing(config.ink.coll, config.ink.id, page);
      await forgetDeviceDrawing(config.rid);
    } catch (e) {
      saved.current = false; // the device copy stays; it is stored on the next visit
      console.warn('[party-doodle] the live page could not be stored yet', e);
    }
  }, [config, latest]);
  useEffect(() => {
    if (!closed) return;
    const t = setTimeout(() => void save(), 150);
    return () => clearTimeout(t);
  }, [closed, save]);
  const done = useRef(onStored);
  useEffect(() => { done.current = onStored; });
  useEffect(() => {
    if (!over) return;
    const t = setTimeout(() => done.current(), 700);
    return () => clearTimeout(t);
  }, [over]);

  const shown = state.guesses.length >= echo.length ? state.guesses : echo;
  const heard = useRef(shown.length);
  useEffect(() => {
    if (shown.length > heard.current) {
      sfx.play('pop');
      haptics.light();
    }
    heard.current = shown.length;
  }, [shown.length]);
  const blank = !drawing || isBlank(drawing);

  return frame({
    menu,
    partnerState: rt.partnerState,
    footer: (
      <Button block size="lg" disabled={blank || closed || n !== null} onClick={() => { sfx.play('place'); setPenDown(true); }}>
        {closed ? 'Pen down. Over to them.' : 'Pen down'}
      </Button>
    ),
    children: (
      <div className="flex flex-col gap-2">
        <WordHeader word={{ text: word, tier: config.tier }} />
        <div className="grid min-h-9 place-items-center">
          {shown.length ? <GuessBubbles guesses={shown} open />
            : <p className="text-center text-sm font-semibold text-ink-2">{closed ? 'The page is safe. Guesses pop up here.' : 'Guesses pop up here while you draw.'}</p>}
        </div>
        <PageWidth>
          <motion.div animate={over ? { opacity: [1, 0.55, 1] } : { opacity: 1 }} transition={{ duration: 0.45 }}>
            {n !== null ? <CountIn n={n} line="Pencil ready." />
              : drawing ? (
                <DrawPad value={stored.drawing && blank ? stored.drawing : drawing} onChange={change} ink={ink} readOnly={closed} aspect={1} toolbar={short ? 'minimal' : 'full'}
                  constraints={maxMs ? { maxMs } : undefined} label={`Live drawing page for ${word}`}
                  onLimit={(l) => { if (l === 'time') setPenDown(true); }} />
              ) : <PaperSkeleton line="Opening your page." />}
          </motion.div>
        </PageWidth>
        {!rt.here && !closed && !blank && (
          <p className="text-center text-sm font-semibold text-ink-2" role="status">Live ink is resting. Pen down when you're done and it will keep for them.</p>
        )}
      </div>
    ),
  });
}
