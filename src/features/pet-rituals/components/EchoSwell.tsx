// The breathing scene for echoes. One frame loop reads `sample()` and writes everything that moves through refs;
// React renders only when the words, the otters or a flourish change.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { Otter } from '@/kits/pet-otter-kit';
import type { OtterFace, OtterPose } from '@/kits/pet-otter-kit';
import { BOX, CREST_Y, DUET, LEFT, RIGHT, RIPPLE, SOLO, TROUGH_Y, WATERLINE, baseY, frond, inSteps, quantise, surfacePath, surfaceY, tilt, waterPath } from './swell';
import './rituals.css';

export interface SwellSample {
  /** 0..1 */
  lungs: number;
  /** What the right-hand otter breathes, a hair ahead. Default: `lungs`. */
  ahead?: number;
  /** 0..1 inside the breath in or out. */
  phaseProgress?: number;
  secondsLeft?: number;
  /** 0..1 for the bar across the top. */
  sessionProgress?: number;
}
export interface SwellOtter { memberId: string; echo?: boolean; pose?: OtterPose; face?: OtterFace }
export interface EchoSwellProps {
  /** Read once per frame. */
  sample(): SwellSample;
  left: SwellOtter;
  right?: SwellOtter;
  label: string;
  /** The bar across the top: its accessible text, and a notch at a fraction of it. */
  bar?: { label: string; notch?: number };
  /** Finished breaths while recording: the newest few drift back along the water as rings. */
  rings?: number;
  flourish?: 'ripple' | 'bubble' | 'done';
  className?: string;
  /** Writers for things drawn outside the scene. */
  onFrame?(s: SwellSample): void;
}

interface Store { get(): number; set(v: number): void; on(fn: () => void): () => void }
function breathStore(): Store {
  let value = 0;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(v) { if (v !== value) { value = v; subs.forEach((fn) => fn()); } },
    on(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
  };
}
function Floating({ otter, store, size, facing }: { otter: SwellOtter; store: Store; size: number; facing: 'left' | 'right' }): ReactNode {
  const breath = useSyncExternalStore(store.on, store.get, store.get);
  return (
    <>
      <div className={otter.echo ? 'rt-echo' : undefined}>
        <Otter memberId={otter.memberId} pose={otter.pose ?? 'breathe'} face={otter.face ?? 'calm'} facing={facing} size={size} breath={breath} label="" />
      </div>
      {otter.echo && (
        <svg className="rt-echo-ring" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={47 + breath * 4} fill="none" stroke="var(--rt-foam)" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 6.2" opacity={0.6 + breath * 0.4} />
        </svg>
      )}
    </>
  );
}

const FRONDS = [{ x: 6, flip: 1, ...frond(138) }, { x: 36, flip: -1, ...frond(88) }, { x: 350, flip: -1, ...frond(122) }];
const RINGS_SHOWN = 5;

