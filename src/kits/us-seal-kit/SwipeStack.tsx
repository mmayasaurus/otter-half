// A pile of cards to say yes, no or later to: by swipe, by button or by keyboard (spec 4.5).
import { useEffect, useMemo, useRef, useState, type JSX, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Heart, Hourglass, Undo2, X } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { Button, EmptyState, OtterAvatar, cx } from '@/core/ui';
import { SWIPE_COPY, fill } from './copy';
import { juice } from './fx';
import { usePeople } from './people';
import { FLY_MS, REST_MS, pile, pruneVoted, stampFor, swipeVote, tilt, type Voted } from './swipe-logic';
import type { Vote } from './types';
import { useTimeline } from './use-timeline';
import './seal.css';

export interface SwipeStackProps<T> {
  cards: T[];
  keyOf(c: T): string;
  renderCard(c: T): ReactNode;
  onVote(c: T, v: Vote): void;
  /** the last card has flown off: every card had a yes or a no. Not called when the vote is undone at once. */
  onEmpty?(): void;
  onUndo?(c: T): void;
  /** default true */
  allowLater?: boolean;
  labels?: { yes?: string; no?: string; later?: string };
  /** a card's short spoken name for screen readers; default keyOf */
  describe?(c: T): string;
  emptyState?: ReactNode;
}

interface Leaving<T> { card: T; key: string; vote: Vote; dx: number; dy: number; id: number }
interface Drag { id: number; x: number; y: number; dx: number; dy: number; held: boolean; trail: { x: number; t: number }[] }

