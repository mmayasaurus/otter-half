// The board every mode shares (spec 3.3): the chain, the row you edit, the far bank and the keys. It knows the rules of
// a stone and nothing about storage; each mode passes what to do with one.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { CircleHelp, Footprints, LifeBuoy } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { Button, IconButton, Menu, Sheet, confirmDialog, cx } from '@/core/ui';
import { useDictionary } from '@/kits/word-kit';
import type { Dictionary, Word } from '@/kits/word-kit';
import { LetterKeyboard, LetterTile, useHowTo, useWordEntry, useWordToast } from '@/kits/word-play-kit';
import { EARS_LINES, ONE_HOP, count, pickLine, t, up } from './copy';
import { MODULE_ID } from './game';
import { HowTo } from './HowTo';
import { DictNote, EarsOtter, Stone, WaterBand, stoneLabel } from './parts';
import { CAP_WARNING, capFor, earsRead } from './rules';
import type { Crossing, Distances, EarsRead } from './rules';
import { useDistances } from './store';

/** Which boards have their ears switched, for as long as the app is open. Everything else follows the setting. */
const earsOf = new Map<string, boolean>();

type Landed = boolean | void | Promise<boolean>;

export interface BoardInput {
  /** Match, round, meet or mail id; the practice key. */
  thing: string;
  x: Crossing;
  /** Where the trail begins: my bank. */
  from: Word;
  path: readonly Word[];
  steps: number;
  /** The word my trail has to reach; ears and underlines point there. */
  goal: Word;
  open: boolean;
  /** False (or a promise of it) when the stone did not land: the draft stays. */
  lay(word: Word, ears: boolean): Landed;
  back(ears: boolean): Landed;
  /** A reason of the mode's own not to lay a word. */
  refuse?(word: Word): string | null;
}

export interface BoardHandle extends BoardInput {
  dict: Dictionary | null;
  dictStatus: 'loading' | 'ready' | 'error';
  retry(): void;
  D: Distances | null;
  tip: Word;
  ears: boolean;
  toggleEars(): void;
  heard: { read: EarsRead | null; line: string } | null;
  slot: number | null;
  /** The row as it stands: the end word, or that with one letter changed. */
  row: Word;
  changed: boolean;
  shake: number;
  pulse: number;
  bubbles: number;
  pick(slot: number): void;
  type(letter: string): void;
  erase(): void;
  submit(): void;
  stepBack(): void;
  /** The gifted stone that landed last, for its flight. */
  gift: Word | null;
  /** Says that a gifted stone is landing on the trail. */
  arrive(word: Word): void;
}

const EARS_NOTES: Record<EarsRead, readonly number[]> = { warmer: [660, 880], colder: [440, 330], same: [520], lost: [] };
const hum = (read: EarsRead) => EARS_NOTES[read].forEach((freq, i) => setTimeout(() => sfx.tone(freq, 0.08, { volume: 0.25 }), 160 + i * 90));

