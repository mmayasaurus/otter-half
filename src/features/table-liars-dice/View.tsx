// The table: my dice, your cup, and what has been said. The shell around it owns turns, undo and results.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement, type ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { DiceTray } from '@/kits/table-dice-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { TideMark, type ViewProps } from '@/kits/table-shell-kit';
import { TABLE_TALK, TEXT, some } from './content';
import { BidBubble } from './parts/BidBubble';
import { BidPicker, LadderPeek } from './parts/BidPicker';
import { Cup, Feather } from './parts/Cup';
import { LiftButton } from './parts/LiftButton';
import { TrayMarks, type Mark } from './parts/Marks';
import { RecapCard, verdictOf } from './parts/RecapCard';
import { current, helps, ladder, onTable } from './rules';
import type { LiarEvent, LiarMove, LiarState } from './rules';
import { talkFor } from './talk';
import { useReveal, type Push } from './useReveal';
import './cups.css';

export type Props = ViewProps<LiarState, LiarMove, LiarEvent>;
/** Sizes in px. The small set fits 360 × 640, the other one everything from 388 × 760. */
const SMALL = { theirs: 36, mine: 56, cup: 48, bigCup: 84 };
const ROOMY = { theirs: 44, mine: 62, cup: 60, bigCup: 112 };
const ROOM = '(min-width: 388px) and (min-height: 760px)';
const watchRoom = (changed: () => void): (() => void) => {
  const list = matchMedia(ROOM);
  list.addEventListener('change', changed);
  return () => list.removeEventListener('change', changed);
};
const hasRoom = (): boolean => matchMedia(ROOM).matches;
const ARMED_MS = 3000;
const ROCK_MS = 480;
/** Between my dice coming to rest and the bid that was already waiting. */
const HUSH_MS = 250;

/** A new match, or the other person at a shared phone, starts with a clean table. */
export function View(p: Props): ReactElement {
  return <Table key={`${p.session.matchId}${p.session.fair.words.join()}${p.me}`} {...p} />;
}

