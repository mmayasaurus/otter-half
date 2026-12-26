// What the shell puts on the table: one pane at a time (spec 3.4 to 3.8).
import { useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { ChevronRight, MessageCircle, PenLine, Shuffle } from 'lucide-react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { Button, Chip, DEFAULT_OTTER_LOOK, OtterAvatar, Sheet, TextField, cx } from '@/core/ui';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { HIDE_HINTS, NOTE_IDEAS, TEXT, crackedLine, heldLine } from './content';
import { Legend, Palette, Plank, RoundCard, Stack, TrayRow } from './Crack';
import type { Lane } from './Crack';
import { DailyDoor } from './Daily';
import { NOTE_MAX, allCodes, completeRounds, limitOf, roundScore, spell, step } from './rules';
import type { CbEvent, CbMove, CbState, Code, Row } from './rules';
import { codesLeft, sharpest } from './solve';
import { LETTERS_KEY } from './settings';
import { Letters } from './symbols';
import { usePlayback } from './usePlayback';
import type { Anim } from './usePlayback';
import { trayHolds, useTray } from './useTray';
import type { TrayDesk } from './useTray';

type Props = ViewProps<CbState, CbMove, CbEvent>;

const NONE: readonly Row[] = [];
/** Where there is room to spare, the shell's two-line captions get some of it at the bottom. */
const BOX = { height: 'var(--table-view-h, 100dvh)', maxHeight: 660, paddingBottom: 'clamp(4px, calc(var(--table-view-h, 100dvh) - 450px), 22px)' };

export function View(p: Props): ReactElement {
  const [letters] = useMySetting(LETTERS_KEY, false);
  return <Letters value={letters}><Table key={p.session.matchId} {...p} /></Letters>;
}

function Table(p: Props): ReactElement {
  const { view, me, playing, names, session, phase } = p;
  const other = otherSeat(me);
  const desk = useTray(p);
  /** The round I have just finished cracking: a moment for the code before the next thing. */
  const [after, setAfter] = useState<number | null>(null);
  const { anim, pace } = usePlayback({ view, me, playing, onPlayed: p.onPlayed, speed: p.comfort.speed, say: p.say, onFinished: setAfter });

  // The round card opens because of what the table shows, never because of an event: with both of us at it the shell takes
  // my partner's moves in without playing them.
  const complete = completeRounds(view);
  const [opened] = useState(complete);
  const [seen, setSeen] = useState(complete);
  const [card, setCard] = useState<number | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  if (!playing && complete > seen) {
    setSeen(complete);
    if (trayHolds(desk)) setFresh(complete - 1);
    else setCard(complete - 1);
  }
  const open = (round: number): void => {
    setCard(round);
    setFresh(null);
    sfx.play('tap');
  };

  const over = view.over !== null || phase === 'over';
  const now = step(view, me);
  const current = now?.round ?? Math.min(complete, view.rounds.length - 1);
  const chips = <RoundChips view={view} names={names} current={over ? -1 : current} picked={over ? (card ?? complete - 1) : -1} fresh={fresh} onOpen={open} />;
  const shown = over ? (card ?? complete - 1) : card;
  const body = ((): ReactElement => {
    if (over) return <Over p={p} chips={chips} round={shown ?? -1} deal={(shown ?? -1) >= opened} />;
    if (shown !== null) {
      return (
        <Round p={p} round={shown} deal={shown >= opened}>
          <Button block onClick={() => setCard(null)} iconRight={ChevronRight}>{TEXT.carryOn}</Button>
        </Round>
      );
    }
    if (anim?.kind === 'arrive') return <Arrival p={p} note={anim.note} />;
    const finished = after === null ? undefined : view.rounds[after];
    if (after !== null && finished?.ends[me] && complete <= after) return <After p={p} chips={chips} round={after} onNext={() => setAfter(null)} />;
    if (now?.t === 'set') return <Hide p={p} chips={chips} desk={desk} round={now.round} dropping={anim?.kind === 'hide'} pace={pace} />;
    if (now?.t === 'guess') return <Crack key={now.round} p={p} chips={chips} desk={desk} round={now.round} anim={anim?.kind === 'crack' ? anim : null} pace={pace} />;
    return <Waiting p={p} chips={chips} row={anim?.kind === 'watch' ? anim.row : null} pace={pace} />;
  })();
  const pane = over ? 'over' : shown !== null ? 'round' : anim?.kind === 'arrive' ? 'arrive' : body.type === After ? 'after' : now?.t === 'set' ? 'hide' : now?.t === 'guess' ? 'crack' : 'waiting';
  return (
    <div className="flex w-full max-w-md flex-col gap-1.5 px-4" style={BOX} data-pane={pane} data-live={p.interactive} data-partner={session.seats[other].name}>
      {body}
    </div>
  );
}

// ---- the top row --------------------------------------------------------------------------------------------------

function Top({ chips, children }: { chips: ReactNode; children?: ReactNode }): ReactElement {
  return <div className="flex min-h-11 w-full shrink-0 flex-wrap items-center justify-between gap-x-1">{chips}{children}</div>;
}

function RoundChips({ view, names, current, picked, fresh, onOpen }: { view: CbState; names: [string, string]; current: number; picked: number; fresh: number | null; onOpen(round: number): void }): ReactElement | null {
  const still = useReducedMotion();
  if (view.rounds.length < 2) return null;
  return (
    <div className="flex items-center" data-rounds>
      {view.rounds.map((_, r) => {
        const score = roundScore(view, r);
        const disc = 'flex size-6.5 items-center justify-center rounded-pill text-sm font-bold';
        if (!score) {
          const here = r === current;
          return (
            <span key={r} className="flex h-11 w-6.5 items-center justify-center" role="img" aria-label={here ? TEXT.roundNow(r + 1) : TEXT.roundLater(r + 1)}>
              <span className={cx(disc, here ? 'bg-tone text-tone-ink' : 'border border-line text-ink-3')} aria-hidden="true">{r + 1}</span>
            </span>
          );
        }
        const who = score.winner === 'shared' ? null : names[score.winner];
        return (
          <button key={r} type="button" className="flex size-11 items-center justify-center" aria-label={TEXT.roundChip(r + 1, who)} aria-pressed={r === picked} onClick={() => onOpen(r)}>
            <motion.span
              className={cx(disc, 'border-2', r === picked ? 'border-tone bg-tone text-tone-ink' : 'border-tone bg-tone-soft text-ink')} aria-hidden="true"
              animate={r === fresh && !still ? { scale: [1, 1.22, 1] } : { scale: 1 }} transition={r === fresh ? { duration: 0.9, repeat: Infinity } : { duration: 0.1 }}
            >
              {who ? [...who][0]!.toUpperCase() : '='}
            </motion.span>
          </button>
        );
      })}
    </div>
  );
}

type Mood = 'calm' | 'happy' | 'excited' | 'worried';
const Otter = ({ p, seat, size, mood }: { p: Props; seat: Seat; size: number; mood: Mood }): ReactElement => (
  <OtterAvatar look={p.session.seats[seat].otter ?? DEFAULT_OTTER_LOOK} size={size} mood={mood} />
);

function Bubble({ children }: { children: ReactNode }): ReactElement {
  const still = useReducedMotion();
  return (
    <motion.p
      className="max-w-full rounded-2xl border border-line bg-surface px-4 py-2 text-center text-base leading-5.5 text-balance text-ink shadow-card" data-note
      initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.7, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 19, delay: 0.1 }}
    >
      {children}
    </motion.p>
  );
}

