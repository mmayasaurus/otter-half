// The Paw Hold pad (spec 4.5): hold two seconds, leave a print; prints meet whenever the other one comes by.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePref } from '@/core/prefs';
import { useSession } from '@/core/sdk';
import { OtterAvatar } from '@/core/ui';
import { RewardChips } from '@/core/rewards';
import { shortName } from '@/core/copy';
import { onMoment } from '../ceremonies';
import { PREFS, RHYTHM } from '../config';
import { usePadView, useLocalDay } from '../hooks';
import { pawCaption } from '../paw';
import { isLive, isPartnerHolding, setMyPad, subscribePawLive } from '../pawlive';
import { pressPaw } from '../pawhold';
import { t } from '../strings';
import type { PawPadState, RewardReceipt } from '../types';
import { PawShape } from './art';
import { sounds } from './sound';
import { useSurface } from './surface';

type Phase = 'idle' | 'holding' | 'filling';
const MIN_SIZE = 96;
const HUM_STEPS = 8;
/** A member's colour, drawn towards the ink so that it reads on pale sand and on night sand alike. */
const printColor = (color: string): string => `color-mix(in oklab, ${color}, var(--oh-ink) 22%)`;

export function PawHoldPad({ size = 144 }: { size?: number }) {
  useSurface('pad');
  const px = Math.max(MIN_SIZE, size);
  const { me, partner } = useSession();
  const day = useLocalDay();
  const view = usePadView();
  const partnerHolding = useSyncExternalStore(subscribePawLive, isPartnerHolding, () => false);
  const live = useSyncExternalStore(subscribePawLive, isLive, () => false);
  const [tapMode, setTapMode] = usePref(PREFS.pawOneTap, false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [slips, setSlips] = useState({ day, n: 0 });
  const [stamped, setStamped] = useState(false);
  const [party, setParty] = useState<{ spin: boolean; receipt?: RewardReceipt; key: string } | null>(null);
  const [saved, setSaved] = useState(false);

  const button = useRef<HTMLButtonElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pointer = useRef<number | null>(null);
  const lastPointerAt = useRef(0);
  const slipsToday = slips.day === day ? slips.n : 0;

  const stopTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const begin = useCallback((next: 'holding' | 'filling') => {
    stopTimers();
    setPhase(next);
    setMyPad(true);
    for (let i = 0; i < HUM_STEPS; i++) {
      timers.current.push(setTimeout(() => sounds.hum(i / HUM_STEPS), (i * RHYTHM.paw.holdMs) / HUM_STEPS));
    }
    timers.current.push(
      setTimeout(() => {
        // The hold counts at two seconds, whether or not the finger is still down.
        pointer.current = null;
        setMyPad(false);
        setPhase('idle');
        setStamped(true);
        sounds.stamp();
        void pressPaw();
      }, RHYTHM.paw.holdMs),
    );
  }, [stopTimers]);

  const cancel = useCallback((slip: boolean) => {
    stopTimers();
    pointer.current = null;
    setMyPad(false);
    setPhase('idle');
    if (slip) setSlips((s) => (s.day === day ? { day, n: s.n + 1 } : { day, n: 1 }));
  }, [stopTimers, day]);

  // Leaving the screen in the middle of a hold lets go of it.
  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    setMyPad(false);
  }, []);
  useEffect(() => setStamped(false), [day]);
  useEffect(() => {
    if (!view.pending) return setSaved(false);
    const timer = setTimeout(() => setSaved(true), 1800);
    return () => clearTimeout(timer);
  }, [view.pending]);

  useEffect(() => onMoment('paw', (m) => {
    setParty({ spin: m.spin, receipt: m.receipt, key: m.pairId });
    sounds.meet();
    if (m.spin) setTimeout(sounds.spin, 320);
  }), []);
  useEffect(() => {
    if (!party) return;
    const timer = setTimeout(() => setParty(null), 5000);
    return () => clearTimeout(timer);
  }, [party]);

  const inside = (x: number, y: number): boolean => {
    const box = button.current?.getBoundingClientRect();
    if (!box) return true;
    const reach = box.width / 2 + RHYTHM.paw.slopPx;
    return Math.hypot(x - (box.left + box.width / 2), y - (box.top + box.height / 2)) <= reach;
  };

  const active = phase !== 'idle';
  const caption = pawCaption(view, {
    phase, tapMode, almost: slipsToday === 1, live, solo: !partner, saved: saved && view.pending, joining: view.pending,
    meeting: party !== null,
  });
  const name = partner ? shortName(partner.name) : null;
  const met = view.state === 'complete';
  const mineColor = printColor(me?.color ?? 'var(--oh-primary)');
  const theirColor = printColor(partner?.color ?? 'var(--oh-accent)');
  const label = !view.canPress ? 'paw.pad.rest.aria' : tapMode ? 'paw.pad.tap.aria' : 'paw.pad.aria';
  const otterSize = Math.round(px * 0.42);

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className="relative" style={{ width: px, marginTop: met ? otterSize * 0.72 : 0, transition: 'margin-top 300ms' }}>
        {met && (
          <div className="absolute inset-x-0 z-10 flex justify-center" style={{ bottom: px - otterSize * 0.34 }} aria-hidden="true">
            <div className={party?.spin ? 'mr-otters mr-otters--spin flex' : 'mr-otters flex'}>
              <OtterAvatar look={me?.otter} size={otterSize} mood="love" animated={false} />
              <span className="self-end" style={{ margin: `0 ${-otterSize * 0.16}px ${otterSize * 0.06}px`, zIndex: 1 }}>
                <svg width={otterSize * 0.34} height={otterSize * 0.34} viewBox="0 0 48 48">
                  <g fill="var(--oh-together)"><PawShape /></g>
                </svg>
              </span>
              <OtterAvatar look={partner?.otter} size={otterSize} mood="love" animated={false} />
            </div>
            {party?.spin && [0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => (
              <span
                key={a} className="mr-bubble"
                style={{ '--a': `${a}deg`, width: 8 + (i % 3) * 4, height: 8 + (i % 3) * 4, top: '40%', left: '47%', animationDelay: `${300 + i * 70}ms` } as React.CSSProperties}
              />
            ))}
          </div>
        )}
        <button
          ref={button}
          type="button"
          className="mr-pad"
          style={{ width: px, height: px }}
          data-down={active}
          data-live={live}
          data-idle={view.state === 'open' && !active}
          aria-label={t(label)}
          aria-disabled={!view.canPress || undefined}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            lastPointerAt.current = e.timeStamp;
            if (tapMode || !view.canPress || active || (e.pointerType === 'mouse' && e.button !== 0)) return;
            pointer.current = e.pointerId;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            begin('holding');
          }}
          onPointerMove={(e) => {
            if (pointer.current === e.pointerId && !inside(e.clientX, e.clientY)) cancel(true);
          }}
          onPointerUp={(e) => {
            lastPointerAt.current = e.timeStamp;
            if (pointer.current === e.pointerId) cancel(true);
          }}
          onPointerCancel={(e) => {
            if (pointer.current === e.pointerId) cancel(false);
          }}
          onClick={(e) => {
            // A click with no pointer before it comes from a keyboard, a switch or a screen reader: one tap fills.
            const byPointer = e.detail > 0 && e.timeStamp - lastPointerAt.current < 700;
            if (!tapMode && byPointer) return;
            if (phase === 'filling') cancel(false);
            else if (view.canPress && !active) begin('filling');
          }}
        >
          <PadFace
            state={view.state} print={view.pending} earlier={view.mineFromEarlier} canPress={view.canPress} active={active}
            stamped={stamped} partnerHolding={partnerHolding} mineColor={mineColor} theirColor={theirColor} meeting={party?.key}
          />
        </button>
      </div>
      <div className="flex min-h-11 max-w-[17.5rem] flex-col items-center gap-1 text-center">
        <p className="text-[0.95rem] leading-snug text-ink-2" role="status" aria-live="polite">
          {active && <span className="sr-only">{t('paw.holding.aria')}. </span>}
          {t(caption, { partner: name })}
        </p>
        {view.metToday && view.state === 'open' && (
          <span className="flex" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 48 48"><g fill={mineColor}><PawShape /></g></svg>
            <svg width="20" height="20" viewBox="0 0 48 48" className="-ml-1"><g fill={theirColor}><PawShape /></g></svg>
          </span>
        )}
        {!tapMode && slipsToday >= 2 && view.canPress && !active && (
          <span className="flex flex-wrap items-center justify-center gap-x-2 text-sm text-ink-2">
            {t('paw.tapOffer')}
            <button type="button" className="min-h-11 px-2 font-bold text-primary underline underline-offset-4" onClick={() => setTapMode(true)}>
              {t('btn.tapInstead')}
            </button>
          </span>
        )}
        {party?.receipt && <RewardChips key={party.key} anchor="inline" receipt={{ ...party.receipt, quiet: false }} />}
      </div>
    </div>
  );
}

