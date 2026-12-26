import { useEffect, useRef, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import type { OtterLook } from '@/core/sdk';
import { sfx } from '@/core/fx';
import { OtterAvatar } from '@/core/ui';

const HOLD_MS = 600;

/** Covers the whole screen between two turns on one phone. Everything beneath is neither painted nor read out. */
export function Curtain({ toName, onReady, look }: { toName: string; onReady(): void; look?: OtterLook }): ReactElement {
  const [holding, setHolding] = useState(false);
  const cover = useRef<HTMLDivElement>(null);
  const latest = useRef(onReady);
  latest.current = onReady;

  useEffect(() => {
    // hide everything else on the page while the curtain is down, and give it back exactly as it was
    const hidden = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== cover.current);
    const was = hidden.map((el) => ({ el, aria: el.getAttribute('aria-hidden'), visibility: el.style.visibility }));
    for (const el of hidden) {
      el.setAttribute('aria-hidden', 'true');
      el.style.visibility = 'hidden';
    }
    cover.current?.querySelector('button')?.focus();
    return () => {
      for (const { el, aria, visibility } of was) {
        if (aria === null) el.removeAttribute('aria-hidden');
        else el.setAttribute('aria-hidden', aria);
        el.style.visibility = visibility;
      }
    };
  }, []);

  useEffect(() => {
    if (!holding) return;
    const timer = setTimeout(() => {
      sfx.play('flip');
      latest.current();
    }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [holding]);

  const start = (): void => setHolding(true);
  const stop = (): void => setHolding(false);
  return createPortal(
    <div ref={cover} role="dialog" aria-modal="true" aria-label={`Pass the phone to ${toName}`} className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-bg p-8 text-center text-ink">
      <OtterAvatar look={look} size={128} mood="happy" />
      <h2 className="font-display text-2xl break-words">Pass the phone to {toName}</h2>
      <button
        type="button" onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onBlur={stop}
        onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && start()} onKeyUp={stop} onContextMenu={(e) => e.preventDefault()}
        className="relative min-h-14 max-w-full touch-none overflow-hidden rounded-pill bg-primary px-6 py-3 font-bold text-primary-ink select-none"
      >
        <span
          aria-hidden="true" className="absolute inset-0 origin-left bg-primary-ink/25"
          style={{ transform: `scaleX(${holding ? 1 : 0})`, transition: `transform ${holding ? HOLD_MS : 120}ms linear` }}
        />
        <span className="relative">I'm {toName}. Show my hand</span>
      </button>
      <p className="text-sm text-ink-2">Press and hold.</p>
    </div>,
    document.body,
  );
}
