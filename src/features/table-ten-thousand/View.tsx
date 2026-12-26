// The table: track, dice, basket and the roll button. Tap dice to pick them; the shell's bar banks.
//
// One rule above all others: a value from a roll of mine is not drawn before the server has accepted that roll. So this
// file reads the `view` prop and never `session.view`, and new faces come only from a batch in `playing`.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { celebrate, floatText, haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { DICE_COPY, DiceTray, RollButton } from '@/kits/table-dice-kit';
import { otherSeat } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { RaceTrack, usePlayEvents } from '@/kits/table-shell-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { Basket, basketAloud } from './Basket';
import { ACTIONS, BASKET, STATUS, WHY, fmt, plate } from './content';
import { applyEvent, bestPick, canBank, canScore, diceAfter, frameOf, nameOfSet, scoreOf, shortOf, tapPick, whyDie } from './rules';
import type { Frame, ScoredSet, TenEvent, TenMove, TenState } from './rules';
import './table.css';

type Props = ViewProps<TenState, TenMove, TenEvent>;

/** At normal speed. */
const MS = { keep: 250, hot: 350, bust: 600, bank: 450, last: 400 };
/** The kit's tumble takes about 820 ms; this only guards against one that never reports back. */
const TUMBLE_LIMIT_MS = 2000;
const BIG_SET = 1000;
const NOTHING: number[] = [];

/** A commit being played: the picture so far. */
interface Film { events: TenEvent[]; frame: Frame; rolling: boolean; wave: boolean; last: boolean; line: string | null }