export function useBoard(input: BoardInput): BoardHandle {
  const { thing, from, path, goal, open, steps } = input;
  const { dict, status, retry } = useDictionary();
  const D = useDistances(dict, goal, 200);
  const toast = useWordToast();
  const [earsDefault] = useMySetting('word-stepping-stones.ears', false);
  const [, redraw] = useState(0);
  const ears = earsOf.get(thing) ?? earsDefault;
  const tip = path[path.length - 1] ?? from;

  const [edit, setEdit] = useState<{ on: Word; slot: number; ch?: string } | null>(null);
  const [shake, setShake] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [bubbles, setBubbles] = useState(0);
  const [gift, setGift] = useState<Word | null>(null);
  const [lastStep, setStep] = useState<{ prev: Word; cur: Word; at: number; read: EarsRead | null; hop: boolean } | null>(null);
  // An edit belongs to the word it was made on: once the trail ends elsewhere it is gone.
  const picked = edit?.on === tip ? edit : null;
  const row = picked?.ch ? tip.slice(0, picked.slot) + picked.ch + tip.slice(picked.slot + 1) : tip;

  const listen = (prev: Word, cur: Word) => {
    const read = D ? earsRead(D, prev, cur) : null;
    setStep({ prev, cur, at: steps + 1, read, hop: D?.get(cur) === 1 });
    if (read) hum(read);
  };
  const settle = (landed: Landed, after: () => void) => {
    if (landed instanceof Promise) void landed.then((ok) => ok && after());
    else if (landed !== false) after();
  };
  const put = (word: Word) => settle(input.lay(word, ears), () => {
    setEdit(null);
    setGift(null);
    sfx.play('place');
    setTimeout(() => sfx.play('splash', { volume: 0.35 }), 90);
    haptics.light();
    if (ears && word !== goal) listen(tip, word);
    else setStep(null);
  });
  const arrive = (word: Word) => {
    setGift(word);
    setEdit(null);
    if (ears && word !== goal) listen(tip, word);
    else setStep(null);
  };
  const stepBack = () => {
    if (!open || path.length === 0) return;
    const under = path[path.length - 2] ?? from;
    settle(input.back(ears), () => {
      setEdit(null);
      sfx.play('slide');
      haptics.light();
      setBubbles((n) => n + 1);
      if (ears) listen(tip, under);
      else setStep(null);
    });
  };
  const entry = useWordEntry(dict, { minLength: tip.length, maxLength: tip.length, seen: new Set([from, ...path]) }, {
    moduleId: MODULE_ID,
    messages: { repeat: t('repeat') },
    onAccept: ({ word }) => put(word),
    onReject: () => setShake((n) => n + 1),
  });
  const submit = () => {
    if (!open || row === tip) return;
    const no = input.refuse?.(row);
    if (no) {
      toast.say('rule', no);
      setShake((n) => n + 1);
    } else entry.submitWord(row);
  };
  const pick = (slot: number) => {
    sfx.play('tap');
    setEdit({ on: tip, slot });
  };
  const type = (letter: string) => {
    if (!open) return;
    if (!picked) {
      setPulse((n) => n + 1);
      toast.say('rule', t('noSlot'));
      return;
    }
    if (letter !== tip[picked.slot]) sfx.play('flip', { volume: 0.5 });
    setEdit({ on: tip, slot: picked.slot, ch: letter === tip[picked.slot] ? undefined : letter });
  };
  const erase = () => {
    if (picked) setEdit({ on: tip, slot: picked.slot });
  };

  // Arrow keys walk along the row; the shared keyboard takes the letters, Enter and Backspace.
  const slot = picked?.slot ?? null;
  const len = tip.length;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!by || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('[aria-modal="true"]')) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, [role="menu"], [role="radiogroup"]')) return;
      e.preventDefault();
      setEdit({ on: tip, slot: slot === null ? (by > 0 ? 0 : len - 1) : (slot + by + len) % len });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, slot, tip, len]);

  // A step made before the map was ready is read as soon as it is.
  // It belongs to the stone it was made on: after a partner's move there is nothing new to say.
  const step = lastStep?.cur === tip ? lastStep : null;
  const read = step ? step.read ?? (D ? earsRead(D, step.prev, step.cur) : null) : null;
  const hop = step !== null && (step.hop || (step.read === null && D?.get(step.cur) === 1));
  const heard = !ears ? null : !step ? { read: null, line: t('earsOn') }
    : { read, line: read === null ? 'The otter is listening…' : read === 'warmer' && hop ? ONE_HOP : pickLine(`${thing}.${step.at}`, EARS_LINES[read]) };

  return {
    ...input, dict, dictStatus: status, retry, D, tip, ears, heard, slot, row, changed: row !== tip, shake, pulse, bubbles, gift,
    toggleEars: () => {
      earsOf.set(thing, !ears);
      setStep(null);
      sfx.play('tap');
      redraw((n) => n + 1);
    },
    pick, type, erase, submit, stepBack, arrive,
  };
}

// ---- header strip ---------------------------------------------------------------------------------------------------

export function Strip({ board, label, count: own, extra, help }: { board: BoardHandle; label?: string; count?: ReactNode; extra?: ReactNode; help?: ReactNode }) {
  const howTo = useHowTo(MODULE_ID);
  const [open, setOpen] = useState(false);
  const { x, steps } = board;
  const left = capFor(x.par) - steps;
  const near = own === undefined && left <= CAP_WARNING && left > 0 && board.open;
  return (
    <div className="flex w-full items-center gap-1 border-b border-line px-3 py-0.5">
      <div className="min-w-0 flex-1 leading-tight">
        {label && <p className="truncate text-xs text-ink-2">{label}</p>}
        <p className={cx('nums flex flex-wrap items-baseline gap-x-2 font-display text-lg leading-tight font-bold', near ? 'text-warn' : 'text-ink')} data-testid="step-counter">
          {own ?? <span>Step {steps} · par {x.par}</span>}
          {near && <span className="text-sm">{t('capNear', { n: count(left, 'step') })}</span>}
          {extra}
        </p>
      </div>
      <button
        type="button" aria-pressed={board.ears} aria-label={t('ears')} onClick={board.toggleEars}
        className={cx('grid size-11 flex-none place-items-center rounded-control', board.ears ? 'bg-primary-soft ring-2 ring-primary' : 'opacity-70')}
      >
        <EarsOtter read={board.ears ? board.heard?.read ?? null : null} />
      </button>
      <IconButton label="Help" icon={CircleHelp} onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Help">
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <EarsOtter read="warmer" size={44} />
            <p className="text-ink-2">With the otter's ears on, every step gets an answer: ears up means the far bank is nearer, flat means it is further away. They are free, and leave a small badge on your result.</p>
          </div>
          {help}
          <Button variant="secondary" block onClick={() => { setOpen(false); howTo.show(); }}>How to play</Button>
        </div>
      </Sheet>
      <HowTo open={howTo.open} onClose={howTo.hide} />
    </div>
  );
}