// ---- hide ------------------------------------------------------------------------------------------------------------

/** Below `n`, for things that are only for fun: a suggestion, never the game's own chance. */
function anyOf(n: number): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! % n;
}
function someIdeas(count: number): string[] {
  const left = [...NOTE_IDEAS];
  return Array.from({ length: count }, () => left.splice(anyOf(left.length), 1)[0]!);
}

function Hide({ p, chips, desk, round, dropping, pace }: { p: Props; chips: ReactNode; desk: TrayDesk; round: number; dropping: boolean; pace: number }): ReactElement {
  const { view, me, names, session, say, phase, comfort } = p;
  const partner = names[otherSeat(me)];
  const { tray, note, act, setNote } = desk;
  const [writing, setWriting] = useState(false);
  const hint = useMemo(() => HIDE_HINTS[([...session.matchId].reduce((n, c) => n + c.charCodeAt(0), 0) + round) % HIDE_HINTS.length]!(partner), [session.matchId, round, partner]);
  const off = phase === 'shelved' || dropping;
  const place = (sym: number): void => {
    if (!tray.slots.includes(null)) say(TEXT.trayFull);
    else {
      tapFx();
      act({ t: 'place', sym });
    }
  };
  const full = !tray.slots.includes(null);
  return (
    <>
      <Top chips={chips}><h2 className="ml-auto text-right text-lg leading-6">{TEXT.hideTitle(partner)}</h2></Top>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1.5 text-center">
        <Otter p={p} seat={me} size={72} mood={dropping ? 'excited' : full ? 'happy' : 'calm'} />
        <p className="text-sm text-pretty text-ink-2" data-hint>{hint}</p>
      </div>
      <div className="relative flex shrink-0 justify-center py-1">
        <motion.div initial={false} animate={{ opacity: dropping ? 0.25 : 1 }} transition={{ duration: 0.3, delay: dropping ? 0.25 * pace : 0 }}>
          <TrayRow
            tray={tray} size={56} disabled={off} leftHanded={comfort.leftHanded} onBack={() => act({ t: 'back' })}
            onTap={(slot) => {
              haptics.tap();
              act({ t: 'tap', slot });
            }}
          />
        </motion.div>
        {dropping && <span className="absolute inset-0 flex items-center justify-center"><Plank slots={view.slots} size={56} drop bare wide pace={pace} /></span>}
      </div>
      <div className="flex shrink-0 justify-center gap-2 py-1">
        <Button size="sm" variant="secondary" className="min-h-11" icon={Shuffle} disabled={off} onClick={() => {
          tapFx();
          const codes = allCodes(view);
          act({ t: 'fill', code: codes[anyOf(codes.length)]! });
        }}>{TEXT.surprise}</Button>
        <Button size="sm" variant="secondary" icon={PenLine} disabled={off} className="min-h-11 max-w-44 min-w-0" onClick={() => setWriting(true)}>
          <span className="truncate">{note ? TEXT.hasNote(note) : TEXT.addNote}</span>
        </Button>
      </div>
      <Palette symbols={view.symbols} used={view.repeats ? undefined : tray.slots} disabled={off} onPick={place} />
      <NoteSheet open={writing} note={note} onNote={setNote} onClose={() => setWriting(false)} />
    </>
  );
}