export function View(p: Props): ReactElement {
  const { view, me, session, names, interactive } = p;
  const them = otherSeat(me);
  const still = useReducedMotion();
  const pace = p.comfort.speed === 'off' ? 0 : 1 / p.comfort.speed;
  const moving = !still && pace > 0;
  const root = useRef<HTMLDivElement>(null);
  const basket = useRef<HTMLDivElement>(null);
  const art = useRef<SVGSVGElement>(null);

  // ---- my pick -------------------------------------------------------------------------------------------------
  // It belongs to one roll and is never saved: reopening the match starts with an empty one.
  const [picked, setPicked] = useState<{ rollNo: number; keep: number[] }>({ rollNo: -1, keep: NOTHING });
  const mine = view.turn === me && !view.over;
  const pick = mine && view.phase === 'pick' && picked.rollNo === view.rollNo ? picked.keep : NOTHING;
  const setPick = (keep: number[]): void => setPicked({ rollNo: view.rollNo, keep });

  /** The proposal went away because the pick cannot be banked, not because somebody pressed Undo. */
  const selfCancel = useRef(false);
  /** The roll number at my last press of Roll, until that roll is played or refused. */
  const [asked, setAsked] = useState<number | null>(null);

  /** The shell always holds what Bank would do right now. Called for a tap, or once when a roll came back unsent. */
  const offer = (keep: number[]): void => {
    if (canBank(view, keep)) {
      selfCancel.current = false;
      p.propose({ t: 'bank', keep });
    } else {
      selfCancel.current = true;
      p.cancel();
    }
  };

  const settled = interactive && !session.busy && !p.playing;
  const { proposed } = p;
  const afterProposal = (): void => {
    if (!settled) return;
    if (proposed?.t === 'roll' || asked === view.rollNo) {
      // Refused, or held because the line died: a throw is never sent later by itself, where nobody would see it.
      // Rolling again gives the same dice.
      setAsked(null);
      offer(pick);
    } else if (proposed) {
      selfCancel.current = false;
      if (proposed.keep.join() !== pick.join()) setPick(proposed.keep); // a bank held offline
    } else if (pick.length > 0 && !selfCancel.current) setPick(NOTHING); // Undo, or a bank that was refused
  };
  const latest = useRef(afterProposal);
  latest.current = afterProposal;
  useEffect(() => latest.current(), [settled, proposed, view.rollNo]);
  useEffect(() => {
    // the turn went on: nothing is left of the old pick, not even for an Undo that brings the same roll back
    if (view.phase !== 'pick' || !mine) setPicked({ rollNo: -1, keep: NOTHING });
    setAsked((n) => (n !== null && n !== view.rollNo ? null : n));
  }, [view.phase, view.rollNo, mine]);

  // ---- one commit, played --------------------------------------------------------------------------------------
  const [film, setFilm] = useState<Film | null>(null);
  const live = film && film.events === p.playing ? film : null;
  const landed = useRef<(() => void) | null>(null);
  const [cheer, setCheer] = useState<{ id: number; text: string } | null>(null);
  const cheers = useRef(0);
  useEffect(() => {
    if (!cheer) return;
    const timer = setTimeout(() => setCheer(null), 1400);
    return () => clearTimeout(timer);
  }, [cheer]);

  const now = useRef(p.playing);
  now.current = p.playing;
  usePlayEvents(p.playing, p.onPlayed, async (events) => {
    const on = (): boolean => now.current === events; // a skip silences the rest
    const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms * pace));
    let shot: Film = { events, frame: frameOf(view), rolling: false, wave: false, last: false, line: null };
    const show = (patch: Partial<Film>): void => {
      shot = { ...shot, ...patch };
      setFilm(shot);
    };
    const each = (animate: (el: Element, i: number) => void): void => root.current?.querySelectorAll('[data-slot]').forEach(animate);

    for (const e of events) {
      if (!on()) return;
      const acting = e.seat === me;
      const frame = applyEvent(shot.frame, e);
      switch (e.t) {
        case 'keep': {
          show({ frame });
          sfx.play('coin', { volume: 0.4 });
          if (acting) haptics.light();
          const best = e.sets.reduce<ScoredSet | null>((top, set) => (set.points > (top?.points ?? 0) ? set : top), null);
          if (best && best.points >= BIG_SET) {
            setCheer({ id: ++cheers.current, text: plate(nameOfSet(best)) });
            if (p.phase !== 'catchup') celebrate('stars');
          }
          await wait(MS.keep);
          break;
        }
        case 'hot':
          show({ frame, line: STATUS.hot(view.rollNo + 1) });
          sfx.play('levelup', { volume: 0.6 });
          if (moving) each((el, i) => el.animate?.([{ transform: 'none' }, { transform: 'translateY(-12px)' }, { transform: 'none' }], { duration: 200 * pace, delay: i * 30 * pace, easing: 'ease-out' }));
          await wait(MS.hot);
          break;
        case 'roll':
          show({ frame, rolling: true });
          await Promise.race([new Promise<void>((done) => { landed.current = done; }), wait(TUMBLE_LIMIT_MS)]);
          if (on()) show({ rolling: false });
          break;
        case 'bust': {
          show({ frame, wave: true, line: bustLine(e.seat, me, names, e.lost, view.rollNo + 1) });
          sfx.play('splash', { volume: 0.7 });
          if (acting) haptics.medium();
          const kept = shot.frame.locked;
          if (moving) {
            each((el, i) => {
              if (!kept[i]) el.animate?.([0, 3, -3, 1.5, 0].map((deg) => ({ transform: `rotate(${deg}deg)` })), { duration: 320 * pace, easing: 'ease-in-out' });
            });
          }
          await wait(MS.bust);
          break;
        }
        case 'bank':
          show({ frame, line: bankLine(e.seat, me, names, e.points, view.rollNo, session.mode === 'partner') });
          sfx.play('place');
          if (acting) haptics.success();
          if (on() && pace > 0) floatText(`+${fmt(e.points)}`, basket.current, { rise: 150, duration: 900 * pace, className: 'font-display' });
          await wait(MS.bank);
          break;
        case 'last':
          show({ frame, last: true });
          sfx.play('notify', { volume: 0.4 });
          await wait(MS.last);
      }
    }
  });

  // ---- what is on show -----------------------------------------------------------------------------------------
  const frame = live?.frame ?? frameOf(view);
  /** The film is past its throw, so the tray already shows the next roll. */
  const thrown = live !== null && live.frame.dice !== view.dice;
  const shaking = session.busy && asked === view.rollNo && !live;
  // once the film runs, what was picked is locked in its frame
  const inHand = live ? NOTHING : pick;
  const picking = interactive && view.phase === 'pick';
  const ghost = !mine && view.phase === 'pick' && !live ? p.ghost?.keep : undefined;
  const hint = picking ? p.hint : null;
  const score = inHand.length > 0 ? scoreOf(view, inHand) : null;
  const can = useMemo(() => view.dice.map((_, i) => canScore(view, i)), [view]);
  const best = useMemo(() => bestPick(view), [view]);
  const allPicked = best.every((i) => inHand.includes(i));

  const total = frame.pot + (score?.points ?? 0);
  const next = view.over || live || shaking || (view.phase === 'pick' && inHand.length === 0) ? null
    : { dice: diceAfter(view, inHand), all: view.phase === 'pick' && view.locked.every((on, i) => on || inHand.includes(i)) };
  const short = score ? shortOf(view, inHand) ?? 0 : 0;
  const breakdown = short > 0 ? BASKET.needs(short)
    : !score ? BASKET.soFar(frame.pot)
    : frame.pot > 0 ? BASKET.both(frame.pot, score.points)
    : BASKET.sets(score.sets.map(nameOfSet), score.points);
  const offline = session.mode === 'partner' && !session.online;
  const lastTurn = (view.final !== null && !view.over) || live?.last === true;

  // up here because a phone too small for both would lay the shell's own caption over a line under the button
  const status = live?.line ?? (offline && mine ? DICE_COPY.offline : statusLine(p, inHand, short));

  // Only the settled total is read out, and only while somebody is choosing.
  const spoken = useRef('');
  if (!live && !shaking && next) spoken.current = view.phase === 'pick' ? basketAloud(total, next, p.hints) : '';

  // ---- taps ----------------------------------------------------------------------------------------------------
  /** Changing the button's key lets go of the pause it keeps after a press that led nowhere. */
  const [turnstile, setTurnstile] = useState({ key: 0, used: false });
  const choose = (keep: number[]): void => {
    if (turnstile.used) setTurnstile((t) => ({ key: t.key + 1, used: false }));
    setPick(keep);
    offer(keep);
    if (moving && total >= BIG_SET) {
      art.current?.animate?.([{ transform: 'none' }, { transform: 'rotate(2deg)' }, { transform: 'rotate(-1deg)' }, { transform: 'none' }], { duration: 260 * pace, easing: 'ease-out' });
    }
  };
  const roll = (): void => {
    if (!interactive) return;
    if (view.phase === 'pick' && pick.length === 0) {
      setTurnstile((t) => ({ ...t, used: true }));
      p.why(WHY.nothing);
      return;
    }
    setAsked(view.rollNo);
    p.propose({ t: 'roll', keep: [...pick] }, { direct: true });
  };
  const explain = (i: number): void => {
    if (!interactive) {
      if (p.phase === 'waiting' && !mine && !p.playing) p.why(WHY.notYou);
      return;
    }
    const line = whyDie(view, i);
    if (line) p.why(line);
  };

  const holding = (keep: readonly number[] | undefined): boolean[] | undefined => keep && frame.dice.map((_, i) => keep.includes(i));
  const mayRoll = mine && p.phase !== 'catchup' && p.phase !== 'shelved';
  const empty = view.phase === 'pick' && inHand.length === 0;
  return (
    <div
      ref={root} className={cx('flex w-full flex-col gap-1.5 px-4 py-1', still && 'tt-still')}
      data-ten={view.rollNo} data-turn={view.over ? 'over' : view.turn} data-phase={view.phase} data-go={interactive} data-pot={view.pot}
    >
      <div className="flex justify-center">
        <RaceTrack target={view.rules.target} scores={frame.scores} names={names} marks={[view.rules.target / 2]} {...(live ? { previous: view.scores } : {})} />
      </div>
      <div className="flex min-h-10 items-center justify-center gap-2 text-center text-sm leading-5">
        {lastTurn && <span className={cx('shrink-0 rounded-pill bg-accent px-2.5 py-0.5 font-bold text-accent-ink', live?.last && 'tt-unroll')} data-last-turn>{STATUS.lastChip}</span>}
        <p className={cx('min-w-0', lastTurn ? 'text-left' : 'text-balance')} data-line>{status}</p>
      </div>

      <div className="relative">
        <DiceTray
          dice={frame.dice} rollId={view.rollNo + (thrown ? 1 : 0)} rolling={live?.rolling === true}
          shaking={shaking} onSettled={() => landed.current?.()} label={ACTIONS.tray}
          locked={frame.locked} held={holding(inHand)} heldLabel={ACTIONS.picked}
          selectable={can.map((ok) => picking && ok)} glow={can.map((ok, i) => picking && p.hints && ok && !inHand.includes(i))}
          ghostHeld={holding(ghost ?? hint?.keep)}
          onToggle={(i) => choose(tapPick(view, pick, i))} onWhy={explain}
        />
        {cheer && (
          <p key={cheer.id} className="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center" aria-hidden="true">
            <span className="tt-plate rounded-pill border-2 border-shell bg-surface px-4 py-1 font-display text-xl font-bold shadow-pop" data-plate>{cheer.text}</span>
          </p>
        )}
      </div>
      <div className="flex h-11 items-center justify-center">
        {picking && (
          <button
            type="button" className="min-h-11 rounded-control px-4 font-semibold text-primary active:bg-primary-soft"
            onClick={() => {
              sfx.play('tap');
              choose(allPicked ? NOTHING : best);
            }}
          >
            {allPicked ? ACTIONS.clear : ACTIONS.pickAll}
          </button>
        )}
      </div>

      <Basket
        box={basket} art={art} total={total} line={breakdown} short={short > 0} next={next} percent={p.hints}
        wave={live?.wave} hinted={hint?.t === 'bank'} glow={live?.line != null && !live.wave} ms={moving ? (live?.wave ? MS.bust : MS.keep) * pace : 0}
      />
      <p className="sr-only" role="status" aria-live="polite" data-aloud>{spoken.current}</p>

      <div className={cx('rounded-control pt-1', !mayRoll && 'invisible', hint?.t === 'roll' && 'ring-4 ring-primary-soft', mayRoll && empty && !offline && !shaking && !live && '[&_button]:opacity-55')} data-roll>
        <RollButton
          key={turnstile.key} label={empty ? ACTIONS.rollRest : ACTIONS.roll(diceAfter(view, pick), view.phase === 'pick' && diceAfter(view, pick) === 6)}
          disabled={offline || !mayRoll} busy={shaking || live !== null} onRoll={roll}
        />
      </div>
    </div>
  );
}

