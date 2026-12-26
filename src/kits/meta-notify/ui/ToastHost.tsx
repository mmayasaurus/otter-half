// The otter toast, and the switch that starts the runtime. Mounted once by the shell (spec 3.4, 4.5, 8).
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useSearch } from 'wouter';
import { Avatar, cx } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { useConnection } from '@/core/sdk';
import { livePlatform, reportConnection } from '../platform';
import type { ToastItem } from '../runtime/toasts';
import { useKit } from '../store/KitContext';
import { BottleArt } from './art';
import { EmojiTile, personOf } from './parts';

/** Tells the live platform about the connection (the SDK publishes it as a hook only). */
function ConnectionBridge() {
  const connection = useConnection();
  useEffect(() => reportConnection(connection), [connection]);
  return null;
}

/** Tells the live runtime that the screen changed. */
function LocationBridge() {
  const [path] = useLocation();
  const search = useSearch();
  const { runtime } = useKit();
  useEffect(() => runtime.onLocation(), [runtime, path, search]);
  return null;
}

/** The UI kit's own small toasts sit in the same place; ours moves below them while they show. */
function useRoomAbove(visible: boolean): number {
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const stack = visible ? document.querySelector('.oh-toasts') : null;
    if (!stack) {
      setRoom(0);
      return;
    }
    // The stack itself is always there; it has a height only while something is in it.
    const measure = (): void => {
      const { height } = stack.getBoundingClientRect();
      setRoom(height > 0 ? Math.round(height) + 8 : 0);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(stack);
    return () => watch.disconnect();
  }, [visible]);
  return room;
}

function Ripples() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      {[0, 0.12].map((delay) => (
        <motion.span
          key={delay}
          className="absolute inset-0 rounded-[1.75rem] border-2 border-cove"
          initial={{ opacity: 0.45, scale: 1 }}
          animate={{ opacity: 0, scaleX: 1.06, scaleY: 1.5 }}
          transition={{ duration: 0.7, delay: 0.1 + delay, ease: 'easeOut' }}
        />
      ))}
    </span>
  );
}

function ToastPicture({ toast, still }: { toast: ToastItem; still: boolean }) {
  const { platform } = useKit();
  const sender = toast.from ? personOf(platform, toast.from) : null;
  if (toast.sealed || toast.kind === 'summary' || (!sender && !toast.icon)) {
    return (
      <motion.span
        className="flex size-9 shrink-0 items-center justify-center"
        animate={still ? undefined : { rotate: [0, -6, 6, -6, 6, 0] }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <BottleArt size={36} sealed={toast.sealed} />
      </motion.span>
    );
  }
  if (sender) {
    return (
      <span className="relative size-9 shrink-0 overflow-hidden rounded-full">
        <motion.span
          className="block" initial={still ? false : { y: 26 }} animate={{ y: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.1 }}
        >
          <Avatar member={sender} size={36} mood="happy" decorative />
        </motion.span>
      </span>
    );
  }
  return <EmojiTile icon={toast.icon!} size={36} />;
}

function ToastPill({ toast }: { toast: ToastItem }) {
  const { toasts, runtime, inbox, platform } = useKit();
  const still = useReducedMotion();
  // A drag that ends as a dismissal must not count as a tap too.
  const dragged = useRef(false);

  const tap = (): void => {
    if (dragged.current) return;
    toasts.dismiss(toast.key);
    const notice = toast.noticeId ? inbox.find(toast.noticeId) : undefined;
    if (notice) runtime.open(notice);
    else if (toast.link) platform.go(toast.link);
  };

  return (
    <motion.div
      className="pointer-events-auto relative mx-auto w-full max-w-md"
      initial={still ? { opacity: 0 } : { opacity: 0, y: -16 }}
      animate={still ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={still ? { opacity: 0 } : { opacity: 0, y: -24 }}
      transition={still ? { duration: 0.15 } : { type: 'spring', duration: 0.24, bounce: 0.3 }}
      drag={!still} dragSnapToOrigin dragConstraints={{ top: 0, bottom: 0, left: 0, right: 0 }} dragElastic={{ top: 0.7, bottom: 0.05, left: 0.7, right: 0.7 }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onDragEnd={(_event, { offset, velocity }) => {
        const away = offset.y < -24 || velocity.y < -400 || Math.abs(offset.x) > 80 || Math.abs(velocity.x) > 600;
        if (away) toasts.dismiss(toast.key);
        // The click that follows a drag arrives after this event.
        setTimeout(() => {
          dragged.current = false;
        }, 0);
      }}
      onPointerDown={() => toasts.pause()}
      onPointerUp={() => toasts.resume()}
      onPointerCancel={() => toasts.resume()}
      onFocus={() => toasts.pause()}
      onBlur={() => toasts.resume()}
      style={{ touchAction: 'none' }}
      data-testid="otter-toast"
    >
      {!still && <Ripples />}
      <div className="relative flex min-h-14 items-center rounded-[1.75rem] border border-line bg-surface text-ink shadow-pop">
        <button
          type="button" onClick={tap}
          className={cx('flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-[1.75rem] py-2 pl-2.5 text-left', toast.action ? 'pr-1' : 'pr-5')}
        >
          <ToastPicture toast={toast} still={still} />
          <span className="min-w-0 flex-1">
            {/* A bottle keeps to one line; what the kit itself says is never cut short. */}
            <span className={cx('font-bold leading-tight', toast.kind === 'notice' ? 'block truncate' : 'line-clamp-2')}>{toast.title}</span>
            {toast.body && <span className="block truncate text-sm leading-tight text-ink-2">{toast.body}</span>}
          </span>
        </button>
        {toast.action && (
          <button
            type="button"
            className="mr-1.5 min-h-11 shrink-0 rounded-pill px-4 font-bold text-primary"
            onClick={() => {
              toasts.dismiss(toast.key);
              toast.action!.run();
            }}
          >
            {toast.action.label}
          </button>
        )}
      </div>
    </motion.div>
  );
}

/** Renders the toast stack and runs the kit: arrivals, launch routing, delivery marks, the daily tidy. */
export function ToastHost() {
  const kit = useKit();
  const { toasts, runtime, platform } = kit;
  const toast = useSyncExternalStore(toasts.subscribe, toasts.current, toasts.current);
  const room = useRoomAbove(toast !== null);

  useEffect(() => {
    const detach = toasts.attach();
    const stop = runtime.start();
    return () => {
      stop();
      detach();
    };
  }, [toasts, runtime]);

  const live = platform === livePlatform;
  return (
    <>
      {live && <ConnectionBridge />}
      {live && <LocationBridge />}
      <div
        role="status" aria-live="polite"
        className="pointer-events-none fixed inset-x-0 z-[95] px-3 transition-[top] duration-200"
        style={{ top: `calc(env(safe-area-inset-top, 0px) + ${8 + room}px)` }}
      >
        <AnimatePresence mode="wait">{toast && <ToastPill key={toast.key} toast={toast} />}</AnimatePresence>
      </div>
    </>
  );
}
