// Stones: cross from one word to another, a letter at a time (spec 3.5 and 4.5).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { PawPrint, Undo2 } from 'lucide-react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { now, useMe } from '@/core/sdk';
import { Button, OtterAvatar } from '@/core/ui';
import type { Word } from '@/kits/word-kit';
import { ladderDistances } from '@/kits/word-puzzle-kit';
import { LetterKeyboard, LetterTile, useWordEntry, useWordToast, WordToastHost } from '@/kits/word-play-kit';
import { BiteFrame, type BiteRoom } from './BiteFrame';
import { LINES } from './content';
import { Stone, Tag } from './Paths';
import { otterStone, standingOn, stonesStep, type StonesAction } from './reducers';
import { changedAt, MODULE, stonesDrops } from './rules';

const RIPPLE_MS = 900;

export function StonesBite({ room }: { room: BiteRoom<'stones'> }): ReactElement {
  const { dict, run, update, mode } = room;
  const table = room.table.stones;
  const me = useMe();
  const still = useReducedMotion();
  const toast = useWordToast();
  const over = run?.endedAt !== undefined;
  const [readOnly] = useState(over);
  const [panel, setPanel] = useState(over);
  const path = run?.path ?? [];
  const here = standingOn(run, table);
  const [pick, setPick] = useState<{ on: Word; slot: number; letter?: string } | null>(null);
  // A pick belongs to the word it was made on: once the stone is laid it is gone.
  const picked = pick?.on === here ? pick : null;
  const draft = picked?.letter ? here.slice(0, picked.slot) + picked.letter + here.slice(picked.slot + 1) : here;
  const [shake, setShake] = useState(0);
  const [otterBy, setOtterBy] = useState<Word | null>(null);

  const act = (action: StonesAction): void => {
    const { state, event } = stonesStep(run, action, table);
    if (state !== run) update((before) => stonesStep(before, action, table).state);
    if (event === 'laid' || event === 'capped') {
      sfx.play('splash', { volume: 0.5 });
      haptics.tap();
    } else if (event === 'solved') {
      sfx.play('success');
      haptics.success();
      celebrate('shells');
    } else if (event === 'lifted') {
      sfx.play('pop');
      haptics.light();
    }
  };
  const entry = useWordEntry(dict, { minLength: 4, maxLength: 4, seen: new Set([table.start, ...path]) }, {
    moduleId: MODULE, recordFinds: mode === 'scored', messages: { repeat: LINES.stoneRepeat },
    onAccept: ({ word }) => {
      setPick(null);
      act({ type: 'lay', word, at: now() });
    },
    onReject: () => setShake((n) => n + 1),
  });

  const lift = (): void => {
    setPick(null); // a pick made on this word before must not come back with it
    act({ type: 'lift' });
  };
  const type = (letter: string): void => {
    if (!picked) toast.say('rule', LINES.pickLetter);
    else setPick({ ...picked, letter });
  };
  const submit = (): void => {
    if (changedAt(here, draft) < 0) {
      toast.say('rule', LINES.oneLetter);
      setShake((n) => n + 1);
    } else entry.submitWord(draft);
  };

  const distances = useMemo(() => new Map<Word, ReadonlyMap<Word, number>>(), []);
  const askOtter = (): void => {
    let far = distances.get(table.target);
    if (!far) distances.set(table.target, (far = ladderDistances(dict, table.target)));
    const word = otterStone(dict, far, run, table);
    if (!word) return toast.say('rule', LINES.otterStumped);
    setOtterBy(word);
    act({ type: 'lay', word, at: now(), otter: true });
  };

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (path.length > 0) end.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [path.length, still]);
  useEffect(() => {
    if (!over || panel) return;
    const timer = setTimeout(() => setPanel(true), still ? 150 : RIPPLE_MS);
    return () => clearTimeout(timer);
  }, [over, panel, still]);

  const laid = run?.laid.length ?? 0;
  const lost = over && !run.solved;
  const chain = lost ? table.commonPath : path;
  return (
    <BiteFrame
      bite="stones" room={room} readOnly={readOnly}
      drops={over && panel ? stonesDrops(table.par, laid, run.solved === true) : null}
      onGiveUp={() => act({ type: 'give-up', at: now() })}
      input={
        <div className="relative flex flex-col gap-2">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <Button size="sm" variant="secondary" icon={Undo2} className="justify-self-start" disabled={over || path.length === 0} onClick={lift}>Lift</Button>
            <div className="flex flex-col items-center gap-1" role="group" aria-label={`Target ${table.target.toUpperCase()}, par ${table.par}`}>
              <Stone word={table.target} index={2} end />
              <span className="text-sm font-bold text-ink-2">Par {table.par}</span>
            </div>
            <Button
              size="sm" variant="secondary" icon={PawPrint} className="justify-self-end" disabled={over || run?.otter === true} onClick={askOtter}
              aria-label="Otter's stone. Counts as a stone and leaves a paw print on your result."
            >
              Otter
            </Button>
          </div>
          <WordToastHost />
          <LetterKeyboard
            onKey={type} onEnter={submit} disabled={over}
            onBackspace={() => setPick(picked?.letter ? { on: here, slot: picked.slot } : null)}
          />
        </div>
      }
    >
      <div className="my-auto flex flex-col items-center gap-2 py-3">
        <div className="flex items-center gap-2">
          <Tag>Stones laid: {laid}</Tag>
          {run?.otter && <Tag label="The otter helped" icon={<PawPrint aria-hidden="true" />} />}
        </div>
        <Stone word={table.start} index={0} />
        <ol className="flex flex-col items-center gap-1.5" aria-label={lost ? 'A way across' : 'Your stones'}>
          {chain.map((word, i) => (
            <motion.li
              key={`${lost}-${word}`} className="relative" aria-label={`stone ${i + 1}, ${word.toUpperCase()}`}
              initial={readOnly || still ? false : { y: -26, scale: 0.8, opacity: 0 }}
              animate={over && !readOnly && !still && run.solved ? { y: [0, -9, 0], scale: 1, opacity: 1 } : { y: 0, scale: 1, opacity: 1 }}
              transition={over && run.solved ? { duration: 0.4, delay: (chain.length - i) * 0.08 } : { type: 'spring', stiffness: 420, damping: 17, delay: lost && !readOnly ? i * 0.12 : 0 }}
            >
              <Stone word={word} from={chain[i - 1] ?? table.start} index={i + 1} end={word === table.target} paw={!lost && word === run?.otterWord} />
              {otterBy === word && !lost && (
                <motion.span
                  aria-hidden="true" className="absolute top-1/2 left-full"
                  initial={{ x: still ? 8 : 90, y: '-50%', opacity: 1 }} animate={{ x: still ? 8 : [90, 8, 8, 100], y: '-50%', opacity: [1, 1, 1, 0] }}
                  transition={{ duration: 1.8, times: [0, 0.35, 0.75, 1] }} onAnimationComplete={() => setOtterBy(null)}
                >
                  <OtterAvatar look={me.otter} size={48} mood="happy" />
                </motion.span>
              )}
            </motion.li>
          ))}
        </ol>
        {!over && (
          <motion.div
            key={`shake-${shake}`} role="group" aria-label="Change one letter" className="mt-1 flex gap-1.5"
            animate={shake > 0 && !still ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }} transition={{ duration: 0.4 }}
            onKeyDown={(e) => {
              // The picked tile still has the focus: with a new letter on it, Enter lays the stone and does not press the tile.
              if (e.key !== 'Enter' || !picked?.letter) return;
              e.preventDefault();
              if (!e.repeat) submit();
            }}
          >
            {[...draft].map((ch, i) => (
              <LetterTile
                key={i} letter={ch} size="lg" index={i} state={picked?.slot === i ? 'picked' : 'idle'}
                label={`letter ${i + 1}, ${ch.toUpperCase()}${picked?.slot === i ? ', selected' : ''}`}
                onPress={() => {
                  setPick(picked?.slot === i ? null : { on: here, slot: i });
                  sfx.play('tap');
                  haptics.light();
                }}
              />
            ))}
          </motion.div>
        )}
        <div ref={end} />
      </div>
    </BiteFrame>
  );
}
