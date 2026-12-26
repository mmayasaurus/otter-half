// One message row: a single pointer state machine for tap, double-tap, long-press and swipe-to-reply, plus the
// time line, reactions and the visible button that reaches everything a gesture does (spec 3.1, 4.4, 9).
import { memo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { CornerUpLeft, Ellipsis, Star } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { OtterAvatar, cx, formatTime } from '@/core/ui';
import { SyncWave, timeForBoth } from '@/kits/us-common-kit';
import { LONG_PRESS_MS } from '../model';
import type { Msg } from '../model';
import type { Pos } from '../logic/rows';
import { ariaLabel } from '../logic/preview';
import { classify, isDoubleTap, movedTooFar, pastThreshold, rubberBand } from '../logic/gesture';
import type { Intent } from '../logic/gesture';
import { t } from '../content/copy';
import { labels } from '../data/env';
import { useRowActions } from './actions';
import { Bubble } from './Bubble';
import { HeartBurst } from './HeartBurst';
import { Quote } from './Quote';
import { ReactionChips } from './ReactionChips';

export interface MessageRowProps {
  msg: Msg;
  mine: boolean;
  pos: Pos;
  showAvatar: boolean;
  showTime: boolean;
  me: Member;
  partner: Member | null;
  seen: boolean;
  starred: boolean;
  /** changes each time this row is jumped to; 0 = never */
  flash: number;
  /** the message it answers, while that is loaded */
  original: Msg | undefined;
  /** arrived just now, while I was looking */
  fresh: boolean;
  apart: boolean;
}

interface Press { x: number; y: number; intent: Intent; timer: ReturnType<typeof setTimeout>; far: boolean; dx: number; id: number }

export const MessageRow = memo(function MessageRow({
  msg, mine, pos, showAvatar, showTime, me, partner, seen, starred, flash, original, fresh, apart,
}: MessageRowProps): ReactElement {
  const actions = useRowActions();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [heart, setHeart] = useState<{ n: number; x: number; y: number } | null>(null);
  const slider = useRef<HTMLDivElement>(null);
  const glyph = useRef<HTMLSpanElement>(null);
  const press = useRef<Press | null>(null);
  const lastTap = useRef(0);
  const swallowClick = useRef(false);
  const author = mine ? me : partner;
  const last = pos === 'last' || pos === 'single';
  const d = msg.d;

  const slide = (dx: number, back = false): void => {
    if (!slider.current || !glyph.current) return;
    slider.current.style.transition = back && !reduced ? 'transform 260ms var(--ease-squish)' : 'none';
    slider.current.style.transform = dx ? `translateX(${dx}px)` : '';
    const p = Math.min(1, dx / 56);
    glyph.current.style.opacity = String(p);
    glyph.current.style.transform = `translateY(-50%) scale(${0.5 + p * 0.5})`;
  };
  const down = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swallowClick.current = false;
    if (press.current) clearTimeout(press.current.timer);
    press.current = {
      x: e.clientX, y: e.clientY, intent: 'undecided', far: false, dx: 0, id: e.pointerId,
      timer: setTimeout(() => {
        press.current = null;
        swallowClick.current = true;
        haptics.medium();
        actions.menu(msg);
      }, LONG_PRESS_MS),
    };
  };
  const move = (e: PointerEvent): void => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (movedTooFar(dx, dy)) clearTimeout(p.timer);
    if (p.intent === 'undecided') {
      p.intent = classify(dx, dy);
      if (p.intent === 'scroll') {
        press.current = null;
        return;
      }
      if (p.intent === 'swipe') e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (p.intent !== 'swipe') return;
    swallowClick.current = true;
    p.dx = Math.max(0, dx);
    const far = pastThreshold(p.dx);
    if (far && !p.far) haptics.light();
    p.far = far;
    slide(rubberBand(p.dx));
  };
  const up = (e: PointerEvent): void => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    clearTimeout(p.timer);
    press.current = null;
    if (p.intent === 'swipe') {
      slide(0, true);
      if (p.far) actions.reply(msg);
      return;
    }
    // Links, photos, chips and quotes answer their own taps.
    if ((e.target as Element).closest('a, button')) return;
    const at = now();
    if (isDoubleTap(lastTap.current, at)) {
      lastTap.current = 0;
      setOpen((o) => !o); // undo the first tap's toggle
      love(e);
      return;
    }
    lastTap.current = at;
    setOpen((o) => !o);
  };
  const cancel = (): void => {
    if (!press.current) return;
    clearTimeout(press.current.timer);
    press.current = null;
    slide(0, true);
  };
  const love = (e: PointerEvent): void => {
    const adding = d.rx?.[me.id] !== '❤️';
    actions.react(msg, '❤️');
    if (!adding) return;
    haptics.light();
    const box = slider.current?.getBoundingClientRect();
    if (box) setHeart((h) => ({ n: (h?.n ?? 0) + 1, x: e.clientX - box.left, y: e.clientY - box.top }));
  };
  const key = (e: KeyboardEvent): void => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      actions.menu(msg);
    } else if (e.key === ' ') {
      e.preventDefault();
      setOpen((o) => !o);
    }
  };

  const clock = formatTime(d.at);
  const both = open && apart && partner ? timeForBoth(d.at) : null;
  const waiting = mine && msg.pending;
  const line = showTime || open || waiting || seen;
  const reply = d.replyTo;
  const quoted = reply ? <Quote r={reply} live={original} author={reply.by === me.id ? me : partner} onJump={() => actions.jump(reply)} /> : null;

  return (
    <div className={cx('relative px-[12px]', last ? 'pb-2.5' : 'pb-0.5')}>
      {flash ? <span key={flash} aria-hidden="true" className="us-chat-flash pointer-events-none absolute inset-0" style={reduced ? { opacity: 0.8 } : undefined} /> : null}
      <span ref={glyph} aria-hidden="true" className="absolute left-3 top-1/2 grid size-9 place-items-center rounded-pill bg-primary text-primary-ink opacity-0" style={{ transform: 'translateY(-50%) scale(0.5)' }}>
        <CornerUpLeft className="size-5" strokeWidth={2.6} />
      </span>
      <div
        ref={slider} role="article" tabIndex={0} data-mine={mine} aria-label={ariaLabel(d, mine ? 'You' : author?.name ?? 'Your partner', clock, labels)}
        className={cx('group relative flex touch-pan-y select-none items-end gap-[6px] rounded-card outline-offset-2 [-webkit-touch-callout:none]', mine && 'flex-row-reverse')}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onKeyDown={key}
        onContextMenu={(e) => {
          if ((e.target as Element).closest('a')) return;
          e.preventDefault();
          if (e.nativeEvent instanceof globalThis.PointerEvent && e.nativeEvent.pointerType === 'mouse') actions.menu(msg);
        }}
        onClickCapture={(e) => {
          if (!swallowClick.current) return;
          swallowClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {mine ? null : <span className={cx('w-[24px] shrink-0', line && 'mb-6')}>{showAvatar ? <OtterAvatar look={partner?.otter} size={24} animated={false} /> : null}</span>}
        <motion.div
          className={cx('flex min-w-0 max-w-[82%] flex-col', mine ? 'items-end' : 'items-start')}
          style={{ transformOrigin: mine ? '100% 100%' : '0% 100%' }}
          initial={fresh ? (mine && !reduced ? { scale: 0.9 } : { opacity: 0, y: reduced ? 0 : 8 }) : false}
          animate={fresh && mine && !reduced ? { scale: [0.9, 1.03, 1], opacity: 1, y: 0 } : { scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: mine ? 0.18 : 0.16 }}
        >
          <Bubble msg={msg} mine={mine} last={last} author={author} other={mine ? partner : me} quote={quoted} fresh={fresh} />
          <ReactionChips msg={msg} me={me} mine={mine} />
          {line ? (
            <span className={cx('flex min-h-5 flex-wrap items-center gap-x-1.5 px-1 pt-0.5 text-xs text-ink-2', mine && 'justify-end')}>
              {starred ? <Star className="size-3 fill-current" aria-label="Starred" /> : null}
              {showTime || open ? <span className="nums">{both ? t('both.clocks', { mine: both.mine, theirs: both.theirs, name: partner!.name }) : clock}</span> : null}
              {d.editedAt ? <span>{t('edited')}</span> : null}
              {mine ? <SyncWave pending={msg.pending} size={16} /> : null}
              {seen ? <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>{t('seen')}</motion.span> : null}
            </span>
          ) : null}
        </motion.div>
        <button
          type="button" aria-label="Message actions" aria-haspopup="dialog" onClick={() => actions.menu(msg)}
          className={cx(
            'grid size-[44px] shrink-0 place-items-center self-center rounded-pill text-ink-2 transition-opacity active:bg-surface-2 focus-visible:opacity-100',
            open ? 'opacity-100' : 'pointer-events-none opacity-0 group-focus-visible:opacity-100',
          )}
        >
          <Ellipsis className="size-5" strokeWidth={2.6} aria-hidden="true" />
        </button>
        {heart ? <HeartBurst key={heart.n} x={heart.x} y={heart.y} /> : null}
      </div>
    </div>
  );
});
