// The sheet and its tools, used by a doodle on the board and by a doodle note alike (spec 3.6, 3.7, 4.5–4.10).
// Pointer moves never touch React: they mark a canvas dirty and one frame paints it.
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type ReactNode, type Ref } from 'react';
import { Check, Eraser, Redo2, Undo2 } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { createInput } from '@/core/gamekit';
import { newId, now, type Member } from '@/core/sdk';
import { Avatar, Button, cx, confirmDialog, toast, useKeyboardInset } from '@/core/ui';
import { encodePoints } from './codec';
import { useBoard } from './context';
import { COPY } from './content/copy';
import { PAPER, PAPER_H, PAPER_W, PENS, WIDTHS } from './inks';
import type { StrokeStore } from './inkStore';
import type { LiveLink } from './live';
import { clearCanvas, createPainter, drawStroke, fitCanvas, paperContext, type Painter } from './paint';
import { RAW_CAP, simplifyStroke } from './simplify';
import { ROOM_CHIP_FROM, STROKE_CAP, roomLeft, undoTarget, visible } from './strokes';
import type { PenId, Pt, WidthId } from './types';

const MIN_STEP = 2;
const HOLD_MS = 4000;
const FOLLOW = [1, 0.6, 0.35] as const;

export interface PadHandle {
  clear(): Promise<void>;
}

interface Line {
  pointer: number;
  pen: PenId | 'eraser';
  w: WidthId;
  pts: Pt[];
}

const clampTo = (v: number, max: number): number => Math.min(max, Math.max(0, v));

/** Paper and canvases. Everything else on the screen is around it. */
export function usePad(store: StrokeStore, link: LiveLink | null, onCommit: () => void) {
  const { me, prefs } = useBoard();
  const [erasing, setErasing] = useState(false);
  const [redoable, setRedoable] = useState<string[]>([]);
  const target = undoTarget(store.rows, me.id);
  const strokes = useMemo(() => visible(store.rows), [store.rows]);
  const room = roomLeft(store.rows);

  const undo = (): void => {
    if (!target) return;
    store.hide(target, true);
    setRedoable((r) => [...r, target]);
    sfx.play('slide', { volume: 0.4 });
    haptics.tap();
  };
  const redo = (): void => {
    const id = redoable.at(-1);
    if (!id) return;
    store.hide(id, false);
    setRedoable((r) => r.slice(0, -1));
    sfx.play('slide', { volume: 0.4 });
    haptics.tap();
  };
  const commit = (line: Line): string => {
    const id = newId();
    store.put(id, { by: me.id, at: now(), pen: line.pen, w: line.w, p: encodePoints(simplifyStroke(line.pts)) });
    if (redoable.length > 0) {
      store.drop(redoable);
      setRedoable([]);
    }
    onCommit();
    return id;
  };
  return { strokes, room, erasing, setErasing, canUndo: target !== null, canRedo: redoable.length > 0, undo, redo, commit, link, store, pen: erasing ? ('eraser' as const) : prefs.pen, w: prefs.w, follow: FOLLOW[prefs.smooth] };
}
export type PadState = ReturnType<typeof usePad>;

