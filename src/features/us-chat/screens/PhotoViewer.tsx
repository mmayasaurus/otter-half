// Full-screen photos: swipe between them, pinch or double-tap to zoom, drag down to close (spec 3.4).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactElement, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Download, ImageOff, MessageCircle, Minus, Plus, X } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { blobs } from '@/core/sdk';
import { Button, cx, formatDay, toast } from '@/core/ui';
import type { Msg, PhotoRef } from '../model';
import { t } from '../content/copy';
import { background } from '../data/env';
import { isDoubleTap } from '../logic/gesture';
import { ZOOM_MAX, ZOOM_TAP, clampView, zoomAt } from '../logic/zoom';
import type { View } from '../logic/zoom';

export interface ViewerPhoto { key: string; msg: Msg; n: number; photo: PhotoRef }

const FLAT: View = { s: 1, x: 0, y: 0 };
const TURN_PX = 70;
const CLOSE_PX = 110;
const SETTLE_MS = 220;

function Picture({ photo, alt }: { photo: PhotoRef; alt: string }): ReactElement {
  const [state, setState] = useState<'wait' | 'ok' | 'bad'>('wait');
  const [attempt, setAttempt] = useState(0);
  if (state === 'bad') {
    return (
      <div className="flex flex-col items-center gap-3 px-8 text-center text-white">
        <ImageOff className="size-9" aria-hidden="true" />
        <p>{t('photo.unavailable')}</p>
        <Button
          variant="secondary" size="sm"
          onClick={() => {
            setAttempt(attempt + 1);
            setState('wait');
          }}
        >
          {t('thread.retry')}
        </Button>
      </div>
    );
  }
  return (
    <div className="relative" style={{ aspectRatio: `${photo.w} / ${photo.h}`, width: `min(100%, calc(100dvh * ${photo.w / photo.h}))` }}>
      <img src={blobs.url(photo.thumb)} alt="" className={cx('absolute inset-0 size-full object-cover blur-md transition-opacity', state === 'ok' && 'opacity-0')} draggable={false} />
      <img
        key={attempt} src={blobs.url(photo.id)} alt={alt} draggable={false} onLoad={() => setState('ok')} onError={() => setState('bad')}
        className={cx('absolute inset-0 size-full object-cover transition-opacity duration-200', state === 'wait' && 'opacity-0')}
      />
    </div>
  );
}

const Tool = ({ label, onClick, disabled, children }: { label: string; onClick(): void; disabled?: boolean; children: ReactNode }): ReactElement => (
  <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="grid size-12 place-items-center rounded-pill bg-black/55 text-white transition-transform active:scale-90 disabled:opacity-40">{children}</button>
);

