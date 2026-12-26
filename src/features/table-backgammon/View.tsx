// The match screen between the shell's bars: the pip strip, the board, and the row with the dice (spec 3.2 to 3.4).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { Board, Checker, useBoardAnimator, type CellId, type Mark } from '@/kits/table-board-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { DICE_COPY, RollsButton, collectRolls, type RollRecord } from '@/kits/table-dice-kit';
import { RulesSheet, usePlayEvents } from '@/kits/table-shell-kit';
import { POINTS, backScene, cellAt, lastMarks, ownAt, tokensOf } from './board';
import { TEXT, WHY, cellName } from './content';
import { RULES_PAGES } from './Demos';
import { FlyingDice, RestingDice, RollHere, RowLayout } from './DiceRow';
import { BAR, OFF, pips, playSteps, type Both, type Landed } from './moves';
import { usePlayback, useStepMotion, type Props } from './playback';
import { ROLL, type BgState } from './rules';
import { Overlay, Shelves } from './Shelves';
import { FRESH, canonicalFor, chooseDie, look, stepBack, tap, type DieView, type Local } from './turn';

const GAP_PX = 6;
/** The strip, the dice row and the gaps: what the board may not use. More when large text makes the strip wrap. */
const ROWS_PX = 24 + 78 + 2 * GAP_PX;
const RING_MS = 1300;
const NONE: readonly number[] = [];

