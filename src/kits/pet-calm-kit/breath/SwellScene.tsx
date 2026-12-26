// The swell: water, kelp, guide lines and whatever floats on it. Everything that moves per frame is written
// through refs by `draw()`; React only renders this once per phase or state change. Floating nodes are plain
// HTML laid over the drawing, so any otter component fits.
import { useCallback, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import '../calm.css';
import { CREST_Y, RIPPLE_AMP, SCENE_H, SCENE_LEFT, SCENE_RIGHT, SCENE_W, TROUGH_Y, baseY, sceneScale, surfacePath, surfaceTilt, surfaceY, waterPath } from './scene-math';

export interface SwellDraw {
  /** 0..1, already smoothed. */
  lungs: number;
  tSec: number;
  /** Ripple height; 0 = flat water. */
  amp: number;
}

export interface SwellHandle {
  draw(d: SwellDraw): void;
}

export interface Floater {
  key: string;
  /** Centre in scene units. */
  x: number;
  /** Box in scene units. */
  width: number;
  height: number;
  /** How far down the box the waterline sits, 0..1. */
  waterline: number;
  /** Fades out (it is on its way to being replaced). */
  leaving?: boolean;
  /** Fades in (it is replacing something). */
  entering?: boolean;
  render(pxPerUnit: number): ReactNode;
}

export interface SwellSceneProps {
  ref?: Ref<SwellHandle>;
  label: string;
  floaters: Floater[];
  /** Which small flourish shows. */
  fx?: 'hold' | 'rest' | 'done';
  still?: boolean;
  /** Drawn over the scene, inside its rounded frame (the session bar, tap targets, notes). */
  children?: ReactNode;
  className?: string;
}

interface Placed {
  el: HTMLDivElement | null;
  f: Floater;
}

const SPARKLES: [number, number, number][] = [[86, -52, 9], [116, -92, 7], [180, -118, 8], [246, -90, 7], [276, -50, 9]];
const BUBBLES: [number, number, number][] = [[108, 34, 5], [252, 40, 6.5], [226, 62, 4]];

/** Fronds root well below the 320 unit box, so a taller scene never shows where they start. */
const FROND_ROOT = 300;

/** One frond: a wavering stalk with paired blades, `height` above (0,0) and rooted out of sight below it. */
function Frond({ height, flip }: { height: number; flip?: boolean }) {
  const blades: ReactNode[] = [];
  for (let y = height - 14, i = 0; y > -FROND_ROOT; y -= 17, i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const bend = Math.sin(y / 26) * 5;
    const len = 24 - Math.max(0, y / height) * 9;
    blades.push(
      <path
        key={y}
        d={`M${bend.toFixed(1)} ${-y}q${side * len * 0.45} ${-13} ${side * len} ${-11}q${-side * len * 0.3} ${11} ${-side * len} ${11}Z`}
      />,
    );
  }
  let stalk = '';
  for (let y = -FROND_ROOT; y <= height; y += 8) stalk += `${stalk ? 'L' : 'M'}${(Math.sin(y / 26) * 5).toFixed(1)} ${-y}`;
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined}>
      <path d={stalk} fill="none" stroke="var(--pck-kelp)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <g fill="var(--pck-kelp)">{blades}</g>
    </g>
  );
}

const FRONDS = [
  { x: 6, height: 138, flip: false },
  { x: 36, height: 88, flip: true },
  { x: 350, height: 122, flip: true },
];

