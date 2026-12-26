// The little celebration after a care entry (spec 6.4, 8): what came of it, and a way back.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { now, useConnection } from '@/core/sdk';
import { CurrencyIcon, toast } from '@/core/ui';
import { OtterAvatar, STAGES, playOtterCall } from '@/kits/pet-otter-kit';
import { useAmended } from '../amend';
import { undoCare } from '../care';
import { COVE } from '../constants';
import { TOAST, WARMTH, fill } from '../content/copy';
import { toastText } from '../logic/toast';
import { crewOrNull, mineOf } from '../store';
import type { CareResult, CareToastProps } from '../types';
import { explain, useNames, useNotices } from './parts';
import { WarmthArt } from './WarmthMeter';
import './cove.css';

export interface CareToastViewProps {
  result: CareResult;
  otterName: string;
  avatar?: ReactNode;
  /** who left the cheer */
  cheerFrom?: string;
  cheerAvatar?: ReactNode;
  /** missing = no undo */
  onUndo?(): void;
}
const Chip = ({ children }: { children: ReactNode }): ReactNode => (
  <span className="inline-flex items-center gap-1 rounded-pill bg-surface-2 py-0.5 pr-2.5 pl-1.5 text-sm font-bold text-ink">{children}</span>
);

export function CareToastView({ result: r, otterName, avatar, cheerFrom, cheerAvatar, onUndo }: CareToastViewProps): ReactNode {
  const { lines, warmthChip } = toastText(r, otterName, STAGES.find((s) => s.id === r.stageUp)?.name);
  return (
    <div className="flex items-start gap-3 rounded-card border border-line bg-surface p-3.5 shadow-pop">
      {avatar && <span className="ck-fluff shrink-0">{avatar}</span>}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-bold text-ink">{lines[0]}</p>
            {lines.slice(1).map((l) => <p key={l} className="mt-0.5 text-sm text-ink-2">{l}</p>)}
          </div>
          {onUndo && (
            <button type="button" onClick={onUndo} className="-my-2 -mr-2 min-h-11 shrink-0 rounded-control px-3 text-sm font-bold text-primary">{TOAST.undo}</button>
          )}
        </div>
        {r.cheer && (
          <div className="mt-2 flex items-center gap-2 rounded-control bg-together-soft p-2 text-sm text-ink">
            {cheerAvatar}<p><span className="block text-xs text-ink-2">{fill(TOAST.cheerFrom, { partner: cheerFrom })}</span>{r.cheer.text}</p>
          </div>
        )}
        {(warmthChip || r.shells > 0 || r.pearls > 0) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {warmthChip && <Chip><WarmthArt part={1} size={20} />+{r.warmthGained} {WARMTH.label}</Chip>}
            {r.shells > 0 && <Chip><CurrencyIcon kind="shells" size={18} />{fill(TOAST.shells, { n: r.shells })}</Chip>}
            {r.pearls > 0 && <Chip><CurrencyIcon kind="pearls" size={18} />{fill(r.pearls === 1 ? TOAST.pearl : TOAST.pearls, { n: r.pearls })}</Chip>}
          </div>
        )}
      </div>
    </div>
  );
}

/** One sound per toast, the most notable. */
function play(r: CareResult, name: string): void {
  const { moment } = toastText(r, name, 'x');
  if (moment === 'stage') { sfx.play('levelup'); celebrate('stars'); haptics.success(); }
  else if (moment === 'pearl') { sfx.play('pearl'); celebrate('pearls'); haptics.success(); }
  else if (moment !== 'quiet') { sfx.play(moment === 'coin' ? 'coin' : 'pop'); haptics.light(); }
  const me = crewOrNull()?.me.id;
  if (r.pearlHalf === 'completed' && me && !mineOf(me).quietCalls) playOtterCall('coo', { memberId: me });
}

/** The app's offline strip pushes every footer up by about its own height; the toast goes along. */
const OFFLINE_LIFT = '0 -3.5rem';

export function CareToast({ result: answered, durationMs = COVE.toastMs, onDone, onUndo }: CareToastProps): ReactNode {
  const { me, partner, myOtter, partnerName } = useNames();
  const reduced = useReducedMotion();
  const { online } = useConnection();
  const result = useAmended(answered);
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  const left = useRef(durationMs);
  const played = useRef<string | null>(null);
  useNotices();

  useEffect(() => {
    const moment = `${result.entry.id}|${result.stageUp ?? ''}`; // a new stage may be told a moment later
    if (played.current === moment) return;
    played.current = moment;
    play(result, myOtter);
  }, [result, myOtter]);

  // The clock stops while a finger (or the focus) is on it.
  useEffect(() => {
    if (held || leaving) return;
    const from = performance.now();
    const timer = setTimeout(() => setLeaving(true), Math.max(0, left.current));
    return () => {
      clearTimeout(timer);
      left.current -= performance.now() - from;
    };
  }, [held, leaving]);

  // Gone after its way out. A timer, because an animation may never report its end (hidden tab, cancelled).
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => done.current?.(), 220);
    return () => clearTimeout(timer);
  }, [leaving]);

  const canUndo = result.undoUntil > now() && result.warmthGained > 0;
  const undo = (): void => {
    setLeaving(true);
    undoCare(result.entry.id).then((ok) => {
      toast(ok ? TOAST.undone : TOAST.undoLate);
      onUndo?.(ok);
    }, (error: unknown) => toast(explain(error)));
  };
  if (typeof document === 'undefined') return null;
  const away = reduced ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.94 };
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 z-[55] flex justify-center px-4" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5.5rem)', translate: online ? undefined : OFFLINE_LIFT }}>
      <motion.div role="status" aria-label={TOAST.region} className="pointer-events-auto w-full max-w-md" initial={away}
        animate={leaving ? away : { opacity: 1, y: 0, scale: 1 }} transition={leaving ? { duration: 0.18 } : { type: 'spring', stiffness: 420, damping: 26 }}
        onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onPointerDown={() => setHeld(true)}
        onPointerUp={(e) => { if (e.pointerType !== 'mouse') setHeld(false); }} onPointerCancel={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
        <CareToastView result={result} otterName={myOtter} avatar={me && <OtterAvatar memberId={me.id} size={56} face="delighted" />}
          cheerFrom={partnerName} cheerAvatar={partner && <OtterAvatar memberId={partner.id} size={32} />} onUndo={canUndo ? undo : undefined} />
      </motion.div>
    </div>,
    document.body,
  );
}

/** Holds the current toast. Render `toastNode` once and call `show` with every CareResult. */
export function useCareToast(): { toastNode: ReactNode; show(result: CareResult): void } {
  const [result, setResult] = useState<CareResult | null>(null);
  const show = useCallback((r: CareResult) => setResult(r), []);
  return useMemo(() => ({
    toastNode: result ? <CareToast key={`${result.entry.id}|${result.warmthGained}`} result={result} onDone={() => setResult((cur) => (cur === result ? null : cur))} /> : null,
    show,
  }), [result, show]);
}
