// One goal on today's tide. Tap to tick, hold for the tiny version, swipe left for "not today"; every gesture is
// also in the row's menu. The gesture rules themselves are in logic/gesture.ts.
import { useEffect, useId, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode, Ref } from 'react';
import { animate, motion, useMotionValue } from 'motion/react';
import { Check, EllipsisVertical, Play, Waves } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Badge, IconButton, Menu, cx } from '@/core/ui';
import type { MenuProps } from '@/core/ui';
import { GESTURE, canHold, gestureEnd, gestureMove, gestureStart, rowOffset } from '../logic/gesture';
import type { GestureState } from '../logic/gesture';
import { asSentence } from '../logic/schedule';
import './forage.css';

export interface GoalRowProps {
  title: string;
  icon: string;
  /** the quiet line under the title */
  sub?: string;
  /** the line is about my partner */
  subOurs?: boolean;
  /** "not done yet today", "done", "2 of 3": the spoken half of the row's name */
  state: string;
  done: boolean;
  tiny?: boolean;
  /** the exercise a tap opens instead of ticking */
  launch?: string;
  /** a goal of both partners */
  ours?: boolean;
  pending?: boolean;
  /** scroll to it and pulse once */
  spotlight?: boolean;
  menu: MenuProps['items'];
  /** `at`: when the finger did it, on the clock of `performance.now()` */
  onTap(openMenu: () => void, at: number): void;
  /** long press; missing = a hold does nothing */
  onHold?(): void;
  /** swipe left; missing = the row only leans */
  onAside?(): void;
  /** something small before the menu button (the rolled-up ribbon) */
  extra?: ReactNode;
  children?: ReactNode;
  ref?: Ref<HTMLLIElement>;
}

/** The browser sends a click after a swipe or a long press; it is not a tap. */
const GHOST_CLICK_MS = 700;

export function GoalRow({ title, icon, sub, subOurs, state, done, tiny, launch, ours, pending, spotlight, menu, onTap, onHold, onAside, extra, children, ref }: GoalRowProps): ReactNode {
  const reduced = useReducedMotion();
  const [holding, setHolding] = useState(false);
  const [pressed, setPressed] = useState(false);
  const x = useMotionValue(0);
  const gesture = useRef<GestureState | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const notATap = useRef(-Infinity);
  const box = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLSpanElement>(null);
  const facts = useId();
  // The name says which goal and how it stands; everything else a row shows is read after it.
  const aside = [sub !== state && sub, ours && 'A goal of ours', launch && !done && `Opens ${launch}`].filter((part) => typeof part === 'string').map(asSentence).join(' ');

  const stopHold = (): void => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setHolding(false);
    setPressed(false);
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (!spotlight || !box.current) return;
    box.current.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    const glow = box.current.animate(
      [{ backgroundColor: 'transparent' }, { backgroundColor: 'var(--oh-cove-soft)', offset: 0.3 }, { backgroundColor: 'transparent' }], { duration: 1800, delay: 250 },
    );
    return () => glow.cancel();
  }, [spotlight, reduced]);

  const down = (e: ReactPointerEvent<HTMLButtonElement>): void => {
    if (!e.isPrimary || e.button !== 0 || pending) return;
    gesture.current = gestureStart(e.clientX, e.clientY, e.timeStamp);
    setPressed(true);
    if (!onHold) return;
    setHolding(true);
    timers.current = [
      setTimeout(() => sfx.tone(320, 0.24, { slideTo: 620, volume: 0.12 }), 200),
      setTimeout(() => {
        const g = gesture.current;
        stopHold();
        if (!g || !canHold(g)) return;
        gesture.current = null;
        notATap.current = performance.now() + 5000; // until the finger lifts
        haptics.light();
        onHold();
      }, GESTURE.holdMs),
    ];
  };
  const move = (e: ReactPointerEvent<HTMLButtonElement>): void => {
    const g = gesture.current;
    if (!g || !e.isPrimary) return;
    const next = gestureMove(g, e.clientX, e.clientY, e.timeStamp);
    gesture.current = next;
    if (!canHold(next)) stopHold();
    if (next.phase === 'swipe') {
      if (g.phase !== 'swipe') e.currentTarget.setPointerCapture(e.pointerId);
      if (!reduced) x.set(rowOffset(next.dx, onAside !== undefined));
    }
  };
  const home = (): void => { animate(x, 0, reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 30 }); };
  const up = (e: ReactPointerEvent<HTMLButtonElement>): void => {
    const g = gesture.current;
    gesture.current = null;
    stopHold();
    if (!g) {
      if (notATap.current > performance.now()) notATap.current = performance.now();
      return;
    }
    const end = gestureEnd(g, e.timeStamp, box.current?.offsetWidth ?? 0);
    if (end !== 'tap') notATap.current = performance.now();
    if (end === 'swipe' && onAside) {
      onAside();
      // If it could not be saved the row is still here: let it float home.
      timers.current.push(setTimeout(home, 900));
    } else home();
  };
  const cancel = (): void => {
    gesture.current = null;
    notATap.current = performance.now();
    stopHold();
    home();
  };
  const openMenu = (): void => more.current?.querySelector('button')?.click();
  const click = (e: ReactMouseEvent<HTMLButtonElement>): void => {
    if (pending || performance.now() - notATap.current < GHOST_CLICK_MS) return;
    onTap(openMenu, e.timeStamp);
  };

  return (
    <motion.li ref={ref} layout={reduced ? false : 'position'} className="relative overflow-hidden not-first:border-t not-first:border-line"
      exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { x: '-70%', y: [0, -5, 4, 0], opacity: 0, height: 0, transition: { duration: 0.34, height: { delay: 0.2, duration: 0.16 } } }}>
      {onAside && (
        <span className="absolute inset-0 flex items-center justify-end gap-2 bg-cove-soft pr-5 text-sm font-bold text-cove" aria-hidden="true">
          Not today <Waves size={20} />
        </span>
      )}
      <motion.div ref={box} style={{ x }} className="relative bg-surface">
        <div className="flex items-center">
          <button type="button" className="pg-row flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-3 text-left focus-visible:-outline-offset-2"
            aria-label={`${title}, ${state}`} aria-describedby={aside ? facts : undefined} aria-busy={pending || undefined}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onContextMenu={(e) => e.preventDefault()} onClick={click}>
            <ShellButton icon={icon} done={done} tiny={tiny} launch={launch !== undefined} pending={pending} holding={holding} pressed={pressed} />
            <span className="min-w-0 flex-1">
              <span className={cx('line-clamp-2 font-bold break-words', done ? 'text-ink-2' : 'text-ink')}>{title}</span>
              {sub && <span className={cx('line-clamp-2 text-sm break-words', subOurs ? 'text-together' : 'text-ink-2')}>{sub}</span>}
            </span>
            {ours && <Badge tone="together">Ours</Badge>}
          </button>
          {aside && <span id={facts} hidden>{aside}</span>}
          {extra}
          <span ref={more} className="shrink-0 pr-1">
            <Menu label={`More for ${title}`} items={menu} trigger={(p) => <IconButton {...p} label={`More for ${title}`} icon={EllipsisVertical} />} />
          </span>
        </div>
        {children}
      </motion.div>
    </motion.li>
  );
}