// ---- the stones ------------------------------------------------------------------------------------------------------

const FOLD_OVER = 7;

export interface ChainProps { from: Word; path: readonly Word[]; bankLabel: string; owners?: readonly string[]; nameOf?: (id: string) => string; label: string; bubbles?: number; flip?: boolean; gift?: Word | null }

/** A bank and every stone standing. `flip` draws it from the water up to its bank (the other walker's side). */
export function Chain({ from, path, bankLabel, owners, nameOf, label, bubbles = 0, flip, gift }: ChainProps) {
  const still = useReducedMotion();
  const [unfolded, setUnfolded] = useState(false);
  // Stones that were here when the screen opened are simply there; later ones drop in.
  const [first, setFirst] = useState(path.length);
  if (path.length < first) setFirst(path.length);
  const folded = path.length > FOLD_OVER && !unfolded;
  const hidden = folded ? path.length - 5 : 0;
  const stones = path.map((word, i) => ({ word, i })).filter(({ i }) => !folded || i === 0 || i > hidden);
  const rows: ReactNode[] = stones.map(({ word, i }) => {
    const owner = owners?.[i];
    return (
      <motion.li
        key={`${i}-${word}`} aria-label={stoneLabel(i + 1, word, path[i - 1] ?? from, owner && nameOf?.(owner))}
        initial={still || i < first ? false : word === gift ? { x: 150, y: 40, rotate: 70, scale: 0.5, opacity: 0 } : { y: flip ? -22 : 26, scale: 1.1, opacity: 0 }}
        animate={{ x: 0, y: word === gift && !still ? [40, -50, 0] : 0, rotate: 0, scale: 1, opacity: 1 }}
        transition={word === gift ? { duration: 0.55, ease: 'easeOut' } : { type: 'spring', stiffness: 460, damping: 19 }}
      >
        <Stone word={word} from={path[i - 1] ?? from} index={i} owner={owner} />
      </motion.li>
    );
  });
  if (folded) {
    rows.splice(1, 0, (
      <li key="fold">
        <button type="button" onClick={() => setUnfolded(true)} className="nums min-h-11 rounded-pill bg-surface-2 px-4 text-sm font-bold text-ink-2">… {hidden} more</button>
      </li>
    ));
  }
  const bank = (
    <p className="flex w-full items-center justify-center gap-2 rounded-control bg-surface-2 py-0.5" aria-label={`${bankLabel}, ${up(from)}`}>
      <span className="text-xs text-ink-2" aria-hidden="true">{bankLabel}</span>
      <Stone word={from} bank />
    </p>
  );
  return (
    <div className="flex w-full flex-col items-center gap-1.5">
      {!flip && bank}
      {path.length > 0 && <ol className="flex flex-col items-center gap-1.5" aria-label={label}>{flip ? rows.reverse() : rows}</ol>}
      {!still && bubbles > 0 && (
        <span key={bubbles} className="relative h-0 w-16" aria-hidden="true">
          {[8, 30, 48].map((left, i) => <i key={left} className="ss-bubble" style={{ left, animationDelay: `${i * 90}ms` }} />)}
        </span>
      )}
      {flip && bank}
    </div>
  );
}

function EarsLine({ board }: { board: BoardHandle }) {
  const { heard } = board;
  return (
    <div aria-live="polite" className="empty:hidden">
      {heard && (
        <p className="flex items-center justify-center gap-2 text-sm font-bold text-ink" data-testid="ears-line">
          <EarsOtter read={heard.read} size={28} /><span className="text-balance">{heard.line}</span>
        </p>
      )}
    </div>
  );
}