export function PadSheet({ pad, hint, label, partner, sending = false, handle }: {
  pad: PadState;
  hint: string;
  label: string;
  /** Whose pen tip rides on the live layer. */
  partner: Member | null;
  sending?: boolean;
  handle?: Ref<PadHandle>;
}): ReactElement {
  const { me } = useBoard();
  const still = useReducedMotion();
  const keyboard = useKeyboardInset();
  const stage = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLCanvasElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [away, setAway] = useState<HTMLCanvasElement | null>(null);
  const [touched, setTouched] = useState(false);

  const latest = useRef({ pad, width });
  latest.current = { pad, width };
  const painter = useRef<Painter | null>(null);
  const line = useRef<Line | null>(null);
  /** My finished strokes until their documents are on the paper: no blink in between. */
  const held = useRef(new Map<string, Line>());
  const dirty = useRef({ base: true, top: true });
  const frame = useRef(0);

  const paint = useCallback(() => {
    frame.current = 0;
    const [below, above] = [base.current, top.current];
    const { pad: p, width: w } = latest.current;
    if (!below || !above || w === 0) return;
    painter.current ??= createPainter(below);
    const brush = painter.current;
    if (dirty.current.base) {
      dirty.current.base = false;
      brush.sync(p.strokes);
      for (const id of held.current.keys()) if (brush.has(id)) held.current.delete(id);
      p.link?.remote.settle(brush.has);
      dirty.current.top = true;
    }
    if (!dirty.current.top) return;
    dirty.current.top = false;
    clearCanvas(above);
    const ctx = paperContext(above);
    if (!ctx) return;
    for (const s of p.link?.remote.strokes() ?? []) drawStroke(ctx, s.pts, s.pen, s.w);
    for (const s of held.current.values()) drawStroke(ctx, s.pts, s.pen, s.w);
    if (line.current) drawStroke(ctx, line.current.pts, line.current.pen, line.current.w);
    const at = p.link?.remote.tip();
    if (tip.current) {
      tip.current.style.opacity = at?.down ? '1' : '0';
      if (at) tip.current.style.transform = `translate3d(${(at.x * w) / PAPER_W}px, ${(at.y * w) / PAPER_W}px, 0)`;
    }
  }, []);
  const mark = useCallback((which: 'base' | 'top') => {
    dirty.current[which] = true;
    frame.current ||= requestAnimationFrame(paint);
  }, [paint]);

  useEffect(() => mark('base'), [pad.strokes, mark]);
  useEffect(() => pad.link?.listen(() => mark('top')), [pad.link, mark]);
  useEffect(() => () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  }, []);

  // The sheet takes the room there is. While the keyboard is up it keeps its size and is simply covered.
  const typing = keyboard > 0;
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el || typing) return;
    const fit = (): void => setWidth(Math.max(120, Math.floor(Math.min(el.clientWidth - 16, (el.clientHeight - 16) / 1.25))));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [typing]);
  useLayoutEffect(() => {
    if (!base.current || !top.current || width === 0) return;
    if (fitCanvas(base.current, width)) painter.current?.reset();
    fitCanvas(top.current, width);
    mark('base');
  }, [width, mark]);

  useEffect(() => {
    const el = top.current;
    if (!el) return;
    const toPaper = (e: { x: number; y: number }): Pt => {
      const k = PAPER_W / latest.current.width;
      return { x: clampTo(e.x * k, PAPER_W), y: clampTo(e.y * k, PAPER_H) };
    };
    const finish = (): void => {
      const done = line.current;
      line.current = null;
      if (!done) return;
      const { pad: p } = latest.current;
      const id = p.commit(done);
      held.current.set(id, done);
      setTimeout(() => held.current.delete(id) && mark('top'), HOLD_MS); // refused, or undone before it was painted
      p.link?.end(id);
      mark('top');
    };
    const input = createInput(el, {
      coalesced: true, keyboard: false, longPressMs: 0,
      onDown(e) {
        if (line.current) return; // the first finger draws; a palm does not
        const { pad: p } = latest.current;
        if (p.room === 0) {
          haptics.medium();
          toast(COPY.padFull, { tone: 'warn', key: 'us-board.pad-full' });
          return;
        }
        const at = toPaper(e);
        line.current = { pointer: e.id, pen: p.pen, w: p.w, pts: [at] };
        p.link?.begin(p.pen, p.w);
        p.link?.add(at);
        setTouched(true);
        mark('top');
      },
      onMove(e) {
        const l = line.current;
        if (!l || l.pointer !== e.id) return;
        const { pad: p } = latest.current;
        const raw = toPaper(e);
        const prev = l.pts[l.pts.length - 1];
        const at = { x: prev.x + (raw.x - prev.x) * p.follow, y: prev.y + (raw.y - prev.y) * p.follow };
        if (Math.hypot(at.x - prev.x, at.y - prev.y) < MIN_STEP) return;
        l.pts.push(at);
        p.link?.add(at);
        mark('top');
        if (l.pts.length < RAW_CAP) return;
        finish();
        if (latest.current.pad.room <= 1) return;
        line.current = { ...l, pts: [at] };
        p.link?.begin(l.pen, l.w);
        p.link?.add(at);
      },
      onUp(e) {
        const l = line.current;
        if (!l || l.pointer !== e.id) return;
        // smoothing trails the finger: close the gap where it lifted
        const end = toPaper(e);
        const prev = l.pts[l.pts.length - 1];
        if (Math.hypot(end.x - prev.x, end.y - prev.y) >= MIN_STEP) {
          l.pts.push(end);
          latest.current.pad.link?.add(end);
        }
        finish();
      },
      onCancel(e) {
        if (line.current?.pointer !== e.id) return;
        line.current = null;
        latest.current.pad.link?.cancel();
        mark('top');
      },
    });
    return () => input.destroy();
  }, [mark]);

  useImperativeHandle(handle, () => ({
    async clear() {
      const p = latest.current.pad;
      if (p.strokes.length === 0) return;
      const theirs = partner !== null && p.strokes.some((s) => s.by !== me.id);
      if (theirs) {
        const sure = await confirmDialog({ title: 'Clear the whole page?', body: `That clears ${partner.name}'s ink too. Undo brings it all back.`, confirmLabel: 'Clear page', cancelLabel: 'Keep drawing' });
        if (!sure) return;
      }
      const el = base.current;
      if (el && !still) {
        const copy = document.createElement('canvas');
        copy.width = el.width;
        copy.height = el.height;
        copy.getContext('2d')?.drawImage(el, 0, 0);
        setAway(copy);
        setTimeout(() => setAway(null), 300);
      }
      const id = newId();
      p.store.put(id, { by: me.id, at: now(), k: 'clear' });
      sfx.play('whoosh');
      toast('Page cleared', { key: 'us-board.clear', duration: 6000, action: { label: 'Undo', onClick: () => latest.current.pad.store.hide(id, true) } });
    },
  }), [me.id, partner, still]);

  const blank = pad.strokes.length === 0 && !touched && !pad.store.loading;
  return (
    <div ref={stage} className="relative grid min-h-0 flex-1 place-items-center overflow-hidden" data-still={still || undefined}>
      <div
        className={cx('usb-paper relative overflow-hidden rounded-card shadow-card', sending && 'usb-send')}
        style={{ width, height: width * 1.25, background: PAPER }} data-paper data-strokes={pad.strokes.length}
      >
        <canvas ref={base} aria-hidden="true" className="absolute inset-0 h-full w-full" />
        {away && <span ref={(el) => void el?.replaceChildren(away)} className="usb-ink-away absolute inset-0 [&>canvas]:h-full [&>canvas]:w-full" aria-hidden="true" />}
        <canvas ref={top} role="img" aria-label={label} className="absolute inset-0 h-full w-full touch-none" />
        {blank && <p className="pointer-events-none absolute inset-x-8 top-[42%] text-center font-display text-lg italic opacity-45" style={{ color: PENS[0].value }}>{hint}</p>}
        {partner && pad.link && (
          <div ref={tip} data-tip className={cx('pointer-events-none absolute left-0 top-0', !still && 'transition-opacity duration-[1200ms]')} style={{ opacity: 0 }} aria-hidden="true">
            <span className="absolute -left-1.5 -top-1.5 h-3 w-3 rounded-full border-2" style={{ borderColor: partner.color }} />
            <span className="absolute -top-7 left-2"><Avatar member={partner} size={20} decorative /></span>
          </div>
        )}
      </div>
    </div>
  );
}

