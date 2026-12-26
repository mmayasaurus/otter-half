// The table: my dice, the roll button and the chest. Tap dice to hold them, tap a drawer to choose it; the bar scores.
//
// One rule above all others: a value from a roll of mine is not drawn before the server has accepted that roll. The next
// dice do not depend on what is held, so seeing them early would be cheating. This file therefore reads the `view` prop
// and never `session.view`, and new faces come only from a batch in `playing`.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { OtterAvatar, cx } from '@/core/ui';
import type { OtterMood } from '@/core/ui';
import { DICE_COPY, DiceTray, RollButton } from '@/kits/table-dice-kit';
import { otherSeat } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { TideMark, usePlayEvents } from '@/kits/table-shell-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { useBest } from './best';
import { BothCards, Finished, bestLine } from './BothCards';
import { ALOUD, STATUS, STRIP, TABLE, WHY } from './content';
import { Drawers } from './Drawers';
import { PartnerStrip, STRIP_MS } from './PartnerStrip';
import { FIVE, cardTotal, points } from './points';
import type { Box } from './points';
import { NO_KEEP, after, bestOpen, cardOf, doneOf, heldOf, isFull, keepOf, landsBonus, openBoxes, totalOf } from './rules';
import type { YachtEvent, YachtMove, YachtState } from './rules';
import { chase, throwLine, turnLine } from './story';
import './yacht.css';

type Props = ViewProps<YachtState, YachtMove, YachtEvent>;

/** At normal speed. */
const MS = { slide: 300, shut: 200, bonus: 350, five: 520 };
/** The kit's tumble takes about 820 ms; this only guards against one that never reports back. */
const TUMBLE_LIMIT_MS = 2000;
const WORTH_A_WIGGLE = 25;

/** What I am doing with one throw. It belongs to that throw (`key`) and is never saved. */
interface Mine { key: string; held: boolean[]; chosen: Box | null }
/** A commit being played: the picture so far. */
interface Film { events: YachtEvent[]; frame: YachtState; rolling: boolean }

/** Names one throw of a seat: which turn, which roll, which faces. */
const throwKey = (s: YachtState, seat: Seat): string => `${doneOf(s, seat)}:${s.hands[seat].rolls}:${s.hands[seat].dice.join('')}`;