function NoteSheet({ open, note, onNote, onClose }: { open: boolean; note: string; onNote(note: string): void; onClose(): void }): ReactElement {
  const [ideas, setIdeas] = useState<string[]>([]);
  useEffect(() => {
    if (open) setIdeas(someIdeas(6));
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title={TEXT.noteTitle} footer={<Button block onClick={onClose}>{TEXT.noteDone}</Button>}>
      <TextField label={TEXT.noteLabel} value={note} onChange={onNote} maxLength={NOTE_MAX} onSubmit={onClose} clearable />
      <p className="mt-4 mb-2 text-sm font-bold text-ink-2">{TEXT.noteIdeas}</p>
      <div className="flex flex-wrap gap-2">
        {ideas.map((idea) => <Chip key={idea} selected={idea === note} onClick={() => onNote(idea)}>{idea}</Chip>)}
      </div>
    </Sheet>
  );
}

const tapFx = (): void => {
  sfx.play('tap');
  haptics.tap();
};

// ---- crack -----------------------------------------------------------------------------------------------------------

function Crack({ p, chips, desk, round, anim, pace }: { p: Props; chips: ReactNode; desk: TrayDesk; round: number; anim: Extract<Anim, { kind: 'crack' }> | null; pace: number }): ReactElement {
  const { view, me, names, session, say, hints, phase, comfort } = p;
  const other = otherSeat(me);
  const partner = names[other];
  const q = view.rounds[round]!;
  const { tray, act } = desk;
  const [peek, setPeek] = useState(false);
  const rows = anim ? [...q.rows[me], anim.row] : q.rows[me];
  // the marks tell first, the otter and the limpets answer
  const last = anim && !anim.told ? q.rows[me].at(-1) : rows.at(-1);
  const limit = limitOf(view, me);
  const note = q.notes[other];
  const roomy = rows.length <= 4;
  const off = phase === 'shelved' || anim !== null;
  const place = (sym: number): void => {
    if (!tray.slots.includes(null)) say(TEXT.trayFull);
    else {
      tapFx();
      act({ t: 'place', sym });
    }
  };
  const mood = anim?.code ? 'excited' : !last ? 'calm' : last.e + last.n === 0 ? 'happy' : last.n === view.slots || last.e === view.slots - 1 ? 'worried' : 'calm';
  const free = view.free[me];
  return (
    <>
      <Top chips={chips}>
        <span className="flex items-center gap-1">
          {note && !roomy ? (
            <button type="button" className="relative -ml-1.5 flex h-11 w-9 items-center justify-center" aria-label={TEXT.notePeek(partner)} aria-expanded={peek} onClick={() => setPeek(!peek)}>
              <Otter p={p} seat={other} size={32} mood={mood} />
              <span className="absolute top-0 -right-0.5 rounded-pill border border-line bg-surface p-0.5 text-tone"><MessageCircle size={12} /></span>
            </button>
          ) : <Otter p={p} seat={other} size={32} mood={mood} />}
          <Plank slots={view.slots} size={20} code={anim?.code ?? null} open={Boolean(anim?.code)} tremble={anim?.told && !anim.code ? anim.row.e : 0} beat={rows.length} pace={pace} bare />
        </span>
        <span className="nums ml-auto text-right text-sm leading-4 font-bold text-ink-2" data-counter>
          {TEXT.counter(Math.min(limit, anim ? rows.length : rows.length + 1), limit)}
          {free > 0 && <span className="block text-xs text-tone" data-free>{TEXT.free(free)}</span>}
        </span>
      </Top>
      {note && !roomy && peek && <div className="flex shrink-0 justify-center"><Bubble>{note}</Bubble></div>}
      <Stack rows={rows} slots={view.slots} label={`Your guesses at ${partner}'s code`} fresh={anim ? rows.length - 1 : -1} pace={pace} onCopy={off ? undefined : (code) => {
        tapFx();
        act({ t: 'fill', code });
      }}>
        {roomy && (note ? <Bubble>{note}</Bubble> : rows.length === 0 && <p className="text-sm text-ink-2">{TEXT.start(partner)}</p>)}
        {(rows.length === 0 || (hints && rows.length <= 2)) && <Legend />}
      </Stack>
      <TrayRow
        tray={tray} size={48} disabled={off} busy={session.busy} leftHanded={comfort.leftHanded} onBack={() => act({ t: 'back' })}
        onTap={(slot) => {
          haptics.tap();
          act({ t: 'tap', slot });
        }}
      />
      <Palette symbols={view.symbols} used={view.repeats ? undefined : tray.slots} disabled={off} onPick={place} />
    </>
  );
}

/** Mine is done, theirs is not: the code, face up, before anything else. */
function After({ p, chips, round, onNext }: { p: Props; chips: ReactNode; round: number; onNext(): void }): ReactElement {
  const { view, me, names, session, comfort } = p;
  const still = useReducedMotion() || comfort.speed === 'off';
  const other = otherSeat(me);
  const q = view.rounds[round]!;
  const held = q.ends[me] === 'held';
  // a cracked code has already been lifted; one that held opens here, slowly
  const [up, setUp] = useState(!held || still);
  useEffect(() => {
    if (up) return;
    const timer = setTimeout(() => {
      setUp(true);
      sfx.play('whoosh', { volume: 0.4 });
    }, 250);
    return () => clearTimeout(timer);
  }, [up]);
  return (
    <>
      <Top chips={chips} />
      <div className="flex shrink-0 flex-col items-center gap-2 text-center">
        <Otter p={p} seat={other} size={64} mood={held ? 'happy' : 'excited'} />
        <span role="img" aria-label={`The code: ${spell(q.codes[other]!)}`}><Plank code={q.codes[other]} slots={view.slots} size={44} open={up} slow pace={comfort.speed === 'off' ? 0 : 1 / comfort.speed} /></span>
        <h2 className="text-xl leading-7" data-finished={q.ends[me]}>{held ? heldLine(names[other]) : crackedLine(q.rows[me].length)}</h2>
        <p className="text-sm text-pretty text-ink-2">{TEXT.theirsToCome(names[other])}</p>
      </div>
      <Stack rows={q.rows[me]} slots={view.slots} label="Your guesses" />
      <Button block className="shrink-0" onClick={onNext} iconRight={ChevronRight}>{TEXT.carryOn}</Button>
    </>
  );
}

// ---- waiting ---------------------------------------------------------------------------------------------------------

function Waiting({ p, chips, row, pace }: { p: Props; chips: ReactNode; row: Row | null; pace: number }): ReactElement {
  const { view, me, names, session } = p;
  const other = otherSeat(me);
  const partner = names[other];
  const watched = view.rounds.findIndex((q) => q.ends[me] !== null && q.ends[other] === null);
  const hidden = view.rounds.findIndex((q) => q.codes[me] !== null && q.codes[other] === null);
  const q = view.rounds[watched];
  const rows = q ? (row ? [...q.rows[other], row] : q.rows[other]) : NONE;
  const last = rows.at(-1);
  const mood = !last ? 'calm' : last.e + last.n === 0 ? 'happy' : last.e >= view.slots - 1 || last.n === view.slots ? 'worried' : 'calm';
  const waiting = hidden >= 0 && <p className="shrink-0 text-center text-sm text-pretty text-ink-2" data-waiting>{TEXT.waiting(partner)}</p>;
  if (q) {
    return (
      <>
        <Top chips={chips}><h2 className="ml-auto text-right text-base leading-5">{TEXT.watching(partner)}</h2></Top>
        <div className="flex shrink-0 items-center justify-center gap-3">
          <Otter p={p} seat={me} size={48} mood={mood} />
          <span role="img" aria-label={`Your code: ${spell(q.codes[me]!)}`}><Plank code={q.codes[me]} slots={view.slots} size={32} open /></span>
        </div>
        <Stack rows={rows} slots={view.slots} label={`${partner}'s guesses at your code`} fresh={row ? rows.length - 1 : -1} pace={pace}>
          {rows.length === 0 && <p className="px-4 text-center text-sm text-pretty text-ink-2">{TEXT.watchEmpty(partner)}</p>}
        </Stack>
        {waiting}
        <DailyDoor unfinishedOnly />
      </>
    );
  }
  return (
    <>
      <Top chips={chips} />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3">
        <Otter p={p} seat={me} size={72} mood="happy" />
        <h2 className="text-center text-xl leading-7">{TEXT.hiddenTitle}</h2>
        {hidden >= 0 && <PeekPlank code={view.rounds[hidden]!.codes[me]!} />}
        {waiting}
      </div>
      <DailyDoor unfinishedOnly />
    </>
  );
}

/** My own code: under the limpets while nobody presses. */
function PeekPlank({ code }: { code: Code }): ReactElement {
  const [up, setUp] = useState(false);
  const down = (): void => setUp(false);
  return (
    <button
      type="button" className="flex touch-none flex-col items-center gap-1.5 select-none" aria-label={up ? spell(code) : TEXT.peek} aria-pressed={up} data-peek
      onPointerDown={() => setUp(true)} onPointerUp={down} onPointerLeave={down} onPointerCancel={down} onBlur={down} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setUp(true)} onKeyUp={down}
    >
      <Plank code={up ? code : null} slots={code.length} size={48} open={up} slow pace={0} />
      <span className="text-xs text-ink-2">{TEXT.peek}</span>
    </button>
  );
}