export function SwellScene({ ref, label, floaters, fx, still, children, className }: SwellSceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const back = useRef<SVGPathElement>(null);
  const front = useRef<SVGPathElement>(null);
  const line = useRef<SVGPathElement>(null);
  const glint = useRef<SVGPathElement>(null);
  const around = useRef<SVGGElement>(null);
  const fronds = useRef<(SVGGElement | null)[]>([]);
  const placed = useRef(new Map<string, Placed>());
  const last = useRef<SwellDraw>({ lungs: still ? 0.5 : 0, tSec: 0, amp: RIPPLE_AMP });
  const [scale, setScale] = useState(1);
  const scaleRef = useRef(1);

  const draw = useCallback((d: SwellDraw) => {
    last.current = d;
    const base = baseY(d.lungs);
    const surface = surfacePath(base, d.tSec, d.amp);
    front.current?.setAttribute('d', waterPath(base, d.tSec, d.amp));
    // The far water rides a little higher and a little later than the near water.
    back.current?.setAttribute('d', waterPath(base - 11, d.tSec * 0.8 + 2.1, d.amp * 0.8));
    line.current?.setAttribute('d', surface);
    glint.current?.setAttribute('d', surface);
    glint.current?.setAttribute('stroke-dashoffset', (-((d.tSec * 14) % 1000)).toFixed(1));
    around.current?.setAttribute('transform', `translate(0 ${base.toFixed(1)})`);
    fronds.current.forEach((g, i) => {
      const sway = d.amp === 0 ? 0 : Math.sin(d.tSec * 0.55 + i * 1.7) * 3.2 + (d.lungs - 0.5) * 5;
      g?.setAttribute('transform', `translate(${FRONDS[i].x} 318) rotate(${sway.toFixed(2)})`);
    });
    const k = scaleRef.current;
    placed.current.forEach(({ el, f }) => {
      if (!el) return;
      const y = surfaceY(f.x, base, d.tSec, d.amp) - f.height * f.waterline;
      const tilt = surfaceTilt(f.x, d.tSec, d.amp) * 0.6;
      el.style.transform = `translate3d(${((f.x - f.width / 2) * k).toFixed(2)}px, ${(y * k).toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
    });
  }, []);

  useImperativeHandle(ref, () => ({ draw }), [draw]);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (w === 0 || h === 0) return;
      const next = sceneScale(w, h);
      scaleRef.current = next;
      setScale(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A render may have changed sizes or floaters: put everything back where the water is.
  useLayoutEffect(() => draw(last.current));

  return (
    <div ref={root} className={`pck pck-scene ${className ?? ''}`} data-fx={fx} data-still={still ? 'true' : undefined}>
      <div
        className="pck-stage"
        style={{ width: SCENE_W * scale, height: SCENE_H * scale, marginLeft: (-SCENE_W * scale) / 2, marginTop: (-SCENE_H * scale) / 2 }}
      >
        <svg viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} role="img" aria-label={label}>
          <defs>
            <linearGradient id="pck-front" x1="0" y1="140" x2="0" y2="420" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="var(--pck-water)" />
              <stop offset="1" stopColor="var(--pck-deep)" />
            </linearGradient>
          </defs>
          <circle cx="288" cy="62" r="40" fill="var(--pck-sun)" opacity="0.35" />
          <circle cx="288" cy="62" r="25" fill="var(--pck-sun)" />
          {/* Far headlands: they run out below the lowest tide, so no edge ever shows. */}
          <path d="M-255 119L-120 128C-70 104 -24 112 14 128S66 138 92 154S150 196 214 240V400H-255Z" fill="var(--pck-land)" opacity="0.6" />
          <path d="M615 147L480 138C440 128 400 140 372 156S316 190 236 240V400H615Z" fill="var(--pck-land)" opacity="0.42" />
          <path ref={back} fill="var(--pck-back)" />
          <path ref={front} fill="url(#pck-front)" />
          <g stroke="var(--pck-guide)" strokeWidth="1.5" strokeDasharray="1 7" strokeLinecap="round">
            <line x1={SCENE_LEFT} x2={SCENE_RIGHT} y1={CREST_Y} y2={CREST_Y} />
            <line x1={SCENE_LEFT} x2={SCENE_RIGHT} y1={TROUGH_Y} y2={TROUGH_Y} />
          </g>
          <path ref={line} fill="none" stroke="var(--pck-foam)" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
          <path ref={glint} fill="none" stroke="var(--pck-foam)" strokeWidth="5" strokeLinecap="round" strokeDasharray="46 954" opacity="0.8" />
          {FRONDS.map((f, i) => (
            <g key={f.x} ref={(g) => { fronds.current[i] = g; }} opacity="0.88">
              <Frond height={f.height} flip={f.flip} />
            </g>
          ))}
          <g ref={around}>
            <g className="pck-fx" data-kind="done" fill="none" stroke="var(--pck-foam)" strokeWidth="2.5">
              {[74, 116, 160].map((rx, i) => (
                <ellipse key={rx} cx="180" cy="8" rx={rx} ry={rx * 0.2} style={{ animationDelay: `${i * 0.35}s` }} />
              ))}
            </g>
          </g>
        </svg>
        {floaters.map((f) => (
          <div
            key={f.key}
            ref={(el) => {
              if (el) placed.current.set(f.key, { el, f });
              else placed.current.delete(f.key);
            }}
            className={`pck-floater ${f.entering && !f.leaving ? 'pck-enter' : ''}`}
            data-layer
            aria-hidden="true"
            style={{ width: f.width * scale, height: f.height * scale, opacity: f.leaving ? 0 : 1, transformOrigin: `50% ${f.waterline * 100}%` }}
          >
            {f.render(scale)}
          </div>
        ))}
        <FlourishLayer still={still} fx={fx} />
      </div>
      {children}
    </div>
  );
}

/** Sparkles over a full breath, bubbles under an empty one. Drawn above the otters. */
function FlourishLayer({ still, fx }: { still?: boolean; fx?: string }) {
  if (still || (fx !== 'hold' && fx !== 'rest')) return null;
  // A hold only ever happens at the crest and a rest only at the trough, so the spots can be fixed.
  return (
    <svg viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} aria-hidden="true">
      {fx === 'hold' && (
        <g className="pck-fx" data-kind="hold" fill="var(--pck-spark)">
          {SPARKLES.map(([x, dy, r], i) => (
            <path
              key={x}
              d={`M${x} ${CREST_Y + dy - r}Q${x} ${CREST_Y + dy} ${x + r} ${CREST_Y + dy}Q${x} ${CREST_Y + dy} ${x} ${CREST_Y + dy + r}Q${x} ${CREST_Y + dy} ${x - r} ${CREST_Y + dy}Q${x} ${CREST_Y + dy} ${x} ${CREST_Y + dy - r}Z`}
              style={{ animationDelay: `${i * -0.2}s` }}
            />
          ))}
        </g>
      )}
      {fx === 'rest' && (
        <g className="pck-fx" data-kind="rest" fill="none" stroke="var(--pck-foam)" strokeWidth="2">
          {BUBBLES.map(([x, dy, r], i) => (
            <circle key={x} cx={x} cy={TROUGH_Y + dy} r={r} style={{ animationDelay: `${i * -0.8}s` }} />
          ))}
        </g>
      )}
    </svg>
  );
}
