// Tangle: put seven scrambled letters in order (spec 3.4 and 4.4). The arrangement lives here; the run is stored.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { Eraser, PawPrint, Shuffle } from 'lucide-react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, cx } from '@/core/ui';
import { LetterTile, useCalmMode } from '@/kits/word-play-kit';
import { BiteFrame, confirmGiveUp, type BiteRoom } from './BiteFrame';
import { BiteMotif } from './art';
import { LINES } from './content';
import { CalmTag } from './Paths';
import { isFull, lockedSlots, openTangle, tangleStep, type TangleAction, type TangleState } from './reducers';
import { NUDGE_SECONDS, TANGLE_CAP_MS, tangleDrops } from './rules';
import { TideClock, useElapsed } from './TideClock';
import type { Nudge, TangleProgress } from './types';

const CHECK_MS = 250;
const HOP_MS = 900;
const NUDGES: readonly { id: Nudge; label: string }[] = [{ id: 'first', label: 'First letter' }, { id: 'lock', label: 'Lock one' }];

function shuffled(order: readonly number[]): number[] {
  const next = [...order];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  // A shuffle that changes nothing looks broken.
  return next.some((tile, i) => tile !== order[i]) ? next : [...next.slice(1), next[0]!];
}

export function TangleBite({ room }: { room: BiteRoom<'tangle'> }): ReactElement {
  const { dict, run, update } = room;
  const table = room.table.tangle;
  const still = useReducedMotion();
  const [calmPref] = useCalmMode();
  const over = run?.endedAt !== undefined;
  const [readOnly] = useState(over);
  const [board, setBoard] = useState<Pick<TangleState, 'slots' | 'order'>>(() => openTangle(run, table));
  const [shake, setShake] = useState(0);
  const [panel, setPanel] = useState(over);
  const [carried, setCarried] = useState<number | null>(null);
  const ms = useElapsed(run?.calm ? undefined : run?.startedAt, over);
  const state: TangleState = { run, ...board };
  const held = lockedSlots(run, table);

  const act = (action: TangleAction): TangleState => {
    const next = tangleStep(state, action, table);
    setBoard({ slots: next.slots, order: next.order });
    if (next.run !== run) update((before) => tangleStep({ ...state, run: before }, action, table).run);
    return next;
  };

  const check = (): void => {
    const next = act({ type: 'check', at: now(), isWord: (word) => dict.has(word) });
    if (next.run?.solved) {
      sfx.play('success');
      haptics.success();
      celebrate('shells');
    } else {
      sfx.play('fail');
      haptics.error();
      setShake((n) => n + 1);
    }
  };
  const latestCheck = useRef(check);
  useEffect(() => {
    latestCheck.current = check;
  });
  const full = run !== undefined && !over && isFull(state);
  useEffect(() => {
    if (!full) return;
    const timer = setTimeout(() => latestCheck.current(), CHECK_MS);
    return () => clearTimeout(timer);
  }, [full, board.slots]);

  useEffect(() => {
    if (!over || panel) return;
    const timer = setTimeout(() => setPanel(true), still ? 150 : HOP_MS);
    return () => clearTimeout(timer);
  }, [over, panel, still]);

  const start = (): void => {
    sfx.play('flip');
    haptics.medium();
    act({ type: 'start', calm: calmPref, at: now() });
  };
  const nudge = (id: Nudge): void => {
    act({ type: 'nudge', nudge: id });
    setCarried(id === 'first' ? 0 : table.lockIndex);
    sfx.play('place');
    haptics.medium();
  };
  const giveUp = (): void => {
    const at = now();
    const giving: TangleAction = { type: 'give-up', at };
    const fresh: TangleProgress = { startedAt: at, calm: calmPref, nudges: [], tries: 0 };
    update((before) => tangleStep({ ...state, run: before ?? fresh }, giving, table).run);
  };

  const calm = run ? run.calm : calmPref;
  const spent = !calm && run !== undefined && !over && ms >= TANGLE_CAP_MS;
  const solution = over && !run.solved ? [...table.answer] : null;

  const rack = (
    <div className="flex flex-col items-center gap-2" role="group" aria-label="Loose letters">
      {[board.order.slice(0, 4), board.order.slice(4)].map((row, r) => (
        <div key={r} className="flex gap-2">
          {row.map((tile) => {
            const used = board.slots.includes(tile);
            const letter = table.letters[tile]!;
            return (
              <motion.div key={tile} layout={!still} transition={{ type: 'spring', stiffness: 500, damping: 34 }}>
                {run ? (
                  <LetterTile
                    letter={used ? '' : letter} size="lg" index={tile} state={used ? 'ghost' : 'idle'} disabled={used}
                    label={used ? `letter ${letter.toUpperCase()}, placed` : `letter ${letter.toUpperCase()}`}
                    onPress={() => {
                      act({ type: 'place', tile });
                      sfx.play('place');
                      haptics.light();
                    }}
                  />
                ) : (
                  <LetterTile letter="" size="lg" index={tile} label="face-down letter" />
                )}
              </motion.div>
            );
          })}
        </div>
      ))}
    </div>
  );

  const input = !run ? (
    <div className="flex flex-col gap-5">
      {rack}
      <Button size="lg" block onClick={start}>Start</Button>
    </div>
  ) : (
    <div className="flex flex-col gap-3">
      {rack}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" icon={Shuffle} onClick={() => { act({ type: 'shuffle', order: shuffled(board.order) }); sfx.play('slide'); haptics.light(); }}>Shuffle</Button>
        <Button variant="ghost" icon={Eraser} disabled={over} onClick={() => { act({ type: 'clear' }); sfx.play('slide'); }}>Clear</Button>
        {NUDGES.map(({ id, label }) => {
          const used = run.nudges.includes(id);
          const cost = run.calm ? '−1 drop' : `+${NUDGE_SECONDS} s`;
          return (
            <Button
              key={id} variant="secondary" disabled={used || over} onClick={() => nudge(id)}
              aria-label={`${label} nudge, ${used ? 'used' : run.calm ? 'costs one drop' : `adds ${NUDGE_SECONDS} seconds`}`}
            >
              <span className="flex flex-col leading-tight">
                <span>{label}</span>
                <span className="nums text-sm font-semibold text-ink-2">{used ? 'used' : cost}</span>
              </span>
            </Button>
          );
        })}
      </div>
      {spent && <Button variant="secondary" onClick={() => void confirmGiveUp('tangle').then((yes) => yes && giveUp())}>Show me</Button>}
    </div>
  );

  return (
    <BiteFrame
      bite="tangle" room={room} readOnly={readOnly} onGiveUp={giveUp} input={input}
      drops={over && panel ? tangleDrops({ ms: run.ms ?? TANGLE_CAP_MS, calm: run.calm, nudges: run.nudges.length, solved: run.solved === true }) : null}
    >
      <div className="my-auto flex flex-col items-center gap-6 py-4">
        {!run ? (
          <>
            <BiteMotif bite="tangle" size={112} />
            <p className="max-w-72 text-center text-lg text-balance text-ink-2">{calm ? LINES.calmIntro : LINES.clockIntro}</p>
          </>
        ) : calm ? <CalmTag /> : <TideClock ms={over ? (run.ms ?? ms) : ms} />}
        {run && (
          <motion.div
            key={shake} role="group" aria-label="Your word" className="grid w-full max-w-88 grid-cols-7 gap-1"
            animate={shake > 0 && !still ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }} transition={{ duration: 0.4 }}
          >
            {board.slots.map((tile, i) => {
              const letter = solution ? solution[i]! : tile === null ? '' : table.letters[tile]!;
              const locked = held.includes(i);
              return (
                <motion.div
                  key={i} className="relative"
                  animate={over && run.solved && !readOnly && !still ? { y: [0, -18, 4, 0] } : { y: 0 }}
                  transition={{ duration: 0.45, delay: over ? i * 0.07 : 0 }}
                >
                  <LetterTile
                    letter={letter} size="fill" index={i} state={locked ? 'locked' : 'idle'}
                    mark={over && run.solved ? 'anchored' : undefined}
                    label={letter ? `slot ${i + 1}, ${letter.toUpperCase()}${locked ? ', locked' : ''}` : `slot ${i + 1}, empty`}
                    onPress={letter && !locked && !over ? () => { act({ type: 'lift', slot: i }); sfx.play('pop'); haptics.light(); } : undefined}
                  />
                  {carried === i && (
                    <motion.span
                      aria-hidden="true" className={cx('pointer-events-none absolute -top-5 left-1/2 text-tone')}
                      initial={{ x: '-50%', y: still ? 0 : -26, opacity: 1 }} animate={{ x: '-50%', y: still ? 0 : [-26, 6, -30], opacity: [1, 1, 0] }}
                      transition={{ duration: 0.9 }} onAnimationComplete={() => setCarried(null)}
                    >
                      <PawPrint className="size-6" />
                    </motion.span>
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        )}
        {spent && <p className="text-center font-bold text-ink-2" role="status">{LINES.clockSpent}</p>}
      </div>
    </BiteFrame>
  );
}