export function View(p: Props): ReactElement {
  const { view, me, session, names, interactive, proposed } = p;
  const them = otherSeat(me);
  const still = useReducedMotion();
  const pace = p.comfort.speed === 'off' ? 0 : 1 / p.comfort.speed;
  const moving = !still && pace > 0;
  const root = useRef<HTMLDivElement>(null);
  const solo = session.mode === 'solo';
  const best = useBest(session, view, me, p.phase === 'over');
  const [sheet, setSheet] = useState(false);

  // ---- my throw: holds and the drawer I am looking at ------------------------------------------------------------
  const hand = view.hands[me];
  const key = throwKey(view, me);
  const [local, setLocal] = useState<Mine>({ key: '', held: [], chosen: null });
  // Another throw (rolled, undone, played on my other phone, reloaded): the last kept dice are held again.
  const mine: Mine = local.key === key ? local : { key, held: heldOf(hand.kept), chosen: null };
  const { held, chosen } = mine;
  useEffect(() => {
    setLocal((was) => (was.key === key ? was : { key, held: heldOf(hand.kept), chosen: null }));
  }, [key]);
  /** The throw I have asked to roll on from, until that roll is played or refused. */
  const [asked, setAsked] = useState<string | null>(null);

  const settled = interactive && !session.busy && !p.playing;
  const afterProposal = (): void => {
    if (!settled) return;
    setAsked(null); // accepted, refused or held: either way nothing of mine is on its way any more
    if (proposed?.t === 'roll') {
      // The line died under it. A throw is never sent later by itself, where nobody would see it land. Pressing Roll
      // again gives the same dice.
      p.cancel();
    } else if ((proposed?.t === 'score' ? proposed.box : null) !== chosen) {
      // Undo in the bar or a refused score empties the choice; a score waiting for the connection brings it back
      setLocal({ key, held, chosen: proposed?.t === 'score' ? proposed.box : null });
    }
  };
  const latest = useRef(afterProposal);
  latest.current = afterProposal;
  useEffect(() => latest.current(), [settled, proposed, key]);

  // ---- one commit, played ------------------------------------------------------------------------------------------
  const [film, setFilm] = useState<Film | null>(null);
  const live = film && film.events === p.playing ? film : null;
  const landed = useRef<(() => void) | null>(null);
  const [shut, setShut] = useState<{ seat: Seat; box: Box; bonus: boolean } | null>(null);
  const [wiggle, setWiggle] = useState<{ id: string; boxes: Box[] }>({ id: '', boxes: [] });
  /** The dice before the last re-roll, so a full house is announced when it lands and not twice. */
  const [previous, setPrevious] = useState<{ key: string; dice: number[] } | null>(null);
  const [spoken, setSpoken] = useState('');
  const cheered = useRef(false);

  const now = useRef(p.playing);
  now.current = p.playing;
  usePlayEvents(p.playing, p.onPlayed, async (events) => {
    const on = (): boolean => now.current === events; // a skip silences the rest
    const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms * pace));
    let shot: Film = { events, frame: view, rolling: false };
    const show = (patch: Partial<Film>): void => {
      shot = { ...shot, ...patch };
      setFilm(shot);
    };
    const dice = (): Element[] => [...(root.current?.querySelectorAll('[data-tray] [data-slot]') ?? [])];

    for (const e of events) {
      if (!on()) return;
      if (e.t === 'turns' || e.t === 'full') continue;
      const frame = after(shot.frame, e);
      const inTray = e.seat === me || solo;
      if (!inTray) {
        // the strip animates by itself from what changes in the frame
        show({ frame });
        await wait(STRIP_MS[e.t]);
        continue;
      }
      const acting = e.seat === me;
      if (e.t === 'roll') {
        const was = shot.frame.hands[e.seat].dice;
        show({ frame, rolling: true });
        await Promise.race([new Promise<void>((done) => { landed.current = done; }), new Promise<void>((done) => setTimeout(done, TUMBLE_LIMIT_MS))]);
        if (!on()) return;
        show({ rolling: false });
        if (acting) {
          setPrevious({ key: throwKey(frame, me), dice: was });
          const top = bestOpen(frame, me, e.dice);
          setSpoken(ALOUD.bestDrawer(top?.box ?? null, top?.points ?? 0));
          setWiggle({
            id: throwKey(frame, me),
            boxes: moving ? openBoxes(frame, me).filter((b) => points(e.dice, b) >= WORTH_A_WIGGLE && points(was, b) < WORTH_A_WIGGLE) : [],
          });
        }
        if (new Set(e.dice).size === 1) {
          sfx.play('match');
          if (moving) {
            dice().forEach((el, i) => el.animate?.([{ transform: 'none' }, { transform: 'translateY(-14px)' }, { transform: 'none' }], { duration: 240 * pace, delay: i * 60 * pace, easing: 'ease-out' }));
            await wait(MS.five);
          }
        }
        continue;
      }
      // score: the dice go down into their drawer, which shuts
      const drawer = acting && moving ? root.current?.querySelector(`[data-box="${e.box}"]`) : null;
      const slides = drawer ? dice().map((el) => slideInto(el, drawer, MS.slide * pace)) : [];
      await wait(acting ? MS.slide : MS.slide / 2);
      if (!on()) return;
      setShut({ seat: e.seat, box: e.box, bonus: e.bonus === true });
      show({ frame });
      slides.forEach((stop) => stop());
      sfx.play('place', { volume: acting && e.points > 0 ? 0.9 : 0.4 });
      if (acting) {
        haptics.light();
        setSpoken(ALOUD.scored(totalOf(frame, me)));
        if (e.points === 50 && e.box === FIVE && !cheered.current && p.phase !== 'catchup') {
          cheered.current = true;
          celebrate('shells');
        }
        if (e.bonus) {
          sfx.play('success');
          haptics.medium();
          await wait(MS.bonus);
        }
      }
      await wait(MS.shut);
      // back to Roll for whoever plays by keyboard: the button they pressed has just gone to rest
      if (acting && (document.activeElement === document.body || document.activeElement === null)) {
        root.current?.querySelector<HTMLElement>('[data-roll] button')?.focus({ preventScroll: true });
      }
    }
  });

  // ---- what is on show -----------------------------------------------------------------------------------------------
  const frame = live?.frame ?? view;
  const over = p.phase === 'over' && !live;
  const full = isFull(frame, me);
  /** Whose dice lie in the big tray. In a Duel always mine; in practice the Tide borrows it for its turn. */
  const actor = p.playing?.find((e) => e.t !== 'turns')?.seat;
  const seat: Seat = solo && (actor !== undefined ? actor === them : view.pace === 'turns' && session.toMove === them && !isFull(view, them)) ? them : me;
  const mineOnTray = seat === me;
  const shown = frame.hands[seat];
  const rolling = live?.rolling === true && mineOnTray === (actor === me);
  const shaking = session.busy && asked === key && !live;
  const offline = session.mode === 'partner' && !session.online;
  const fresh = live !== null && live.frame.hands[me].dice !== view.hands[me].dice;
  const heldNow = !mineOnTray || fresh ? heldOf(shown.kept) : held;
  const picking = interactive && mineOnTray && hand.rolls > 0 && !shaking;
  const hint = interactive ? p.hint : null;
  const chosenNow = fresh ? null : chosen;
  const dice = shown.rolls > 0 ? shown.dice : null;
  /** While dice are in the air the drawers go on showing what the old ones were worth. */
  const preview = !mineOnTray || over ? null : rolling ? (view.hands[me].rolls > 0 ? view.hands[me].dice : null) : dice;
  const allHeld = mineOnTray && shown.rolls > 0 && shown.rolls < 3 && heldNow.every(Boolean);
  const fiveAlike = preview !== null && !rolling && new Set(preview).size === 1 && cardOf(frame, me)[FIVE] === null;

  const status = ((): string => {
    if (offline && !full) return DICE_COPY.offline;
    if (rolling || shaking) return !mineOnTray ? STATUS.theirTurn(names[them]) : '';
    if (!mineOnTray) return STATUS.theirTurn(names[them]);
    if (full) return STATUS.myCardFull(totalOf(frame, me));
    if (chosenNow !== null && dice) {
      const value = points(dice, chosenNow);
      return value === 0 ? STATUS.chosenZero(chosenNow) : (landsBonus(cardOf(frame, me), chosenNow, value) ? STATUS.chosenBonus : STATUS.chosen)(value, chosenNow);
    }
    if (allHeld) return WHY.allKept;
    const said = dice && throwLine(frame, me, dice, shown.rolls, previous?.key === throwKey(frame, me) ? previous.dice : null);
    if (said) return said.line;
    if (shown.rolls === 3) return STATUS.pick;
    if (shown.rolls === 1 && doneOf(frame, me) === 0) return DICE_COPY.rollCaption;
    return chase(frame, me, names) ?? turnLine(frame, me);
  })();

  const mood: OtterMood = !mineOnTray || rolling || shaking ? 'calm'
    : fiveAlike ? 'excited' : chosenNow !== null && dice ? (points(dice, chosenNow) === 0 ? 'worried' : 'happy') : 'calm';

  // ---- taps ------------------------------------------------------------------------------------------------------------
  /** Changing the button's key lets go of the pause it keeps after a press that led nowhere. */
  const [turnstile, setTurnstile] = useState(0);
  const roll = (): void => {
    if (!interactive || !mineOnTray || hand.rolls === 3 || allHeld) {
      setTurnstile((n) => n + 1);
      return;
    }
    setAsked(key);
    setLocal({ key, held, chosen: null });
    p.propose({ t: 'roll', keep: hand.rolls === 0 ? NO_KEEP : keepOf(held) }, { direct: true });
  };
  const toggle = (i: number): void => setLocal({ key, held: held.map((on, j) => (j === i ? !on : on)), chosen });
  const explainDie = (): void => {
    if (p.phase === 'over' || rolling || shaking) return;
    if (!mineOnTray) p.why(WHY.notYou);
    else if (full) p.why(WHY.cardFull);
    else p.why(hand.rolls === 0 ? WHY.rollFirst : WHY.noRolls);
  };
  const pick = (b: Box): void => {
    const value = cardOf(frame, me)[b];
    if (value !== null && value !== undefined) {
      p.why(WHY.fullOf(value, b));
      return;
    }
    if (live || shaking) return;
    if (!mineOnTray) p.why(WHY.notYou);
    else if (hand.rolls === 0) p.why(WHY.rollFirst);
    else if (interactive && p.legal.some((m) => m.t === 'score' && m.box === b)) {
      sfx.play('tap', { pitch: chosen === b ? 0.9 : 1.1 });
      haptics.tap();
      if (chosen === b) {
        setLocal({ key, held, chosen: null });
        p.cancel();
      } else {
        setLocal({ key, held, chosen: b });
        p.propose({ t: 'score', box: b });
      }
    }
  };

  const cards = <BothCards open={sheet} onClose={() => setSheet(false)} state={frame} me={me} names={names} session={session} />;
  if (over) {
    return (
      <>
        <Finished state={view} me={me} names={names} session={session} best={bestLine(cardTotal(cardOf(view, me)), best.here)} onOpen={() => setSheet(true)} />
        {cards}
      </>
    );
  }
  const mayRoll = mineOnTray && !full && p.phase !== 'catchup' && p.phase !== 'shelved' && !offline;
  return (
    <div
      ref={root} className={cx('flex h-full min-h-0 w-full max-w-[440px] flex-col gap-1 overflow-x-hidden [@media(min-height:740px)]:gap-2 overflow-y-auto overscroll-contain px-4', !moving && 'ty-still')}
      data-yacht={doneOf(frame, me)} data-go={interactive} data-left={openBoxes(frame, me).length} data-theirs={doneOf(frame, them)}
    >
      <PartnerStrip frame={frame} them={them} name={names[them]} tide={solo} best={best.stored} pace={pace} still={still} onOpen={() => setSheet(true)} />
      <div className="ty-room -mt-1 flex-[1_1_0]" aria-hidden="true">
        {!(full && !solo) && <Watching seats={session.seats} me={me} mood={mood} theirs={isFull(frame, them) ? 'sleepy' : 'calm'} />}
      </div>
      {full && !solo ? (
        <div className="flex h-[141px] shrink-0 items-center justify-center gap-4" data-waiting>
          <OtterAvatar look={session.seats[me].otter} size={104} mood="sleepy" />
          <div className="min-w-0">
            <p className="font-display text-xl leading-tight font-bold text-balance">{status}</p>
            <p className="mt-1 text-sm text-ink-2">{STATUS.waiting(names[them], STRIP.left(openBoxes(frame, them).length))}</p>
          </div>
        </div>
      ) : (
        <>
          <div className={cx('ty-tray shrink-0', rolling && shown.rolls === 3 && 'ty-lean')} data-tray={mineOnTray ? 'mine' : 'theirs'} data-rolls={rolling ? shown.rolls - 1 : shown.rolls}>
            <DiceTray
              dice={shown.dice} rollId={`${seat}:${doneOf(frame, seat)}:${shown.rolls}`} rolling={rolling} shaking={shaking}
              held={shown.rolls > 0 ? heldNow : undefined} glow={hint?.t === 'roll' && hand.rolls > 0 ? heldOf(hint.keep) : undefined}
              selectable={shown.dice.map(() => picking && hand.rolls < 3)} label={mineOnTray ? TABLE.tray : TABLE.theirTray(names[them])}
              {...(!mineOnTray && p.comfort.speed !== 'off' ? { speed: 2 as const } : {})}
              onToggle={toggle} onWhy={explainDie} onSettled={() => landed.current?.()}
            />
          </div>
          <div className={cx('ty-roll shrink-0 rounded-card', hint?.t === 'roll' && 'ty-glow')} data-roll>
            <RollButton
              key={turnstile} label={TABLE.roll} {...(mineOnTray && shown.rolls > 0 ? { left: 3 - shown.rolls + (rolling ? 1 : 0) } : {})}
              caption={false} disabled={!mayRoll || allHeld} busy={mayRoll && (shaking || (live !== null && actor === me))} onRoll={roll}
            />
          </div>
          <p className="-my-0.5 min-h-[18px] shrink-0 text-center text-[13px] leading-[18px] font-semibold text-ink-2" data-line>{status}</p>
        </>
      )}
      <Drawers
        frame={frame} me={me} name={names[them]} dice={preview} chosen={chosenNow} shut={shut} wiggle={wiggle} pace={moving ? pace : 0}
        glow={hint?.t === 'score' ? hint.box : fiveAlike && chosenNow === null ? FIVE as Box : null} onPick={pick} onTotal={() => setSheet(true)}
      />
      <p className="sr-only" role="status" aria-live="polite" data-aloud>{spoken}</p>
      {cards}
    </div>
  );
}