function Table(p: Props): ReactElement {
  const { view, me, session, interactive, phase, playing, propose, proposed, why, hint, comfort } = p;
  const { seats } = session;
  const other = otherSeat(me);
  const px = useSyncExternalStore(watchRoom, hasRoom) ? ROOMY : SMALL;
  const still = useReducedMotion() || comfort.speed === 'off';
  const pace = comfort.speed === 'off' ? 1 : 1 / comfort.speed;
  const solo = session.mode === 'solo';

  // ---- the gate: my new dice stay under my cup until I shake --------------------------------------------------
  const [shakenRound, setShaken] = useState<number | null>(null);
  const [shake, setShake] = useState<'rock' | 'tumble' | 'hush' | null>(null);
  const gated = !view.over && phase !== 'over' && phase !== 'shelved' && shakenRound !== view.round && !view.bids.some((b) => b.s === me);
  const waitingBid = view.bids.length > 0;
  useEffect(() => {
    if (shake !== 'rock' && shake !== 'hush') return;
    const timer = setTimeout(() => {
      if (shake === 'hush' && waitingBid) sfx.play('pop');
      setShake(shake === 'rock' ? 'tumble' : null);
    }, shake === 'rock' ? ROCK_MS * pace : HUSH_MS);
    return () => clearTimeout(timer);
  }, [shake, pace, waitingBid]);
  const shakeNow = (): void => {
    if (phase === 'catchup') return;
    if (!still) sfx.play('slide', { volume: 0.5 });
    haptics.light();
    setShaken(view.round);
    setShake(still ? 'tumble' : 'rock');
  };

  // ---- the commit being shown -----------------------------------------------------------------------------------
  const trays = useRef<[HTMLDivElement | null, HTMLDivElement | null]>([null, null]);
  const push = useCallback<Push>((seat, die, frames, ms, stay) => {
    const el = trays.current[seat]?.querySelector<HTMLElement>(`[data-slot="${die}"]`);
    el?.animate?.(frames, { duration: ms, easing: 'ease-out', ...(stay ? { fill: 'forwards' as const } : {}) });
  }, []);
  const [armed, setArmed] = useState(false);
  const lifting = useRef(false);
  const onLift = useCallback(() => {
    lifting.current = false;
    setArmed(false);
    setShake(null);
  }, []);
  const scene = useReveal({ view, me, playing, onPlayed: p.onPlayed, speed: comfort.speed, quiet: gated || shake !== null, onLift, push });
  const reveal = scene?.reveal ?? null;

  // ---- arming -----------------------------------------------------------------------------------------------------
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), ARMED_MS);
    return () => clearTimeout(timer);
  }, [armed]);
  useEffect(() => {
    if (!interactive || playing) setArmed(false);
  }, [interactive, playing]);
  useEffect(() => {
    if (interactive) lifting.current = false; // it was refused, or is waiting for a connection
  }, [interactive]);
  const lift = (): void => {
    if (!armed && comfort.confirm !== 'never') {
      sfx.play('tick');
      haptics.tap();
      setArmed(true);
      return;
    }
    setArmed(false);
    lifting.current = true;
    propose({ t: 'lift' }, { direct: true });
  };

  // ---- the bid I am building: the shell keeps it, this only draws it ---------------------------------------------
  const pick = proposed?.t === 'bid' ? proposed : null;
  const [line, setLine] = useState<string | null>(null);
  const building = pick !== null;
  useEffect(() => {
    if (!building) setLine(null);
  }, [building]);
  const bidOn = (m: LiarMove): void => {
    setArmed(false);
    propose(m);
  };

  // ---- focus --------------------------------------------------------------------------------------------------------
  const firstFace = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const table = useRef<HTMLDivElement>(null);
  const wasShaking = useRef(false);
  const revealed = useRef(false);
  /** Only when nothing else on the screen has it. */
  const focus = (el: HTMLElement | null): void => {
    const at = document.activeElement;
    if (!at || at === document.body || !at.isConnected || table.current?.contains(at) || at.contains(table.current)) el?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (shake) wasShaking.current = true;
    else if (wasShaking.current) {
      wasShaking.current = false;
      focus(firstFace.current);
    }
  }, [shake]);
  useEffect(() => {
    if (reveal) revealed.current = true;
    else if (revealed.current) {
      revealed.current = false;
      focus(heading.current);
    }
  }, [reveal]);

  // ---- what to draw ------------------------------------------------------------------------------------------------
  const seed = `${session.matchId}${session.fair.words.join()}`;
  const talk = useMemo(() => talkFor(`${seed}${view.round}`), [seed, view.round]);
  const bids = scene?.bid ? [...view.bids, scene.bid] : view.bids;
  const cur = current({ bids });
  const { last } = view;
  const recap = !scene && last !== null && (view.over !== null || gated);

  if (recap) {
    return (
      <Frame table={table} still={still} center>
        <RecapCard
          reveal={last} wilds={view.wilds} seats={seats} me={me} heading={heading} out={view.over ? otherSeat(view.over.winner) : null}
        >
          {gated && <Button size="lg" block onClick={shakeNow} data-shake>{TEXT.shake}</Button>}
        </RecapCard>
      </Frame>
    );
  }

  const covered = (gated && !scene) || shake === 'rock';
  const trembling = !still && (armed || (lifting.current && session.busy && !scene));
  const open = scene !== null && reveal !== null && scene.stage !== 'lift';
  const theirDice = open ? reveal.cups[other] : view.cups[other];
  const myDice = view.cups[me];
  const counted = scene?.counted ?? [];
  const marks = (seat: Seat, dice: readonly number[]): Mark[] =>
    dice.map((_, i) => {
      const hop = counted.find((h) => h.seat === seat && h.i === i);
      return hop && (hop.wild ? 'wild' : 'match');
    });
  const glow = (seat: Seat, dice: readonly number[]): boolean[] | undefined =>
    reveal ? dice.map((_, i) => counted.some((h) => h.seat === seat && h.i === i))
    : seat === me && pick ? dice.map((d) => helps(d, pick.f, view.wilds)) : undefined;
  const quietShake = shake !== null ? TEXT.shaking : gated ? TEXT.shakeFirst : undefined;
  const myGo = view.turn === me && !view.over;
  const prompt: ReactNode = hint ? (
    <span className="inline-flex items-center gap-1.5 font-semibold text-ink" data-hint>
      <TideMark size={18} />{TEXT.tide} {hint.t === 'bid' ? `bid ${some(hint.q, hint.f)}` : 'lift the cups'}.
    </span>
  ) : cur && cur.s !== me && myGo && !scene ? TEXT.reply : undefined;
  const verdict = scene && reveal && (scene.stage === 'verdict' || scene.stage === 'leave') ? verdictOf(reveal) : null;

  let lower: ReactNode;
  if (reveal && scene) {
    lower = (
      <div className="flex flex-col items-center gap-1 text-center" data-stage={scene.stage}>
        <p className="font-display text-lg leading-tight font-semibold">{TEXT.liftedBy(seats[reveal.caller].isMe ? null : seats[reveal.caller].name)}</p>
        <div className="flex h-16 items-center justify-center" aria-hidden="true">
          {(scene.stage === 'count' && counted.length === 0) || (verdict && reveal.count === 0) ? <Feather />
          : counted.length > 0 ? <span key={counted.length} className="ld-count font-display text-6xl leading-none font-bold tabular-nums" data-count>{counted.length}</span> : null}
        </div>
        <p className="min-h-10 leading-tight">{verdict && <span className="ld-in inline-block"><b>{verdict.line}</b> <span className="text-ink-2">{verdict.flourish}</span></span>}</p>
      </div>
    );
  } else if (covered) {
    lower = <Button size="lg" onClick={shakeNow} disabled={shake !== null} className="min-w-48" data-shake>{TEXT.shake}</Button>;
  } else if (interactive && shake !== 'tumble') {
    const next = ladder(cur, view.wilds, onTable(view))[0];
    const lowest = next && cur && (
      <button
        key="low" type="button" onClick={() => {
          sfx.play('tick', { volume: 0.3 });
          bidOn(next);
        }}
        className="flex min-h-12 min-w-0 flex-1 touch-manipulation items-center justify-center rounded-control border-2 border-line bg-surface px-2 py-1 leading-tight font-bold active:scale-[0.98]"
      >
        {TEXT.lowest}
      </button>
    );
    const liftIt = cur && <LiftButton key="lift" armed={armed} onTap={lift} big={!next} />;
    lower = !next ? (
      <div className="flex flex-col items-center gap-3 text-center"><p className="font-display text-lg leading-tight">{TEXT.top}</p>{liftIt}</div>
    ) : (
      <div className="flex w-full flex-col items-center gap-2.5">
        <BidPicker view={view} pick={pick} onPick={bidOn} onWhy={why} firstFace={firstFace} />
        <div className="flex min-h-12 w-full max-w-[24rem] items-stretch justify-center gap-2">
          {pick && !solo ? (
            <div role="group" aria-label={TEXT.talk} className="grid w-full grid-cols-3 gap-2" data-talk>
              {talk.map((text) => (
                <button
                  key={text} type="button" aria-pressed={line === text}
                  className={cx('min-h-12 touch-manipulation rounded-control border-2 px-1.5 py-1 text-xs leading-tight font-semibold break-words', line === text ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink-2')}
                  onClick={() => {
                    const chosen = line === text ? null : text;
                    sfx.play('tap');
                    setLine(chosen);
                    propose(pick, { note: chosen ?? '' });
                  }}
                >
                  {text}
                </button>
              ))}
            </div>
          ) : cur ? (comfort.leftHanded ? [liftIt, lowest] : [lowest, liftIt])
          : <p className="self-center text-center text-sm text-ink-2">{TEXT.start}</p>}
        </div>
      </div>
    );
  } else if (!myGo && phase !== 'over' && shake === null) {
    const name = seats[view.turn].name;
    lower = (
      <div className="flex items-center justify-center gap-1" data-waiting>
        <p className="text-center text-ink-2">{(cur ? TEXT.waiting : TEXT.waitingOpen)(name)}</p><LadderPeek view={{ ...view, bids }} />
      </div>
    );
  } else if (lifting.current) lower = <p className="text-ink-2">{TEXT.lifting}</p>;

  return (
    <Frame table={table} still={still}>
      <div className="flex w-full max-w-[24rem] items-end justify-center gap-2" data-theirs>
        <Cup size={px.cup} pose={open || scene?.stage === 'lift' && reveal ? 'up' : 'down'} tremble={trembling} />
        <div className="min-w-0">
          <p className="truncate pb-1 text-xs leading-4 font-semibold text-ink-2">{TEXT.theirCup(seats[other].name)}</p>
          <div
            ref={(el) => {
              trays.current[other] = el;
            }}
            className={cx('relative', trembling && 'ld-tremble')} style={{ height: px.theirs }}
          >
            <DiceTray
              key={`${seed}${view.round}t`} dice={theirDice} size={px.theirs} glow={glow(other, theirDice)} speed={comfort.speed}
              label={open ? TEXT.shownDice(TEXT.theirCup(seats[other].name), theirDice) : TEXT.hiddenDice(seats[other].name, theirDice.length)}
            />
            {open && <TrayMarks marks={marks(other, theirDice)} size={px.theirs} />}
          </div>
        </div>
      </div>

      <div className="flex w-full flex-col items-center gap-1">
        <BidBubble
          bids={bids} seats={seats} line={prompt} empty={myGo ? TEXT.opening : TEXT.waitingOpen(seats[view.turn].name)} {...(quietShake ? { quiet: quietShake } : {})}
          mood={verdict && reveal ? (reveal.right ? 'worried' : 'excited') : 'calm'}
        />
        <p className="text-xs leading-4 text-ink-2" data-table-line>{TEXT.onTable(onTable(view), view.wilds)}</p>
      </div>

      {covered ? (
        <div className="grid w-full place-items-center" style={{ height: Math.max(px.mine + 12, px.bigCup - 10) }} role="img" aria-label={TEXT.myHidden}>
          <Cup size={px.bigCup} pose={shake === 'rock' ? 'rocking' : 'down'} />
        </div>
      ) : (
        <div
          ref={(el) => {
            trays.current[me] = el;
          }}
          className={cx('relative w-full', trembling && 'ld-tremble')} style={{ height: px.mine + 12 }} data-mine
        >
          <DiceTray
            key={`${seed}${view.round}m`} dice={myDice} size={px.mine} rolling={shake === 'tumble'} rollId={view.round} glow={glow(me, myDice)} speed={comfort.speed}
            label={shake === 'tumble' ? TEXT.shaking : TEXT.myDice(myDice)} onSettled={() => setShake((s) => (s === 'tumble' ? 'hush' : s))}
          />
          {reveal && <TrayMarks marks={marks(me, myDice)} size={px.mine} />}
        </div>
      )}

      <div className="flex min-h-[10.5rem] w-full items-center justify-center">{lower}</div>
    </Frame>
  );
}

/** Everything fits at 360 × 640; with very large text the table scrolls inside its own frame. */
function Frame({ children, table, still, center = false }: { children: ReactNode; table: { current: HTMLDivElement | null }; still: boolean; center?: boolean }): ReactElement {
  return (
    <div ref={table} data-ld-still={still || undefined} className="h-full w-full overflow-x-hidden overflow-y-auto" data-liars-table>
      <div className={cx('flex min-h-full w-full flex-col items-center gap-2 px-4 py-2', center ? 'justify-center' : 'justify-evenly')}>{children}</div>
    </div>
  );
}
