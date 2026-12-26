// The guesser's side of an open round: replay or live ink, blanks, three guesses, hints (spec 3.3, 4.6).
// The word itself never reaches this file; it only knows the shape of the answer.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { now, useConnection } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Chip, EmptyState, TextField, confirmDialog } from '@/core/ui';
import { DrawingReplay, LiveCanvas, defaultAlt, isBlank, useStoredDrawingState } from '@/kits/party-canvas-kit';
import type { Drawing, LiveInk } from '@/kits/party-canvas-kit';
import { barnacle } from '@/kits/party-play-kit';
import { GUESS_MAX_LEN, KEY, MISSING_INK_GRACE_MS } from '../config';
import { WARM } from '../content/lines';
import { useWho } from '../hooks/people';
import type { Rt } from '../hooks/useRt';
import { guessProblem, guessesLeft, worthOf } from '../logic/game';
import { shapeOf } from '../logic/secret';
import type { RoundView } from '../logic/types';
import { rememberDrawing } from '../store/gallery';
import type { UseRound } from '../store/rounds';
import { Blanks } from '../ui/Blanks';
import { FinishedPage } from '../ui/FinishedPage';
import { GuessBubbles } from '../ui/GuessBubbles';
import { PageWidth, PaperSkeleton } from '../ui/Page';
import type { Frame } from '../ui/Page';

const left = (n: number): string => (n === 1 ? '1 guess left.' : `${n} guesses left.`);

export function GuessView({ round, play, rt, frame, ink, intro, menu }: {
  round: RoundView; play: UseRound['play']; rt: Rt; frame: Frame;
  /** present while the round is being drawn right now */
  ink?: LiveInk;
  /** shown in place of the page (the count-in of a live round) */
  intro?: ReactNode;
  menu?: ReactNode;
}) {
  const { online } = useConnection();
  const who = useWho();
  const drawer = who(round.drawerId);
  const { config, state } = round;
  const shape = shapeOf(round);
  const stored = useStoredDrawingState(config.ink?.coll ?? '', config.ink?.id);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState<'guess' | 'hint' | 'pass' | null>(null);
  const field = useRef<HTMLInputElement>(null);

  const drawing = stored.status === 'ready' ? stored.drawing : undefined;
  useEffect(() => { if (drawing) rememberDrawing(config.rid, drawing); }, [drawing, config.rid]);
  const canGuess = config.kind === 'clue' || Boolean(drawing) || Boolean(ink && (ink.active || ink.strokeCount > 0));

  const act = useCallback(async (kind: 'guess' | 'hint' | 'pass', run: () => ReturnType<UseRound['play']>) => {
    setBusy(kind);
    setError(null);
    try {
      const r = await run();
      if (r.ok) return true;
      if (r.reason !== 'conflict') setError(r.message);
      return false;
    } finally {
      setBusy(null);
    }
  }, []);

  const count = useRef(state.guesses.length);
  useEffect(() => {
    if (state.guesses.length <= count.current) return;
    count.current = state.guesses.length;
    const g = state.guesses.at(-1)!;
    rt.guess(g.text, g.verdict);
    if (g.verdict === 'hit') return;
    haptics.light();
    if (g.verdict === 'warm') {
      sfx.play('pop');
      setSaid(`${barnacle.pick(`${round.id}:${count.current}`, WARM)} ${left(guessesLeft(state))}`);
    } else {
      sfx.play('tap', { pitch: 0.7 });
      setSaid(`Not that. ${left(guessesLeft(state))}`);
    }
  }, [state, round.id, rt]);

  const submit = async (): Promise<void> => {
    const problem = guessProblem(state, text);
    if (problem) {
      setError(problem);
      field.current?.focus();
      return;
    }
    if (ink) {
      const page = ink.snapshot();
      if (!isBlank(page)) rememberDrawing(config.rid, page);
    }
    const guess = text.trim();
    if (await act('guess', () => play({ t: 'guess', text: guess }))) setText('');
    field.current?.focus();
  };
  const pass = async (): Promise<void> => {
    if (await confirmDialog({ title: 'Show the word?', body: 'The run starts fresh.', confirmLabel: 'Show it' })) {
      await act('pass', () => play({ t: 'pass' }));
    }
  };
  const drop = (): Promise<boolean> => act('pass', () => play({ t: 'drop' }));

  const lost = config.kind === 'ink' && !ink && stored.status === 'missing' && online && now() - round.startedAt > MISSING_INK_GRACE_MS;
  if (lost) {
    return frame({
      menu,
      children: <EmptyState icon="🌊" title="This doodle got lost at sea." body="The page never made it here. Letting it go changes nothing."
        action={<Button loading={busy === 'pass'} onClick={() => void drop()}>Let it go</Button>} />,
    });
  }

  let page: ReactNode;
  if (intro) page = intro;
  else if (config.kind === 'clue') page = <ClueCards words={config.clue ?? []} />;
  else if (drawing) page = <ReplayPage drawing={drawing} alt={`${defaultAlt(drawing, drawer.name)} The answer has ${shape.text}.`} color={drawer.color} started={Boolean(ink)} />;
  else if (ink) page = <LiveCanvas ink={ink} aspect={1} label={`${drawer.name}'s page, live`} />;
  else page = <PaperSkeleton />;

  return frame({
    menu,
    partnerState: rt.partnerState,
    footer: online ? (
      <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div className="flex items-end gap-2">
          <TextField ref={field} className="min-w-0 flex-1" label="Your guess" hideLabel placeholder="Your guess" value={text} maxLength={GUESS_MAX_LEN}
            autoCapitalize="off" autoComplete="off" enterKeyHint="go" disabled={!canGuess} error={error ?? undefined}
            onChange={(v) => { setText(v); setError(null); rt.typing(); }} />
          <Button type="submit" className={error ? 'self-start' : undefined} disabled={!canGuess || busy !== null || !text.trim()} loading={busy === 'guess'}>Guess</Button>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {state.hints.length < state.maxHints && (
            <Chip icon="💡" disabled={busy !== null || !canGuess} onClick={() => void act('hint', () => play({ t: 'hint' })).then((ok) => { if (ok) sfx.play('flip'); })}>Hint (−1)</Chip>
          )}
          <Chip disabled={busy !== null} onClick={() => void pass()}>I'm stumped</Chip>
        </div>
      </form>
    ) : <p className="py-2 text-center text-sm font-bold text-ink-2">Guessing needs a connection. The doodle will keep.</p>,
    children: (
      <div className="flex flex-col gap-3">
        <PageWidth>{page}</PageWidth>
        <Blanks cells={shape.cells} label={shape.label} />
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <span className="rounded-pill bg-tone-soft px-3 py-1 text-sm font-extrabold text-ink" data-testid="worth">Worth {worthOf(state)}</span>
          <GuessBubbles guesses={state.guesses} open />
        </div>
        <p role="status" className="min-h-5 text-center text-sm font-bold text-ink-2">{said}</p>
      </div>
    ),
  });
}