export function SwipeStack<T>(p: SwipeStackProps<T>): JSX.Element {
  const { cards, keyOf, renderCard, allowLater = true } = p;
  const { me } = usePeople();
  const still = useReducedMotion();
  const play = useTimeline();
  const [voted, setVoted] = useState<Voted[]>([]);
  const [undone, setUndone] = useState<{ card: T; key: string } | null>(null);
  const [last, setLast] = useState<{ card: T; key: string } | null>(null);
  const [decided, setDecided] = useState<ReadonlySet<string>>(new Set());
  const [votes, setVotes] = useState(0);
  const [leaving, setLeaving] = useState<Leaving<T>[]>([]);
  const [drag, setDrag] = useState<{ dx: number; dy: number } | null>(null);
  const [said, setSaid] = useState('');
  const [again, setAgain] = useState(false);
  const pointer = useRef<Drag | null>(null);
  const resting = useRef(false);
  const turn = useRef(0); // counts votes and undos, so that only the latest one can end the pile

  const keys = useMemo(() => cards.map(keyOf), [cards, keyOf]);
  const byKey = useMemo(() => {
    const map = new Map<string, T>(keys.map((k, i) => [k, cards[i] as T]));
    if (undone && !map.has(undone.key)) map.set(undone.key, undone.card);
    return map;
  }, [keys, cards, undone]);
  const order = pile(keys, voted, undone?.key ?? null);
  const topKey = order[0];
  const top = topKey === undefined ? undefined : byKey.get(topKey);
  const left = useRef(order);
  useEffect(() => {
    left.current = order;
  });

  useEffect(() => {
    setVoted((v) => {
      const next = pruneVoted(v, keys);
      return next.length === v.length ? v : next;
    });
  }, [keys]);

  const nameOf = (c: T): string => p.describe?.(c) ?? keyOf(c);
  const labels = {
    yes: p.labels?.yes ?? SWIPE_COPY.yes, no: p.labels?.no ?? SWIPE_COPY.no, later: p.labels?.later ?? SWIPE_COPY.later,
  };

  const vote = (v: Vote, from = { dx: 0, dy: 0 }): void => {
    if (top === undefined || topKey === undefined || (v === 'later' && !allowLater)) return;
    const card = top;
    const key = topKey;
    const next = order[1];
    const lone = next === undefined && v === 'later'; // it comes straight back: there is nothing to put it behind
    const mine = ++turn.current;
    resting.current = true;
    const fx = juice(false);
    fx.touch('tap');
    if (v === 'yes') fx.sound('pop', { pitch: 1.2 });
    else fx.sound(v === 'no' ? 'slide' : 'whoosh');
    pointer.current = null;
    setDrag(null);
    const id = votes + 1;
    setVotes(id);
    setLeaving((l) => [...l, { card, key, vote: v, ...from, id }]);
    // Undo puts a card back on top although the list may not hold it there: remember the list's own neighbour.
    const at = keys.indexOf(key);
    setVoted((list) => [...list.filter((x) => x.key !== key), { key, next: at < 0 ? next : keys[at + 1], vote: v }]);
    setUndone(null);
    setLast({ card, key });
    setAgain(lone);
    setDecided((d) => new Set(d).add(key));
    const name = nameOf(card);
    const after = next === undefined ? undefined : byKey.get(next);
    setSaid(lone ? fill(SWIPE_COPY.onlyOne, { name })
      : `${fill(SWIPE_COPY.voted[v], { name })} ${after === undefined ? SWIPE_COPY.last : fill(SWIPE_COPY.next, { name: nameOf(after) })}`);
    p.onVote(card, v);
    play([
      { at: FLY_MS, run: () => setLeaving((l) => l.filter((x) => x.id !== id)) },
      { at: REST_MS, run: () => { if (turn.current === mine) resting.current = false; } },
      ...(next === undefined ? [{ at: FLY_MS, always: true, run: () => {
        // By now the feature has taken the card out of its list, or left it there: the pile itself says if it is over.
        if (turn.current === mine && left.current.every((k) => k === key && v !== 'later')) p.onEmpty?.();
      } }] : []),
    ]);
  };
  /** Buttons and keys. A swipe is slow and deliberate enough not to need the rest. */
  const press = (v: Vote): void => {
    if (!resting.current) vote(v);
  };
  const undo = (): void => {
    if (!last || !p.onUndo) return;
    turn.current += 1;
    resting.current = false;
    setAgain(false);
    juice(false).touch('tap');
    setVoted((list) => list.filter((x) => x.key !== last.key));
    setLeaving((l) => l.filter((x) => x.key !== last.key));
    setDecided((d) => new Set([...d].filter((k) => k !== last.key)));
    setUndone(last);
    setLast(null);
    setSaid(fill(SWIPE_COPY.undone, { name: nameOf(last.card) }));
    p.onUndo(last.card);
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
    const v: Vote | undefined = e.key === 'ArrowRight' ? 'yes' : e.key === 'ArrowLeft' ? 'no' : e.key === 'ArrowUp' && allowLater ? 'later' : undefined;
    if (v) {
      e.preventDefault();
      if (!e.repeat) press(v);
    } else if (e.key === 'Backspace' && p.onUndo) {
      e.preventDefault();
      undo();
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (pointer.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, held: false, trail: [{ x: e.clientX, t: e.timeStamp }] };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const d = pointer.current;
    if (!d || d.id !== e.pointerId) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    // Until it has moved a little it may still be a tap on something inside the card.
    if (!d.held && Math.hypot(d.dx, d.dy) < 6) return;
    if (!d.held) {
      d.held = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    d.trail = [...d.trail.filter((s) => e.timeStamp - s.t <= 90), { x: e.clientX, t: e.timeStamp }];
    setDrag({ dx: d.dx, dy: d.dy });
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>): void => {
    const d = pointer.current;
    if (!d || d.id !== e.pointerId) return;
    pointer.current = null;
    const first = d.trail[0];
    const span = first ? e.timeStamp - first.t : 0;
    const v = d.held ? swipeVote({ dx: d.dx, dy: d.dy, vx: first && span > 0 ? (e.clientX - first.x) / span : 0 }, allowLater) : null;
    if (v) vote(v, { dx: d.dx, dy: d.dy });
    else setDrag(null);
  };
  const onPointerCancel = (): void => {
    pointer.current = null;
    setDrag(null);
  };

  const finished = [...decided].filter((k) => !order.includes(k)).length;
  // A lone "later" card stays out of sight until its own copy has flown off.
  const shown = order.slice(0, 3).filter((k, i) => i > 0 || !leaving.some((l) => l.key === k));
  const position = top === undefined ? '' : fill(SWIPE_COPY.position, { n: String(finished + 1), total: String(finished + order.length), name: nameOf(top) });
  const undoButton = p.onUndo && (
    <Button variant="ghost" size="sm" icon={Undo2} disabled={!last} onClick={undo}>{SWIPE_COPY.undo}</Button>
  );

  return (
    <div className="flex flex-col items-center gap-3" onKeyDown={onKeyDown} data-still={still ? '' : undefined}>
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
      <div role="group" aria-label={position || SWIPE_COPY.empty} tabIndex={0}
        className="relative mb-4 w-full max-w-[340px] rounded-card outline-offset-4">
        {/* One grid cell for the whole pile: 3 to 4 as long as the text fits, taller when someone reads in large type. */}
        <div className="grid w-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(min-content,1fr)]" style={{ aspectRatio: '3 / 4' }}>
          {order.length === 0 && leaving.length === 0 && (
            <div className="sk-fade flex items-center justify-center [grid-area:1/1]">
              {p.emptyState ?? <EmptyState icon={<OtterAvatar look={me.otter} size={88} mood="happy" />} title={SWIPE_COPY.empty} />}
            </div>
          )}
          {[...shown].reverse().map((key) => {
            const depth = shown.indexOf(key);
            const card = byKey.get(key);
            if (card === undefined) return null;
            const isTop = depth === 0;
            const moved = isTop ? drag : null;
            const transform = moved ? `translate(${moved.dx}px, ${moved.dy}px) rotate(${still ? 0 : tilt(moved.dx)}deg)`
              : `translateY(${depth * 8}px) scale(${1 - depth * 0.06})`;
            return (
              <div key={key} inert={!isTop} aria-hidden={!isTop || undefined} data-swipe-card={isTop ? 'top' : 'below'}
                className={cx('relative min-w-0 overflow-hidden rounded-card border border-line bg-surface shadow-card select-none [grid-area:1/1]',
                  isTop && 'cursor-grab', again && 'sk-fade')}
                style={{
                  transform, transformOrigin: '50% 100%', touchAction: !isTop ? undefined : allowLater ? 'none' : 'pan-y',
                  transition: moved || still ? 'none' : 'transform 260ms cubic-bezier(0.3, 1.4, 0.5, 1)',
                }}
                {...(isTop ? { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } : {})}>
                {renderCard(card)}
                {moved && <Stamp {...(stampFor(moved.dx, moved.dy, allowLater) ?? { vote: 'yes', opacity: 0 })} />}
              </div>
            );
          })}
          {leaving.map((l) => <FlyingCard key={`${l.key}:${l.id}`} leaving={l} still={still}>{renderCard(l.card)}</FlyingCard>)}
        </div>
      </div>

      {top !== undefined ? (
        <>
          {(undoButton || votes < 3 || again) && (
            <div className="flex min-h-11 flex-wrap items-center justify-center gap-x-2 text-center text-sm text-ink-2">
              {again ? <span>{SWIPE_COPY.again}</span> : votes < 3 && <span>{SWIPE_COPY.hint}</span>}
              {last && undoButton}
            </div>
          )}
          <div className="flex w-full max-w-[340px] items-start justify-center gap-[8px]">
            <VoteButton label={labels.no} tone="no" onClick={() => press('no')}><X size={26} strokeWidth={3} aria-hidden="true" /></VoteButton>
            {allowLater && <VoteButton label={labels.later} tone="later" onClick={() => press('later')}><Hourglass size={20} strokeWidth={2.4} aria-hidden="true" /></VoteButton>}
            <VoteButton label={labels.yes} tone="yes" onClick={() => press('yes')}><Heart size={26} fill="currentColor" aria-hidden="true" /></VoteButton>
          </div>
        </>
      ) : last && undoButton}
    </div>
  );
}

// In px: the icons do not grow with the text, and three buttons have to stay side by side when it doubles.
const BUTTON_TONE = {
  yes: 'size-[56px] bg-good text-good-ink', no: 'size-[56px] bg-surface text-ink border-2 border-line-strong',
  later: 'size-[48px] my-[4px] bg-warn-soft text-warn',
} as const;

function VoteButton({ label, tone, onClick, children }: { label: string; tone: Vote; onClick(): void; children: ReactNode }): JSX.Element {
  return (
    <button type="button" onClick={onClick} data-vote={tone}
      className="group flex max-w-[104px] min-w-0 flex-1 flex-col items-center gap-1 text-sm font-semibold text-ink-2 [touch-action:manipulation]">
      <span className={cx('flex items-center justify-center rounded-pill shadow-card transition-transform duration-150 group-active:scale-90', BUTTON_TONE[tone])}>{children}</span>
      <span className="w-full text-center leading-tight text-balance break-words hyphens-auto">{label}</span>
    </button>
  );
}

const STAMP = {
  yes: { icon: Heart, className: 'left-4 -rotate-12 border-good text-good' },
  no: { icon: X, className: 'right-4 rotate-12 border-ink-3 text-ink-3' },
  later: { icon: Hourglass, className: 'left-1/2 -translate-x-1/2 border-warn text-warn' },
} as const;

function Stamp({ vote, opacity }: { vote: Vote; opacity: number }): JSX.Element {
  const { icon: Icon, className } = STAMP[vote];
  return (
    <span aria-hidden="true" className={cx('pointer-events-none absolute top-4 flex size-20 items-center justify-center rounded-pill border-4 bg-surface', className)} style={{ opacity }}>
      <Icon size={42} strokeWidth={3} fill={vote === 'yes' ? 'currentColor' : 'none'} />
    </span>
  );
}

/** The card that was just voted on, on its way out. It starts where the finger left it. */
function FlyingCard<T>({ leaving, still, children }: { leaving: Leaving<T>; still: boolean; children: ReactNode }): JSX.Element {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setGone(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const { vote, dx, dy } = leaving;
  const from = `translate(${dx}px, ${dy}px) rotate(${still ? 0 : tilt(dx)}deg)`;
  const to = still ? from : vote === 'later' ? `translate(${dx}px, -130%) rotate(0deg)` : `translate(${vote === 'yes' ? 130 : -130}%, ${dy + 20}px) rotate(${vote === 'yes' ? 14 : -14}deg)`;
  return (
    <div aria-hidden="true" inert className="pointer-events-none relative z-10 min-w-0 overflow-hidden [grid-area:1/1] rounded-card border border-line bg-surface shadow-card"
      style={{
        transform: gone ? to : from, transformOrigin: '50% 100%', opacity: gone ? 0 : 1,
        transition: still ? `opacity ${FLY_MS}ms linear` : `transform ${FLY_MS}ms ease-in, opacity ${FLY_MS}ms ease-in ${FLY_MS / 3}ms`,
      }}>
      {children}
      <Stamp vote={vote} opacity={1} />
    </div>
  );
}