export function PhotoViewer({ photos, index, nameOf, onIndex, onClose, onGoTo }: {
  photos: ViewerPhoto[];
  index: number;
  nameOf(msg: Msg): string;
  onIndex(i: number): void;
  onClose(): void;
  /** only when opened from the gallery */
  onGoTo?(msg: Msg): void;
}): ReactElement {
  const reduced = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<View>(FLAT);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [settling, setSettling] = useState(false);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef<{ x: number; y: number; view: View; gap: number; axis: 'x' | 'y' | null; moved: boolean } | null>(null);
  const lastTap = useRef(0);
  const current = photos[index]!;

  const size = (): { w: number; h: number } => ({ w: stage.current?.clientWidth ?? 1, h: stage.current?.clientHeight ?? 1 });
  const turn = useCallback((by: -1 | 1): void => {
    if (!photos[index + by]) {
      setSettling(true);
      setDrag({ x: 0, y: 0 });
      return;
    }
    const go = (): void => {
      setSettling(false);
      setDrag({ x: 0, y: 0 });
      setView(FLAT);
      onIndex(index + by);
    };
    if (reduced) {
      go();
      return;
    }
    setSettling(true);
    setDrag({ x: -by * (stage.current?.clientWidth ?? 0), y: 0 });
    setTimeout(go, SETTLE_MS);
  }, [index, onIndex, photos, reduced]);

  useEffect(() => {
    const before = document.activeElement;
    first.current?.focus();
    return () => {
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') turn(-1);
      else if (e.key === 'ArrowRight') turn(1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose, turn]);

  const local = (x: number, y: number): { x: number; y: number } => {
    const r = stage.current!.getBoundingClientRect();
    return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 };
  };
  const begin = (): void => {
    const [a, b] = [...fingers.current.values()];
    if (!a) return;
    start.current = {
      x: b ? (a.x + b.x) / 2 : a.x, y: b ? (a.y + b.y) / 2 : a.y, view, gap: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0, axis: null, moved: start.current?.moved === true || Boolean(b),
    };
  };
  const down = (e: PointerEvent): void => {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (fingers.current.size === 0) start.current = null;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setSettling(false);
    begin();
  };
  const move = (e: PointerEvent): void => {
    const s = start.current;
    if (!s || !fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [a, b] = [...fingers.current.values()];
    if (a && b && s.gap > 0) {
      const mid = local((a.x + b.x) / 2, (a.y + b.y) / 2);
      setView(clampView(zoomAt(s.view, s.view.s * (Math.hypot(a.x - b.x, a.y - b.y) / s.gap), mid.x, mid.y), size(), current.photo));
      return;
    }
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.hypot(dx, dy) > 8) s.moved = true;
    if (view.s > 1.01) {
      setView(clampView({ s: s.view.s, x: s.view.x + dx, y: s.view.y + dy }, size(), current.photo));
      return;
    }
    if (!s.axis && s.moved) s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (s.axis === 'x') setDrag({ x: photos[index + (dx < 0 ? 1 : -1)] ? dx : dx / 4, y: 0 });
    else if (s.axis === 'y') setDrag({ x: 0, y: Math.max(0, dy) });
  };
  const zoomTo = (s: number, x = 0, y = 0): void => {
    setSettling(!reduced);
    setView((v) => clampView(zoomAt(v, s, x, y), size(), current.photo));
  };
  const up = (e: PointerEvent): void => {
    if (!fingers.current.delete(e.pointerId)) return;
    if (fingers.current.size > 0) {
      begin();
      return;
    }
    const s = start.current;
    if (!s) return;
    if (!s.moved) {
      const at = Date.now();
      if (isDoubleTap(lastTap.current, at)) {
        lastTap.current = 0;
        const p = local(e.clientX, e.clientY);
        zoomTo(view.s > 1.01 ? 1 : ZOOM_TAP, p.x, p.y);
      } else {
        lastTap.current = at;
      }
      return;
    }
    if (view.s > 1.01) return;
    if (drag.y > CLOSE_PX) onClose();
    else if (Math.abs(drag.x) > TURN_PX) turn(drag.x < 0 ? 1 : -1);
    else {
      setSettling(true);
      setDrag({ x: 0, y: 0 });
    }
  };

  const save = async (): Promise<void> => {
    const res = await fetch(blobs.url(current.photo.id));
    if (!res.ok) throw new Error(`photo answered ${res.status}`);
    const blob = await res.blob();
    const file = new File([blob], `chat-photo-${current.n + 1}.jpg`, { type: blob.type || 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) throw error;
      }
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const ease = settling && !reduced ? `transform ${SETTLE_MS}ms var(--ease-glide)` : 'none';
  const alt = (p: ViewerPhoto): string => p.msg.d.text || t('photo.alt', { name: nameOf(p.msg), day: formatDay(p.msg.d.at) });
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Photo ${index + 1} of ${photos.length}`} className="fixed inset-0 z-50 select-none overflow-hidden bg-black text-white">
      <div
        ref={stage} className="absolute inset-0 touch-none" style={{ opacity: 1 - Math.min(0.6, drag.y / 500) }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      >
        {photos.map((p, i) => {
          if (Math.abs(i - index) > 1) return null;
          const here = i === index;
          const slide: CSSProperties = { transform: `translate3d(calc(${(i - index) * 100}% + ${drag.x}px), ${drag.y}px, 0)`, transition: ease };
          return (
            <div key={p.key} className="absolute inset-0" style={slide} aria-hidden={here ? undefined : true} inert={!here}>
              <div className="grid size-full place-items-center" style={{ transform: here ? `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.s})` : undefined, transition: ease }}>
                <Picture photo={p.photo} alt={alt(p)} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3 pt-[max(0.75rem,env(safe-area-inset-top))] [&>*]:pointer-events-auto">
        <button ref={first} type="button" aria-label="Close" onClick={onClose} className="grid size-12 place-items-center rounded-pill bg-black/55 text-white"><X className="size-6" aria-hidden="true" /></button>
        {photos.length > 1 ? <span className="nums rounded-pill bg-black/55 px-3 py-1.5 text-sm font-bold">{index + 1} / {photos.length}</span> : null}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {current.msg.d.text && view.s <= 1.01 ? <p className="line-clamp-3 max-w-md rounded-card bg-black/55 px-3.5 py-2 text-center text-[0.9375rem] [overflow-wrap:anywhere]">{current.msg.d.text}</p> : null}
        <div className="pointer-events-auto flex gap-2.5">
          <Tool label="Zoom out" disabled={view.s <= 1.01} onClick={() => zoomTo(view.s / 1.6)}><Minus className="size-6" aria-hidden="true" /></Tool>
          <Tool label="Zoom in" disabled={view.s >= ZOOM_MAX - 0.01} onClick={() => zoomTo(view.s * 1.6)}><Plus className="size-6" aria-hidden="true" /></Tool>
          <Tool label="Save" onClick={() => background('saving a photo', save().catch((error: unknown) => {
            toast(t('photo.unavailable'));
            throw error;
          }))}><Download className="size-6" aria-hidden="true" /></Tool>
          {onGoTo ? <Tool label="Go to message" onClick={() => onGoTo(current.msg)}><MessageCircle className="size-6" aria-hidden="true" /></Tool> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