/** A sealed page first, so the replay never plays to a pocket. */
function ReplayPage({ drawing, alt, color, started }: { drawing: Drawing; alt: string; color: string; started: boolean }) {
  const [speed] = useMySetting<1 | 2>(KEY.replaySpeed, 1);
  const [open, setOpen] = useState(false);
  if (started) return <FinishedPage drawing={drawing} alt={alt} speed={speed} color={color} />; // it was watched as it was drawn
  if (!open) {
    return (
      <div className="grid aspect-square w-full place-items-center rounded-card border-2 border-dashed border-line-strong bg-surface-2">
        <Button size="lg" icon="🖍️" onClick={() => { sfx.play('whoosh'); setOpen(true); }}>Watch the doodle</Button>
      </div>
    );
  }
  return <DrawingReplay drawing={drawing} alt={alt} speed={speed} skippable tipColor={color || undefined} />;
}

export function ClueCards({ words }: { words: string[] }) {
  const still = useReducedMotion();
  return (
    <ul aria-label="The clue" data-testid="clue" className="flex w-full flex-col gap-3 py-2">
      {words.map((w, i) => (
        <motion.li key={w} initial={still ? { opacity: 0 } : { opacity: 0, rotateX: 90 }} animate={{ opacity: 1, rotateX: 0 }}
          transition={{ delay: still ? 0 : i * 0.8, duration: 0.35 }}
          className="rounded-card bg-surface px-4 py-5 text-center font-display text-2xl break-words text-ink shadow-card">{w}</motion.li>
      ))}
    </ul>
  );
}