export function EchoSwell({ sample, left, right, label, bar, rings = 0, flourish, className, onFrame }: EchoSwellProps): ReactNode {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const el = useRef<{ back?: SVGPathElement | null; front?: SVGPathElement | null; line?: SVGPathElement | null; around?: SVGGElement | null; fill?: HTMLDivElement | null }>({});
  const fronds = useRef<(SVGGElement | null)[]>([]);
  const boxes = useRef<(HTMLDivElement | null)[]>([]);
  const stores = useMemo(() => [breathStore(), breathStore()], []);
  const size = right ? DUET.size : SOLO.size;
  const xs = right ? DUET.x : [SOLO.x];

  const live = useRef({ sample, onFrame, scale, xs, size, reduced });
  useLayoutEffect(() => { live.current = { sample, onFrame, scale, xs, size, reduced }; });

  useLayoutEffect(() => {
    const box = root.current;
    if (!box) return;
    const measure = (): void => {
      if (box.clientWidth && box.clientHeight) setScale(Math.min(box.clientWidth / BOX.w, box.clientHeight / BOX.h, 1.5));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    let frame = 0;
    const from = performance.now();
    const draw = (): void => {
      const { sample: read, onFrame: tell, scale: k, xs: at, size: box, reduced: still } = live.current;
      const s = read();
      const lungs = still ? inSteps(s.lungs) : s.lungs;
      const t = still ? 0 : (performance.now() - from) / 1000;
      const amp = still ? 0 : RIPPLE;
      const base = baseY(lungs);
      const { back, front, line, around, fill } = el.current;
      front?.setAttribute('d', waterPath(base, t, amp));
      back?.setAttribute('d', waterPath(base - 11, t * 0.8 + 2.1, amp * 0.8));
      line?.setAttribute('d', surfacePath(base, t, amp));
      around?.setAttribute('transform', `translate(0 ${base.toFixed(1)})`);
      fronds.current.forEach((g, i) => {
        const lean = still ? 0 : Math.sin(t * 0.55 + i * 1.7) * 3.2 + (lungs - 0.5) * 5;
        g?.setAttribute('transform', `translate(${FRONDS[i].x} 318) rotate(${lean.toFixed(2)}) scale(${FRONDS[i].flip} 1)`);
      });
      boxes.current.forEach((node, i) => {
        if (!node || at[i] === undefined) return;
        const y = surfaceY(at[i], base, t, amp) - box * WATERLINE;
        node.style.transform = `translate3d(${((at[i] - box / 2) * k).toFixed(2)}px, ${(y * k).toFixed(2)}px, 0) rotate(${(tilt(at[i], t, amp) * 0.6).toFixed(2)}deg)`;
      });
      if (fill && s.sessionProgress !== undefined) fill.style.transform = `scaleX(${Math.min(1, Math.max(0, s.sessionProgress)).toFixed(4)})`;
      stores[0].set(quantise(lungs));
      stores[1].set(quantise(still ? lungs : s.ahead ?? s.lungs));
      tell?.(s);
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [stores]);

  const px = Math.round(size * scale);
  const otters = right ? [left, right] : [left];
  const shown = Math.min(RINGS_SHOWN, rings);
  return (
    <div ref={root} className={cx('rt rt-swell', className)}>
      <div className="rt-stage" style={{ width: BOX.w * scale, height: BOX.h * scale, marginLeft: (-BOX.w * scale) / 2, marginTop: (-BOX.h * scale) / 2 }}>
        <svg viewBox={`0 0 ${BOX.w} ${BOX.h}`} role="img" aria-label={label}>
          <defs>
            <linearGradient id="rt-front" x1="0" y1="140" x2="0" y2="420" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="var(--rt-water)" /><stop offset="1" stopColor="var(--rt-deep)" />
            </linearGradient>
          </defs>
          <circle cx="288" cy="62" r="40" fill="var(--rt-sun)" opacity="0.35" /><circle cx="288" cy="62" r="25" fill="var(--rt-sun)" />
          <path d="M-255 128H-120C-70 104 -24 112 14 128S66 138 92 154S150 196 214 240V400H-255Z" fill="var(--rt-land)" opacity="0.6" />
          <path d="M615 138H480C440 128 400 140 372 156S316 190 236 240V400H615Z" fill="var(--rt-land)" opacity="0.42" />
          <path ref={(n) => { el.current.back = n; }} fill="var(--rt-back)" />
          <path ref={(n) => { el.current.front = n; }} fill="url(#rt-front)" />
          <g stroke="var(--rt-guide)" strokeWidth="1.5" strokeDasharray="1 7" strokeLinecap="round">
            <line x1={LEFT} x2={RIGHT} y1={CREST_Y} y2={CREST_Y} /><line x1={LEFT} x2={RIGHT} y1={TROUGH_Y} y2={TROUGH_Y} />
          </g>
          <path ref={(n) => { el.current.line = n; }} fill="none" stroke="var(--rt-foam)" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
          {FRONDS.map((f, i) => (
            <g key={f.x} ref={(g) => { fronds.current[i] = g; }} opacity="0.88">
              <path d={f.stalk} fill="none" stroke="var(--rt-kelp)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /><path d={f.blades} fill="var(--rt-kelp)" />
            </g>
          ))}
          <g ref={(g) => { el.current.around = g; }} fill="none" stroke="var(--rt-foam)" strokeWidth="2.5">
            {Array.from({ length: shown }, (_, i) => rings - i).map((n) => <ellipse key={n} className="rt-ring" cx="96" cy="7" rx="20" ry="4.5" />)}
            {flourish === 'done' && [74, 116, 160].map((rx, i) => <ellipse key={rx} className="rt-spread" cx="180" cy="8" rx={rx} ry={rx * 0.2} style={{ animationDelay: `${i * 0.35}s` }} />)}
          </g>
        </svg>
        {otters.map((o, i) => (
          <div key={i} ref={(n) => { boxes.current[i] = n; }} className="rt-floater" aria-hidden="true" style={{ width: px, height: px, transformOrigin: `50% ${WATERLINE * 100}%` }}>
            <Floating otter={o} store={stores[i]} size={px} facing={i === 1 ? 'left' : 'right'} />
          </div>
        ))}
        {(flourish === 'ripple' || flourish === 'bubble') && (
          <svg viewBox={`0 0 ${BOX.w} ${BOX.h}`} aria-hidden="true" fill="none" stroke="var(--rt-foam)" strokeWidth="3">
            {flourish === 'ripple'
              ? <ellipse className="rt-travel" cx={DUET.x[0]} cy={TROUGH_Y + 6} rx="26" ry="7" />
              : <g className="rt-bubble"><circle cx="180" cy={TROUGH_Y - 6} r="24" fill="var(--rt-back)" fillOpacity="0.5" /><path d="M168 198a16 16 0 0 1 9 -8" strokeLinecap="round" /></g>}
          </svg>
        )}
      </div>
      {bar && (
        <div role="progressbar" aria-label={bar.label} aria-valuetext={bar.label} className="absolute inset-x-5 top-3 h-1.5 rounded-pill bg-line">
          <div className="h-full overflow-hidden rounded-pill"><div ref={(n) => { el.current.fill = n; }} className="h-full origin-left rounded-pill bg-primary" style={{ transform: 'scaleX(0)' }} /></div>
          {bar.notch !== undefined && <span data-notch className="absolute -top-1 h-3.5 w-1 -translate-x-1/2 rounded-pill bg-primary" style={{ left: `${bar.notch * 100}%` }} />}
        </div>
      )}
    </div>
  );
}