function RoundTool({ label, active, disabled, onClick, children, ...rest }: { label: string; active?: boolean; disabled?: boolean; onClick(): void; children: ReactNode; role?: 'radio' }): ReactElement {
  const state = rest.role === 'radio' ? { 'aria-checked': active } : active === undefined ? {} : { 'aria-pressed': active };
  return (
    <button
      type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} {...rest} {...state}
      className={cx(
        'grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink transition-transform duration-100 active:scale-90 disabled:opacity-35 motion-reduce:transition-none [&_svg]:h-5 [&_svg]:w-5',
        active ? 'bg-primary-soft ring-2 ring-primary' : 'bg-surface-2',
      )}
    >
      {children}
    </button>
  );
}

export function PadTools({ pad, onFresh }: { pad: PadState; onFresh?: () => void }): ReactElement {
  const { prefs, setPrefs } = useBoard();
  const [hop, setHop] = useState<PenId | null>(null);
  const left = prefs.hand === 'left';
  const full = pad.room === 0;
  const chip = !full && (pad.strokes.length >= ROOM_CHIP_FROM || pad.room <= STROKE_CAP - ROOM_CHIP_FROM);
  return (
    <div className="flex flex-col gap-2">
      {full && (
        <div role="status" className="flex items-center gap-3 rounded-card bg-warn-soft px-4 py-3 text-sm text-ink">
          <span className="flex-1">{COPY.padFull}</span>
          {onFresh && <Button size="sm" onClick={onFresh}>New doodle</Button>}
        </div>
      )}
      {chip && <p role="status" className="self-center rounded-pill bg-warn-soft px-3 py-1 text-sm font-semibold text-ink">{pad.room} {pad.room === 1 ? 'stroke' : 'strokes'} of room left</p>}
      <div className={cx('flex items-center justify-between gap-1', left && 'flex-row-reverse')}>
        <div className={cx('flex gap-1.5', left && 'flex-row-reverse')}>
          <RoundTool label="Undo" disabled={!pad.canUndo} onClick={pad.undo}><Undo2 aria-hidden="true" /></RoundTool>
          <RoundTool label="Redo" disabled={!pad.canRedo} onClick={pad.redo}><Redo2 aria-hidden="true" /></RoundTool>
          <RoundTool label="Eraser" active={pad.erasing} onClick={() => { pad.setErasing(!pad.erasing); haptics.tap(); }}><Eraser aria-hidden="true" /></RoundTool>
        </div>
        <div role="radiogroup" aria-label="Line width" className="flex gap-1.5">
          {WIDTHS.map((w, i) => (
            <RoundTool key={w.id} role="radio" label={w.label} active={prefs.w === w.id} onClick={() => { setPrefs({ w: w.id }); haptics.tap(); }}>
              <span className="rounded-full bg-current" style={{ width: [5, 10, 18][i], height: [5, 10, 18][i] }} />
            </RoundTool>
          ))}
        </div>
      </div>
      <div role="radiogroup" aria-label="Pen colour" className="flex items-center justify-between">
        {PENS.map((pen) => {
          const chosen = !pad.erasing && prefs.pen === pen.id;
          return (
            <button
              key={pen.id} type="button" role="radio" aria-checked={chosen} aria-label={pen.label} title={pen.label}
              onClick={() => {
                pad.setErasing(false);
                setPrefs({ pen: pen.id });
                setHop(pen.id);
                haptics.tap();
              }}
              onAnimationEnd={() => setHop(null)}
              className={cx('grid h-11 w-11 place-items-center rounded-full transition-transform duration-150 motion-reduce:transition-none', chosen && '-translate-y-1', hop === pen.id && 'usb-hop')}
            >
              <span className={cx('grid h-9 w-9 place-items-center rounded-full border-2 shadow-card', chosen && 'ring-3 ring-primary')} style={{ background: pen.value, color: PAPER, borderColor: PAPER }}>
                {chosen && <Check aria-hidden="true" className="h-5 w-5" strokeWidth={3.2} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
