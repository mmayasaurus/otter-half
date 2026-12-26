// A small, silent offer above the tab bar, at most once per session. "Tell me more" opens the sheet; nothing else does.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { X } from 'lucide-react';
import { defineStrings, LABEL } from '@/core/copy';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { IconButton } from '@/core/ui';
import { PUSH_CLIENT_CONFIG } from '../config';
import { offerStore, usePushSnapshot } from '../runtime';
import { STRINGS } from '../strings';
import { SignalLamp } from './lamp';
import { WiredExplainer } from './PushExplainerSheet';

const t = defineStrings(STRINGS);
const LEAVE_MS = 160;

export function OfferChipView({ onMore, onLeave, stayMs = PUSH_CLIENT_CONFIG.offers.chipMs }: { onMore(): void; onLeave(): void; stayMs?: number }) {
  const still = useReducedMotion();
  const [held, setHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const left = useRef(stayMs);

  // The clock stands still while the chip is touched or focused.
  useEffect(() => {
    if (held || leaving) return;
    const from = performance.now();
    const timer = setTimeout(() => setLeaving(true), left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(1_000, left.current - (performance.now() - from));
    };
  }, [held, leaving]);

  const gone = useRef(onLeave);
  gone.current = onLeave;
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => gone.current(), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  const hold = useCallback(() => setHeld(true), []);
  const letGo = useCallback(() => setHeld(false), []);
  return (
    <div
      role="status" className="ps-chip pointer-events-auto flex w-full max-w-[25rem] items-center gap-2.5 rounded-card border border-line bg-surface py-2 pl-3 pr-1.5 shadow-pop"
      data-still={still} data-leaving={leaving}
      onPointerDown={hold} onPointerUp={letGo} onPointerCancel={letGo} onPointerLeave={letGo} onFocus={hold} onBlur={letGo}
    >
      <SignalLamp size={36} wink />
      <div className="min-w-0 flex-1">
        <p className="text-[0.95rem] font-bold leading-snug text-ink">{t('signal.chip.line')}</p>
        <button type="button" className="-mb-2 -ml-2 inline-flex min-h-11 items-center rounded-control px-2 text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4" onClick={onMore}>
          {t('signal.chip.more')}
        </button>
      </div>
      <IconButton label={LABEL.close} icon={X} className="self-start" onClick={() => setLeaving(true)} />
    </div>
  );
}

/** Mounted once by the shell. Waits until the member is out of a game before it shows up. */
export function PushOfferChip() {
  const { chip, sheet } = useSyncExternalStore(offerStore.subscribe, offerStore.get, offerStore.get);
  const { state } = usePushSnapshot();
  const visible = useNav().featureId === null && chip && state === 'not-asked'; // switched on elsewhere: nothing to offer
  useEffect(() => {
    if (visible) offerStore.chipShown();
  }, [visible]);

  if (sheet) return <WiredExplainer moment="first-turn" onDone={offerStore.closeSheet} />;
  if (!visible) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 flex justify-center px-3 pb-safe" style={{ zIndex: 'var(--oh-z-float)' }}>
      {/* the tab bar's height plus a gap */}
      <div className="mb-[4.4rem] flex w-full justify-center">
        <OfferChipView onMore={offerStore.open} onLeave={offerStore.dismiss} />
      </div>
    </div>
  );
}

export default PushOfferChip;