export interface PadFaceProps {
  state: PawPadState;
  /** My hold is saved but not resolved: show my print next to a waiting one. */
  print?: boolean;
  earlier?: boolean;
  canPress: boolean;
  active?: boolean;
  stamped?: boolean;
  partnerHolding?: boolean;
  mineColor: string;
  theirColor: string;
  /** Set while the prints have just met; a new value plays the ripple again. */
  meeting?: string;
}

/** Everything drawn inside the pad: sand, prints and rings. */
export function PadFace({
  state, print = false, earlier = false, canPress, active = false, stamped = false, partnerHolding = false, mineColor, theirColor, meeting,
}: PadFaceProps) {
  const met = state === 'complete';
  const showMine = met || state === 'mine-waiting' || print;
  const showTheirs = met || state === 'theirs-waiting';
  return (
    <>
      <span className="mr-pad__sand absolute inset-0 rounded-full" />
      <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <g fill="none" stroke="var(--oh-line-strong)" strokeWidth="1.2" opacity="0.28" strokeLinecap="round">
          <path d="M27 88Q38 82 49 88T71 88" /><path d="M58 98Q67 93 76 98T94 97" /><path d="M31 30Q38 26 45 30" />
        </g>
        {!showMine && !showTheirs && !active && (
          <g className="mr-pad__hint" fill="var(--oh-line-strong)" opacity="0.55" style={{ transformOrigin: '60px 60px' }}>
            <g transform="translate(36 36)"><PawShape /></g>
          </g>
        )}
        {active && !showMine && (
          <g fill={mineColor} opacity="0.35"><g transform={showTheirs ? 'translate(13 37)' : 'translate(36 36)'}><PawShape /></g></g>
        )}
        {showTheirs && (
          <g className="mr-print" style={{ transform: `translate(${met ? 57 : 61}px, 37px) rotate(${met ? 9 : 5}deg)` }}>
            <g className="mr-glow" fill={theirColor} style={{ color: theirColor }}><PawShape /></g>
          </g>
        )}
        {showMine && (
          <g
            className="mr-print"
            style={{ transform: `translate(${met ? 15 : 11}px, 37px) rotate(${met ? -9 : -5}deg)`, opacity: earlier ? 0.62 : 1 }}
          >
            <g className={stamped ? 'mr-glow mr-print--stamp' : 'mr-glow'} fill={mineColor} style={{ color: mineColor, transformOrigin: '24px 28px' }}><PawShape /></g>
          </g>
        )}
        {(canPress || active) && <circle cx="60" cy="60" r="55" fill="none" stroke="var(--oh-line-strong)" strokeWidth="2" strokeDasharray="1.5 6" strokeLinecap="round" opacity="0.7" />}
        {partnerHolding && (
          <circle className="mr-partner-ring" cx="60" cy="60" r="64" fill="none" stroke={theirColor} strokeWidth="4" />
        )}
        <circle
          className="mr-ring" data-filling={active} cx="60" cy="60" r="55" pathLength="100" fill="none" stroke={mineColor}
          strokeWidth="7" strokeLinecap="round"
          style={{
            strokeDashoffset: active ? 0 : 100,
            opacity: active ? 1 : 0,
            transition: active
              ? `stroke-dashoffset ${RHYTHM.paw.holdMs}ms linear`
              : `stroke-dashoffset ${stamped ? 0 : RHYTHM.paw.drainMs}ms ease-out, opacity 80ms linear ${stamped ? 0 : RHYTHM.paw.drainMs}ms`,
          }}
        />
      </svg>
      {meeting && <span className="mr-ripple" key={meeting} />}
    </>
  );
}