export function View(p: Props): ReactElement {
  const { view, me, legal, interactive, proposed, playing, names, session, comfort, hints } = p;
  const them = otherSeat(me);
  const turnKey = `${session.matchId}:${view.turnNo}`;
  const lining = view.phase === 'move' && view.turn === me && p.phase !== 'over' && p.phase !== 'shelved';

  // ---- the steps I am lining up ----
  const [turn, setTurn] = useState<{ key: string; local: Local }>({ key: '', local: FRESH });
  const local = lining && turn.key === turnKey ? turn.local : FRESH;
  const setLocal = useCallback((next: Local) => setTurn({ key: turnKey, local: next }), [turnKey]);
  const now = useMemo(() => look(view, me, local), [view, me, local]);
  const pts = lining ? now.pts : view.pts;
  const complete = local.steps.length > 0 && now.complete;
  // Undo in the bar, or a turn that was refused: a finished turn without a proposal goes back to the start. A single step
  // back leaves an unfinished one, which stays.
  useLayoutEffect(() => {
    if (interactive && !proposed && complete) setLocal(FRESH);
  }, [interactive, proposed, complete, setLocal]);

  // ---- what moves ----
  const tokens = useMemo(() => tokensOf(pts), [pts]);
  const anim = useBoardAnimator(comfort.speed, { until: playing });
  const motion = useStepMotion(p, anim);
  const clear = useCallback(() => setLocal(FRESH), [setLocal]);
  const show = usePlayback(p, anim, motion, turnKey, pts, clear);
  usePlayEvents(playing, p.onPlayed, show.run);
  const [gliding, setGliding] = useState(false); // my checker is on its way to the shelf
  const { rings, ring } = useRings();
  const busyWith = useRef(playing);
  busyWith.current = playing;

  const point = (points: readonly number[]): void => {
    ring(points);
    if (motion.still || anim.busy || !points.length) return;
    void anim.run(points.map((own, i) => ({ t: 'pulse', cell: cellAt(me, own), with: i > 0 }))).then(() => {
      if (!busyWith.current) anim.release();
    });
  };

  const play = (next: Local, step: Landed): void => {
    const { landsAt } = motion.step(tokens, pts, me, step, { nth: local.steps.length, mine: true, beats: true });
    setLocal(next);
    if (step.to === OFF) {
      setGliding(true);
      motion.later(landsAt, () => setGliding(false));
    }
    const after = look(view, me, next);
    if (after.complete) {
      const move = canonicalFor(view, me, next.steps, legal);
      if (move) p.propose(move);
    }
    p.say(TEXT.local(step.from, step.to, TEXT.leftToPlay(after.complete ? [] : after.rest)));
  };

  const [poke, setPoke] = useState(0);
  const onCell = (cell: CellId): void => {
    if (p.phase === 'over') return p.why(WHY.over);
    if (!interactive) return;
    if (view.phase === 'roll') {
      setPoke((n) => n + 1);
      return p.why(WHY.rollFirst);
    }
    if (anim.busy) anim.skip();
    const at = ownAt(me, cell);
    if (at === null) return p.why(WHY.notYours);
    const answer = tap(view, me, local, at, names[them]);
    if (answer.t === 'step') {
      ring(NONE);
      return play(answer.local, answer.step);
    }
    (answer.t === 'ask' ? p.say : p.why)(answer.line);
    point(answer.pulse);
  };

  const onDie = (die: DieView): void => {
    if (!interactive) return;
    if (!die.used) {
      sfx.play('tap', { pitch: 1.2 });
      haptics.tap();
      return setLocal(chooseDie(local, die.value));
    }
    const last = local.steps[local.steps.length - 1];
    if (!last) return;
    if (anim.busy) anim.skip();
    haptics.tap();
    const back = backScene(tokens, me, last);
    if (back.length) void anim.run(back);
    else sfx.play('place', { pitch: 0.9 });
    setLocal(stepBack(local));
    if (proposed) p.cancel();
    p.say(TEXT.steppedBack(last.from));
  };

  // ---- rolling ----
  const [asked, setAsked] = useState<string | null>(null);
  const onRoll = (): void => {
    if (session.mode === 'partner' && !session.online) return p.say(DICE_COPY.offline);
    setAsked(turnKey);
    p.propose(ROLL, { direct: true });
  };
  const rolls = useRolls(p);

  // ---- things worth saying once ----
  const { say } = p;
  const [returned] = useState(() => view.phase === 'move' && view.turn === me && view.turnNo > 0);
  const said = useRef(new Set<string>());
  const sealed = session.fair.words;
  const opening = view.turnNo === 0 && view.phase === 'move';
  const ready = p.phase === 'play' || p.phase === 'waiting';
  useEffect(() => {
    const once = (id: string, line: string): void => {
      if (said.current.has(id)) return;
      said.current.add(id);
      say(line);
    };
    if (ready && opening && sealed.length) once('sealed', TEXT.sealed(sealed));
    if (returned && interactive) once('returned', TEXT.stillHere);
  }, [ready, opening, sealed, returned, interactive, say]);
  const hinted = useMemo(() => (p.hint?.t === 'play' ? playSteps(view.pts, me, p.hint.steps).landed : null), [p.hint, view, me]);
  useEffect(() => {
    if (hinted) say(TEXT.hint(hinted));
  }, [hinted, say]);

  // ---- what lies on the board ----
  const movable = useMemo(
    () => new Set(interactive && lining ? now.playable.filter((l) => local.chosen === null || l.die === now.lead).map((l) => l.from) : []),
    [interactive, lining, now, local.chosen],
  );
  const marks = useMemo((): Mark[] => [
    ...(playing ? [] : lastMarks(view.last, pts)),
    ...(hinted && !local.steps.length ? [...new Set(hinted.flatMap((l) => [l.from, l.to]))].map((own): Mark => ({ cell: cellAt(me, own), kind: 'hint' })) : []),
  ], [playing, view.last, pts, hinted, local.steps.length, me]);

  const describeCell = useCallback((cell: CellId): string => {
    const own = ownAt(me, cell);
    if (cell >= 26) return cellName.shelf(own === null ? `${names[them]}'s` : 'Your', pts[own === null ? them : me][OFF]!);
    if (own === null || own === BAR) {
      const n = pts[own === null ? them : me][BAR]!;
      if (!n) return cellName.bar(cellName.empty);
      return cellName.bar(own === null ? cellName.theirs(n, names[them]) : `${cellName.yours(n)}, ${cellName.comesFirst}`);
    }
    const mine = pts[me][own]!;
    const theirs = pts[them][BAR - own]!;
    if (mine) return cellName.point(own, `${cellName.yours(mine)}${movable.has(own) ? `, ${cellName.canMove}` : ''}`);
    if (theirs) return cellName.point(own, `${cellName.theirs(theirs, names[them])}${theirs > 1 ? `, ${cellName.blocked}` : ''}`);
    return cellName.point(own, cellName.empty);
  }, [me, them, names, pts, movable]);

  const home = [0, 1].map((s) => pts[s as Seat][OFF]! + show.arrived[s as Seat] - (gliding && s === me ? 1 : 0)) as [number, number];

  // ---- the dice row ----
  const { cast } = show;
  const shaking = !cast && asked === turnKey && view.phase === 'roll' && !interactive && p.phase === 'waiting';
  const mine = interactive && view.phase === 'move' && view.turn === me;
  const before = view.dice ?? view.last?.dice ?? view.opening[view.opening.length - 1]!;
  let row: ReactElement;
  if (shaking || cast?.rolling) row = <FlyingDice dice={cast?.dice ?? before} id={turnKey} rolling={cast?.rolling === true} onSettled={show.settled} />;
  else if (interactive && view.phase === 'roll') row = <RollHere poke={poke} onRoll={onRoll} />;
  else {
    row = (
      <RestingDice
        key={turnKey} dice={cast?.dice ?? before} steps={lining ? local.steps : []} lead={mine ? now.lead : null}
        dim={!mine && !playing && !(lining && complete)} sunk={cast?.blocked === true} onDie={mine ? onDie : undefined}
      />
    );
  }

  const rows = useRowsHeight();
  const [rules, setRules] = useState(false);
  return (
    <div
      className="mx-auto flex w-full flex-col px-4" data-testid="bg" data-phase={view.phase} data-turn={view.turn} data-pips={`${pips(pts[0])},${pips(pts[1])}`}
      data-off={`${pts[0][OFF]},${pts[1][OFF]}`} style={{ gap: GAP_PX, maxWidth: `calc((var(--table-view-h, 100dvh) - ${rows.px}px) * ${POINTS.width / POINTS.height} + 2rem)` }}
    >
      <div ref={rows.top}><PipStrip view={view} pts={pts} me={me} other={names[them]} onPips={hints ? () => setRules(true) : undefined} /></div>
      <Board
        geometry={POINTS} piece="checker" tokens={tokens} marks={marks} flip={me === 1} anim={anim} reserve={rows.px} label={TEXT.board}
        onCell={onCell} describeCell={describeCell}
        underlay={<Shelves me={me} total={view.total} home={home} numbers={hints} shine={show.shine} />}
        overlay={<Overlay me={me} pts={pts} dots={hints && !anim.busy && !playing ? [...movable] : NONE} rings={rings} splash={motion.splash} />}
      />
      <div ref={rows.bottom}>
        <RowLayout left={<RollsButton rolls={rolls} names={names} />} note={opening && !cast ? TEXT.opening(view.opening, names) : undefined}>{row}</RowLayout>
      </div>
      <RulesSheet pages={RULES_PAGES} open={rules} onClose={() => setRules(false)} />
    </div>
  );
}