function Arrival({ p, note }: { p: Props; note: string | null }): ReactElement {
  const { view, me, names, session } = p;
  const still = useReducedMotion();
  const other = otherSeat(me);
  return (
    <motion.div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3" initial={still ? { opacity: 0 } : { x: 220, opacity: 0.4 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.35, ease: 'easeOut' }}>
      {note ? <Bubble>{note}</Bubble> : null}
      <Otter p={p} seat={other} size={88} mood="happy" />
      <Plank slots={view.slots} size={48} />
      <p className="font-display text-lg">{TEXT.arrives(names[other])}</p>
    </motion.div>
  );
}

// ---- both lanes ---------------------------------------------------------------------------------------------------------

function Round({ p, round, deal, children }: { p: Props; round: number; deal: boolean; children?: ReactNode }): ReactElement {
  const { view, me, names, session } = p;
  const q = view.rounds[round]!;
  const score = roundScore(view, round)!;
  const lane = (seat: Seat): Lane => ({
    name: names[seat], otter: session.seats[seat].otter, code: q.codes[otherSeat(seat)]!, rows: q.rows[seat], held: score.held[seat], counted: score.counted[seat], left: codesLeft(view, q.rows[seat]),
  });
  const best = useMemo(() => sharpest(view, q.rows), [view, q]);
  const winner = score.winner === 'shared' ? null : names[score.winner];
  return (
    <RoundCard
      key={round} title={TEXT.roundTitle(round + 1, winner, view.rounds.length === 1)} lanes={[lane(me), lane(otherSeat(me))]} deal={deal}
      note={best && TEXT.sharpest(names[best.seat], best.guess, best.before.toLocaleString('en-US'), best.after.toLocaleString('en-US'))}
    >
      {children}
    </RoundCard>
  );
}

function Over({ p, chips, round, deal }: { p: Props; chips: ReactNode; round: number; deal: boolean }): ReactElement {
  const { view, me, names } = p;
  const other = otherSeat(me);
  // only a match that was decided shows them: one that was put away keeps its secrets
  const spare = view.over ? view.rounds.find((q, r) => roundScore(view, r) === null && (q.codes[0] ?? q.codes[1]) !== null) : undefined;
  const spares = ([other, me] as const).flatMap((seat) => (spare?.codes[seat] ? [{ line: seat === me ? TEXT.mySpare : TEXT.spare(names[seat]), code: spare.codes[seat] }] : []));
  return (
    <>
      {round >= 0 && view.rounds.length > 1 && <Top chips={chips} />}
      {round < 0 ? <p className="my-auto px-6 text-center text-pretty text-ink-2">{TEXT.nothingFinished}</p> : <Round p={p} round={round} deal={deal} />}
      {spares.map((x) => (
        <div key={x.line} className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-ink-2" data-spare>
          {x.line}
          <span role="img" aria-label={spell(x.code)}><Plank code={x.code} slots={x.code.length} size={24} open bare /></span>
        </div>
      ))}
    </>
  );
}
