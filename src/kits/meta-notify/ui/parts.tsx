// Small pieces shared by the screens: a notice's picture, the offline chip, time words, swipe-to-act.
import { motion, useMotionValue, useTransform } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useSearch } from 'wouter';
import { Avatar, cx, Skeleton } from '@/core/ui';
import { timeLabel } from '@/core/copy';
import { useReducedMotion } from '@/core/fx';
import { TURN_ICON } from '../config';
import { dayLabel } from '../logic/feed';
import { dayKeyAt, weekdayName } from '../logic/time';
import type { Platform } from '../platform';
import { useKit } from '../store/KitContext';
import { useOnline } from '../store/hooks';
import { t } from '../strings';
import type { MemberId, Notice } from '../types';
import { BottleArt } from './art';

/** A round tile with one emoji. */
export function EmojiTile({ icon, size = 40, className }: { icon: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx('inline-flex shrink-0 items-center justify-center rounded-2xl bg-tone-soft leading-none', className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.5) }}
    >
      {icon}
    </span>
  );
}

export function personOf(p: Platform, id: MemberId) {
  const me = p.me();
  const partner = p.partner();
  return me?.id === id ? me : partner?.id === id ? partner : null;
}

/** Sealed bottle, the feature's emoji, the sender's otter, or a class default, in that order. */
export function NoticePicture({ notice, sealed, size = 40 }: { notice: Notice; sealed: boolean; size?: number }) {
  const { platform } = useKit();
  if (sealed) return <BottleArt sealed size={size} className="shrink-0" />;
  const icon = notice.icon ?? platform.featureIcon(notice.moduleId);
  if (icon) return <EmojiTile icon={icon} size={size} />;
  const sender = notice.cls === 'partner' ? personOf(platform, notice.from) : null;
  if (sender) return <Avatar member={sender} size={size} decorative />;
  if (notice.cls === 'turn') return <EmojiTile icon={TURN_ICON} size={size} />;
  return <BottleArt size={size} className="shrink-0" />;
}

export function OfflineChip() {
  const online = useOnline();
  if (online) return null;
  return (
    <p role="status" className="mx-auto w-fit rounded-pill bg-warn-soft px-3 py-1.5 text-sm font-semibold text-ink">
      {t('offline.chip')}
    </p>
  );
}

/** "Today", "Yesterday", "Last Sunday", "18 March", by the same 04:00 day as every heading. */
export function softDate(p: Platform, at: number): string {
  return dayLabel(dayKeyAt(at, p.tz()), dayKeyAt(p.now(), p.tz()));
}

/** "Quiet until 4:10 pm", with the weekday when it ends tomorrow. A clock time, never a countdown. */
export function quietLabel(p: Platform, until: number): string {
  const time = timeLabel(new Date(until));
  // By the calendar here, not the 04:00 day: 1 am tonight is already tomorrow to a clock.
  const today = dayKeyAt(p.now(), p.tz(), 0);
  const end = dayKeyAt(until, p.tz(), 0);
  return end === today ? t('quiet.until', { time }) : t('quiet.until.day', { day: weekdayName(end), time });
}

/** Swipe left far enough to act. The same action always has a visible button too. */
export function SwipeAway({ onAway, label, children }: { onAway: () => void; label: string; children: ReactNode }) {
  const x = useMotionValue(0);
  const hint = useTransform(x, [-96, -32, 0], [1, 0.4, 0]);
  const still = useReducedMotion();
  const dragged = useRef(false);
  if (still) return <div>{children}</div>;
  return (
    <div
      className="relative overflow-hidden"
      onPointerDownCapture={() => {
        dragged.current = false;
      }}
      onClickCapture={(e) => {
        // The click that ends a swipe is not a tap on the row.
        if (dragged.current) e.stopPropagation();
        dragged.current = false;
      }}
    >
      <motion.span
        aria-hidden="true" style={{ opacity: hint }}
        className="absolute inset-y-0 right-4 flex items-center text-sm font-bold text-ink-2"
      >
        {label}
      </motion.span>
      <motion.div
        style={{ x, touchAction: 'pan-y' }}
        drag="x" dragDirectionLock dragSnapToOrigin dragConstraints={{ left: -120, right: 0 }} dragElastic={{ left: 0.2, right: 0 }}
        onDragStart={() => {
          dragged.current = true;
        }}
        onDragEnd={(_event, info) => {
          if (info.offset.x < -88) onAway();
        }}
        className="relative bg-surface"
      >
        {children}
      </motion.div>
    </div>
  );
}

export function EndCap({ children }: { children: ReactNode }) {
  return <p className="px-6 pt-2 pb-4 text-center text-sm text-ink-3">{children}</p>;
}

/** A single soft glow over a row a link pointed at. */
export function Pulse() {
  return (
    <motion.span
      aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-2xl bg-accent"
      initial={{ opacity: 0 }} animate={{ opacity: [0, 0.22, 0] }} transition={{ duration: 1.6, ease: 'easeInOut' }}
    />
  );
}

/** Skeletons for a blink at most, then whatever this phone has. */
export function useBriefly(loading: boolean, ms = 400): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOver(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return loading && !over;
}

export function RowSkeletons() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton variant="circle" width={40} height={40} />
          <Skeleton variant="text" lines={2} className="flex-1" />
        </div>
      ))}
    </div>
  );
}

/** One value from the current address, live: `/wake?at=…`, `/inbox?open=…`. */
export function useAddressParam(name: string): string | null {
  const { platform } = useKit();
  useSearch(); // re-renders when the query changes; the platform is what we read
  const path = platform.path();
  const at = path.indexOf('?');
  return at < 0 ? null : new URLSearchParams(path.slice(at + 1)).get(name);
}

/** "×3" after a line that has no wording of its own for repeats. */
export function Times({ n }: { n: number }) {
  return <span className="ml-1.5 inline-block rounded-pill bg-surface-2 px-1.5 text-sm font-bold text-ink-2">{t('inbox.times', { n })}</span>;
}