/** The end word as pressable tiles: one of them may differ. */
export function EntryRow({ board }: { board: BoardHandle }) {
  const still = useReducedMotion();
  const [underline] = useMySetting('word-stepping-stones.match', true);
  const { row, tip, slot, goal, shake, pulse } = board;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
  }, [tip, still, board.heard?.line]);
  return (
    <div ref={box} className="scroll-m-3 py-1.5">
      <div key={`${shake}.${pulse}`} role="group" aria-label={`Change one letter of ${up(tip)}`} className={cx('flex justify-center gap-1.5', !still && shake + pulse > 0 && 'ss-shake')}>
        {[...row].map((ch, i) => {
          const changed = ch !== tip[i];
          return (
            <span key={i} className="flex flex-col items-center gap-0.5">
              <span key={ch} className={cx(changed && !still && 'ss-flip')}>
                <LetterTile
                  letter={ch} size="lg" index={i} state={slot === i ? 'picked' : 'idle'} onPress={() => board.pick(i)}
                  label={`Letter ${i + 1} of ${row.length}, ${tip[i].toUpperCase()}${slot === i ? ', selected' : ''}${changed ? `, changed to ${ch.toUpperCase()}` : ''}${underline && ch === goal[i] ? ', matches the far bank' : ''}`}
                />
              </span>
              <span aria-hidden="true" className={cx('h-1 w-7 rounded-full', underline && ch === goal[i] && 'bg-good')} />
            </span>
          );
        })}
      </div>
    </div>
  );
}

export interface FieldProps extends Partial<Pick<ChainProps, 'owners' | 'nameOf'>> { board: BoardHandle; bankLabel?: string; label?: string; entry?: ReactNode }

/** Bank, stones, ears and the row to edit. */
export function Field({ board, owners, nameOf, bankLabel = 'Near bank', label = 'Stones', entry }: FieldProps) {
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <Chain from={board.from} path={board.path} bankLabel={bankLabel} owners={owners} nameOf={nameOf} label={label} bubbles={board.bubbles} gift={board.gift} />
      <EarsLine board={board} />
      {entry ?? (board.open && <EntryRow board={board} />)}
    </div>
  );
}

// ---- far bank, actions, keys -------------------------------------------------------------------------------------------

export function FarBank({ word, label, right, ripple, stone }: { word: Word; label: string; right?: ReactNode; ripple: number; stone?: boolean }) {
  return (
    <WaterBand ripple={ripple} className="px-3 pt-3 pb-1.5">
      <p className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2" aria-label={`${label}, ${up(word)}`}>
        <span className="text-xs leading-tight text-ink-2" aria-hidden="true">{label}</span>
        <Stone word={word} bank={!stone} index={1} />
        <span className="nums text-right text-sm font-bold text-ink">{right}</span>
      </p>
    </WaterBand>
  );
}

export async function askToSwim(): Promise<boolean> {
  return confirmDialog({ title: t('swimAsk'), body: t('swimBody'), confirmLabel: t('swim'), cancelLabel: t('keepGoing') });
}

export function Controls({ board, extras, onSwim, far, keys = true }: { board: BoardHandle; extras?: ReactNode; onSwim?: () => void; far?: ReactNode; keys?: boolean }) {
  const swim = async () => {
    if (await askToSwim()) onSwim?.();
  };
  return (
    <div className="flex w-full flex-col">
      {far ?? <FarBank word={board.goal} label="Far bank" right={`Par ${board.x.par}`} ripple={board.path.length} />}
      <DictNote status={board.dictStatus} retry={board.retry} />
      <div className="flex flex-wrap items-center gap-2 px-3 py-1">
        <Button size="sm" variant="secondary" icon={Footprints} disabled={!board.open || board.path.length === 0} onClick={board.stepBack}>{t('stepBack')}</Button>
        {extras}
        {onSwim && <span className="ml-auto"><Menu label="More" items={[{ label: t('swim'), icon: LifeBuoy, onSelect: () => void swim() }]} /></span>}
      </div>
      {keys && (
        <LetterKeyboard
          onKey={board.type} onEnter={board.submit} onBackspace={board.erase} enterLabel={t('layStone')}
          disabled={!board.open} enterDisabled={!board.changed || !board.dict}
        />
      )}
    </div>
  );
}

/** The whole board as the body of a fixed screen. */
export function BoardBody({ strip, field, controls }: { strip: ReactNode; field: ReactNode; controls: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      {strip}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 py-2">
        <div className="mx-auto my-auto w-full max-w-md">{field}</div>
      </div>
      <div className="mx-auto w-full max-w-lg flex-none">{controls}</div>
    </div>
  );
}