interface ShellButtonProps { icon: string; done: boolean; tiny?: boolean; launch?: boolean; pending?: boolean; holding?: boolean; pressed?: boolean }

/** The 48 px shell: an outline while open, filled with a check once gathered. */
function ShellButton({ icon, done, tiny, launch, pending, holding, pressed }: ShellButtonProps): ReactNode {
  return (
    <span aria-hidden="true" className={cx('relative grid size-12 shrink-0 place-items-center rounded-full transition-transform duration-150 ease-squish motion-reduce:transition-none', pressed && 'scale-94')}>
      <span className={cx('absolute inset-0 rounded-full border-2 transition-colors', done ? 'border-shell bg-shell-soft' : 'border-dashed border-line-strong bg-surface-2')} />
      {pending && <span className="absolute inset-x-0.5 bottom-0.5 h-[46%] rounded-b-full bg-shell-soft" />}
      <span className={cx('relative text-2xl leading-none', done && 'opacity-80')}>{icon}</span>
      {done && (
        <motion.span initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 16 }}
          className={cx('absolute -right-1 -bottom-1 grid place-items-center rounded-full border-2 border-surface bg-shell text-shell-ink', tiny ? 'size-5' : 'size-6')}>
          <Check size={tiny ? 11 : 14} strokeWidth={3.5} />
        </motion.span>
      )}
      {launch && !done && (
        <span className="absolute -right-1 -bottom-1 grid size-5.5 place-items-center rounded-full border-2 border-surface bg-cove text-cove-ink"><Play size={10} fill="currentColor" /></span>
      )}
      {holding && (
        <svg className="absolute -inset-1 size-14 -rotate-90" viewBox="0 0 56 56">
          <circle className="pg-ring" cx="28" cy="28" r="26" fill="none" stroke="var(--oh-shell)" strokeWidth="3.5" strokeLinecap="round" pathLength={1} />
        </svg>
      )}
    </span>
  );
}