/** How far each side still has to go. Mine on the left, already counting the steps I am lining up. */
function PipStrip({ view, pts, me, other, onPips }: {
  view: BgState; pts: Both; me: Seat; other: string; onPips?(): void;
}): ReactElement {
  const them = otherSeat(me);
  const off = pts[0][OFF]! + pts[1][OFF]!;
  const part = (seat: Seat): ReactElement => {
    const last = view.turn === seat && view.phase !== 'over' && view.total - pts[seat][OFF]! <= 2;
    return (
      <span className={cx('inline-flex min-w-0 items-center gap-1.5', seat === them && 'flex-row-reverse')}>
        <Checker side={seat} size={20} />
        <span className="tabular-nums">
          {TEXT.toGo(pips(pts[seat]))}
          {last ? <span className="text-accent"> · {TEXT.oneGoodRoll}</span> : pts[seat][OFF]! > 0 && ` · ${TEXT.home(pts[seat][OFF]!)}`}
        </span>
      </span>
    );
  };
  return (
    <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-3 text-[13px] font-bold text-ink" data-bg-strip>
      <p className="sr-only">{TEXT.pipsSpoken(TEXT.me, pips(pts[me]), other, pips(pts[them]))}</p>
      <span aria-hidden="true" className="flex">{part(me)}</span>
      {off === 0 && (onPips ? (
        <button
          type="button" onClick={onPips} aria-label={TEXT.whatIsPip}
          className="relative font-semibold text-ink-2 underline decoration-dotted underline-offset-2 after:absolute after:-inset-x-3 after:-inset-y-2.5"
        >
          {TEXT.pip}
        </button>
      ) : <span aria-hidden="true" className="font-semibold text-ink-3">{TEXT.pip}</span>)}
      <span aria-hidden="true" className="flex">{part(them)}</span>
    </div>
  );
}

/** Rings that point something out and fade by themselves. */
function useRings(): { rings: readonly number[]; ring(points: readonly number[]): void } {
  const [rings, setRings] = useState<readonly number[]>(NONE);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const ring = useCallback((points: readonly number[]) => {
    clearTimeout(timer.current);
    setRings(points);
    if (points.length) timer.current = setTimeout(() => setRings(NONE), RING_MS);
  }, []);
  return { rings, ring };
}

/** Every roll on record, but never one that has not been seen to land yet. */
function useRolls({ session, playing, phase }: Props): RollRecord[] {
  const [rolls, setRolls] = useState<RollRecord[]>([]);
  const { commitNo } = session;
  const quiet = !playing && phase !== 'catchup' && phase !== 'loading';
  const latest = useRef(session);
  latest.current = session;
  useEffect(() => {
    if (!quiet) return;
    let live = true;
    latest.current.history().then((turns) => {
      if (live) setRolls(collectRolls(turns));
    }, () => undefined); // the chip keeps what it had until the next commit
    return () => {
      live = false;
    };
  }, [commitNo, quiet]);
  return rolls;
}

/** Height the strip and the dice row really take, so that the board gives way when large text makes them wrap. */
function useRowsHeight(): { top: (el: HTMLElement | null) => void; bottom: (el: HTMLElement | null) => void; px: number } {
  const els = useRef<[HTMLElement | null, HTMLElement | null]>([null, null]);
  const [px, setPx] = useState(ROWS_PX);
  useLayoutEffect(() => {
    const measure = (): void => setPx(Math.max(ROWS_PX, Math.ceil(els.current.reduce((sum, el) => sum + (el?.offsetHeight ?? 0), 0) + 2 * GAP_PX)));
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(measure);
    for (const el of els.current) if (el) watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const [refs] = useState(() => ({
    top: (el: HTMLElement | null) => void (els.current[0] = el),
    bottom: (el: HTMLElement | null) => void (els.current[1] = el),
  }));
  return { ...refs, px };
}