/** The two of us, looking over the ledge at the dice. Only a tall phone has room for it (yacht.css). */
function Watching({ seats, me, mood, theirs }: { seats: Props['session']['seats']; me: Seat; mood: OtterMood; theirs: OtterMood }): ReactElement {
  const other = seats[otherSeat(me)];
  return (
    <div className="ty-watch h-full flex-col items-center justify-end pb-2" data-watching={mood}>
      <div className="flex h-[58px] items-start justify-center gap-3 overflow-hidden px-6">
        <OtterAvatar look={seats[me].otter} size={76} mood={mood} className="rotate-3" />
        {other.who === 'tide' ? <TideMark size={52} /> : <OtterAvatar look={other.otter} size={76} mood={theirs} className="-rotate-3" />}
      </div>
      <div className="ty-ledge h-2.5 w-60 rounded-pill" />
    </div>
  );
}

/** One die on its way down into a drawer. Returns how to let go of it. */
function slideInto(die: Element, drawer: Element, ms: number): () => void {
  const [a, b] = [die.getBoundingClientRect(), drawer.getBoundingClientRect()];
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const run = die.animate?.(
    [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.7}px, ${dy * 0.55}px) scale(0.6)`, opacity: 1, offset: 0.6 }, { transform: `translate(${dx}px, ${dy}px) scale(0.2)`, opacity: 0 }],
    { duration: ms, easing: 'ease-in', fill: 'forwards' },
  );
  return () => run?.cancel();
}
