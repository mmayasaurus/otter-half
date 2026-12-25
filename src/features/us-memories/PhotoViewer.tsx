// Full-screen photos (spec 3.7): swipe or use the buttons; a tap hides the buttons.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { prefersReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, EmptyState, IconButton, cx } from '@/core/ui';
import { COPY } from './copy';
import { useAbout, useDriftwood } from './hooks';
import { shotsOf, type Shot } from './photos';
import { useSettled } from './Timeline';

export function PhotoViewer({ kid, start }: { kid: string; start: number }): ReactElement {
  const nav = useNav();
  const { byId } = useDriftwood();
  const k = byId.get(kid);
  const { meta, item } = useAbout(kid);
  const shots = shotsOf(k?.photos, meta, item);
  const settled = useSettled(shots.length > 0);
  const n = Math.min(Math.max(0, start), Math.max(0, shots.length - 1));
  const [chrome, setChrome] = useState(true);
  const row = useRef<HTMLDivElement>(null);
  const placed = useRef(false);

  const show = (to: number, smooth = true): void => {
    const el = row.current;
    el?.scrollTo({ left: to * el.clientWidth, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'instant' });
  };
  useEffect(() => {
    if (placed.current || shots.length === 0) return;
    placed.current = true;
    show(n, false);
  });
  const onScroll = (): void => {
    const el = row.current;
    if (!el || !el.clientWidth) return;
    const at = Math.round(el.scrollLeft / el.clientWidth);
    if (at !== n && Math.abs(el.scrollLeft - at * el.clientWidth) < 4) nav.go(`/keepsake/${encodeURIComponent(kid)}/photo/${at}`, { replace: true });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'ArrowRight') show(n + 1);
      if (e.key === 'ArrowLeft') show(n - 1);
      if (e.key === 'Escape') nav.back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (shots.length === 0) {
    return (
      <div className="dw-viewer fixed inset-0 z-40 grid place-items-center p-6">
        {settled ? <EmptyState icon="🌫️" title={COPY.gone} action={<Button onClick={() => nav.back()}>Close</Button>} /> : null}
      </div>
    );
  }
  const controls = cx('transition-opacity duration-150', chrome ? 'opacity-100' : 'pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100');
  return (
    <div className="dw-viewer fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={`Photos from ${k?.title ?? 'Driftwood'}`}>
      <div ref={row} onScroll={onScroll} className="dw-row flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden" onClick={() => setChrome((c) => !c)}>
        {shots.map((s, i) => <Page key={s.id} shot={s} near={Math.abs(i - n) <= 1} alt={`Photo ${i + 1} of ${shots.length} from ${k?.title ?? 'Driftwood'}`} />)}
      </div>
      <div className={cx('absolute inset-x-0 top-0 flex items-center justify-between px-3 pt-[max(0.75rem,env(safe-area-inset-top))]', controls)}>
        <span className="rounded-pill bg-surface px-3 py-1.5 text-sm font-bold text-ink shadow-card" role="status" aria-label={`Photo ${n + 1} of ${shots.length}`}>{n + 1} of {shots.length}</span>
        <IconButton label="Close" icon={X} variant="soft" className="shadow-card" onClick={() => nav.back()} />
      </div>
      {shots.length > 1 ? (
        <div className={cx('absolute inset-x-0 bottom-0 flex justify-center gap-6 pb-[max(1.25rem,env(safe-area-inset-bottom))]', controls)}>
          <IconButton label="Previous photo" icon={ChevronLeft} variant="soft" size="lg" disabled={n === 0} onClick={() => show(n - 1)} />
          <IconButton label="Next photo" icon={ChevronRight} variant="soft" size="lg" disabled={n === shots.length - 1} onClick={() => show(n + 1)} />
        </div>
      ) : null}
    </div>
  );
}

function Page({ shot, near, alt }: { shot: Shot; near: boolean; alt: string }): ReactElement {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  return (
    <div className="relative grid h-full w-full flex-none snap-center place-items-center">
      {state === 'failed' ? (
        <div className="flex flex-col items-center gap-3 rounded-card bg-surface p-6 text-center">
          <p className="font-semibold text-ink">{COPY.photoGone}</p>
          <Button variant="secondary" onClick={(e) => { e.stopPropagation(); setState('loading'); setAttempt((x) => x + 1); }}>Try again</Button>
        </div>
      ) : (
        <>
          <img src={shot.thumb} alt="" aria-hidden="true" className="absolute inset-0 size-full object-contain" />
          {near || state === 'ready' ? (
            <img key={attempt} src={shot.full} alt={alt} decoding="async" onLoad={() => setState('ready')} onError={() => setState('failed')}
              className={cx('absolute inset-0 size-full object-contain transition-opacity duration-150', state === 'ready' ? 'opacity-100' : 'opacity-0')} />
          ) : null}
        </>
      )}
    </div>
  );
}