// ---- the line under the track ----------------------------------------------------------------------------------

const bustLine = (seat: Seat, me: Seat, names: [string, string], lost: number, rollNo: number): string =>
  (seat !== me ? STATUS.theyBust(names[seat], lost) : lost > 0 ? STATUS.bust(lost, rollNo) : STATUS.bustEmpty(rollNo));

const bankLine = (seat: Seat, me: Seat, names: [string, string], points: number, rollNo: number, nudge: boolean): string =>
  (seat === me ? STATUS.banked(points, rollNo, nudge) : STATUS.theyBanked(names[seat], points));

/** The last turn first, then how the previous turn ended, then the turn itself. The bar already says whose go it is. */
function statusLine({ view, me, names, session, lastEvents }: Props, pick: number[], short: number): string {
  const { last } = view;
  if (view.final !== null && !view.over) {
    return view.final === me ? STATUS.lastTheirs(names[otherSeat(me)], view.rules.target) : STATUS.lastMine(view.scores[view.final]);
  }
  if (view.phase !== 'pick') {
    if (!last) return view.turn === me ? STATUS.mine : STATUS.theirs(names[view.turn]);
    return last.t === 'bust' ? bustLine(last.seat, me, names, last.points, view.rollNo) : bankLine(last.seat, me, names, last.points, view.rollNo, session.mode === 'partner' && !view.over);
  }
  if (view.turn !== me) return STATUS.midTurn(names[view.turn], view.pot);
  if (pick.length === 0) return lastEvents?.some((e) => e.t === 'hot') ? STATUS.hot(view.rollNo) : STATUS.picking;
  return short > 0 ? STATUS.notYet : STATUS.chosen(diceAfter(view, pick), diceAfter(view, pick) === 6);
}
