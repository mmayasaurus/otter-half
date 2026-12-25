// The trail (A2, A3, H1): 28 stones along a winding shoreline, four to a bend, so a whole path fits on one screen.
import { Check } from 'lucide-react';
import { type ReactElement, useLayoutEffect, useRef, useState } from 'react';
import { CurrencyIcon, OtterAvatar } from '@/core/ui';
import { PATH_HEADLINE_STEP, PATH_STEPS, pathById } from '../content/paths';
import { useSnap } from '../hooks';
import { t } from '../strings';
import type { PathStep } from '../types';
import { rewardWords } from '../words';
import { GiftBox } from './art';
import { pathTone } from './tones';
import './almanac.css';

export type NodeState = 'ahead' | 'reached' | 'opened';
interface Point { x: number; y: number }

const PER_ROW = 4;
const ROW_H = 96;
const TOP = 58;

/** Where every stone lies for a width in px. Rows alternate direction, like a stream finding its way down. */
export function layoutTrail(width: number, count: number = PATH_STEPS): { points: Point[]; height: number } {
  const edge = Math.max(34, width * 0.12);
  const gap = (width - edge * 2) / (PER_ROW - 1);
  const points = Array.from({ length: count }, (_, i): Point => {
    const row = Math.floor(i / PER_ROW);
    const col = row % 2 === 0 ? i % PER_ROW : PER_ROW - 1 - (i % PER_ROW);
    return { x: edge + col * gap, y: TOP + row * ROW_H + (col % 2 === 0 ? 7 : -7) };
  });
  return { points, height: TOP + (Math.ceil(count / PER_ROW) - 1) * ROW_H + 48 };
}

/** One smooth line through the first `n` stones. */
export function trailPath(points: readonly Point[], n: number, bulge: number): string {
  if (n < 1) return '';
  let d = `M${points[0].x} ${points[0].y}`;
  for (let i = 1; i < Math.min(n, points.length); i++) {
    const a = points[i - 1];
    const b = points[i];
    if (Math.abs(a.x - b.x) < 1) {
      const side = a.x > points[0].x + 1 ? bulge : -bulge;
      d += `C${a.x + side} ${a.y + 10} ${b.x + side} ${b.y - 10} ${b.x} ${b.y}`;
    } else {
      const m = (a.x + b.x) / 2;
      d += `C${m} ${a.y} ${m} ${b.y} ${b.x} ${b.y}`;
    }
  }
  return d;
}

/** Above 150 percent text the bends give way to one straight column. */
function useMeasure() {
  const ref = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ width: 296, big: false });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setM((old) => {
        const next = { width: Math.round(el.clientWidth) || old.width, big: rem > 24 };
        return next.width === old.width && next.big === old.big ? old : next;
      });
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { ref, ...m };
}

/** What is inside a stone: its number, a wrapped gift, or the thing itself. */
function Face({ step, state, size }: { step: PathStep; state: NodeState; size: number }): ReactElement {
  const { shells, itemRef } = step.reward;
  if (state === 'reached') return <GiftBox size={size * 0.58} className="al-wobble" />;
  if (itemRef) {
    return <span className={state === 'ahead' ? 'al-faint' : undefined} style={{ fontSize: size * 0.46, lineHeight: 1 }}>{step.icon}</span>;
  }
  if (state === 'ahead') return <span style={{ fontSize: Math.max(12, size * 0.3) }}>{step.n}</span>;
  return <CurrencyIcon kind={shells ? 'shells' : 'pearls'} size={size * 0.52} />;
}

function Marks({ state }: { state: NodeState }): ReactElement | null {
  if (state === 'opened') return <span className="al-node__tick" aria-hidden><Check size={11} strokeWidth={4} /></span>;
  return state === 'reached' ? <span className="al-node__dot" aria-hidden /> : null;
}

export function nodeLabel(step: PathStep, state: NodeState): string {
  return t('node.label', { n: step.n, what: rewardWords(step), state: t(`node.${state}`) });
}

export function useStates(pathId: string): (n: number) => NodeState {
  const p = useSnap().paths.progress[pathId];
  const claimed = new Set(p?.claimed);
  return (n) => (claimed.has(n) ? 'opened' : n <= (p?.steps ?? 0) ? 'reached' : 'ahead');
}

/** Both otters, always side by side, whoever earned the step. */
function Otters({ size = 30 }: { size?: number }): ReactElement {
  const { me, partner } = useSnap().people;
  const both = [me, partner].filter((m) => m !== null).sort((a, b) => a.joinedAt - b.joinedAt);
  return (
    <span className="al-bob flex" aria-hidden>
      {both.map((m, i) => (
        <span key={m.id} style={{ marginInlineStart: i ? -size * 0.24 : 0 }}><OtterAvatar look={m.otter} size={size} mood="happy" /></span>
      ))}
    </span>
  );
}

export interface PathTrailProps {
  pathId: string;
  /** Show only this many stones in one row, centred on the next step (the home card uses 7). */
  window?: number;
  onStep?(n: number): void;
  /** Kit-internal: the stone whose claim is on its way. */
  busy?: number | null;
  /** Kit-internal: only the first stones, fading into mist (the locked preview). */
  preview?: number;
}

export function PathTrail({ pathId, window: span, onStep, busy, preview }: PathTrailProps): ReactElement | null {
  const path = pathById(pathId);
  if (!path) return null;
  if (span) return <TrailWindow pathId={pathId} count={Math.max(3, Math.min(PATH_STEPS, Math.round(span)))} />;
  return <FullTrail {...{ pathId, onStep, busy, preview }} />;
}

function FullTrail({ pathId, onStep, busy, preview }: Omit<PathTrailProps, 'window'>): ReactElement {
  const path = pathById(pathId)!;
  const snap = useSnap();
  const steps = snap.paths.progress[pathId].steps;
  const stateOf = useStates(pathId);
  const { ref, width, big } = useMeasure();
  const shown = preview ? path.steps.slice(0, preview + PER_ROW) : path.steps;

  if (big) {
    return (
      <div ref={ref} data-tone={pathTone(pathId)}>
        <ol className="flex flex-col gap-2" aria-label={t('paths.trail', { path: path.title })}>
          {shown.slice(0, preview ?? PATH_STEPS).map((step) => {
            const state = stateOf(step.n);
            return (
              <li key={step.n}>
                <button type="button" className="flex w-full items-center gap-3 rounded-2xl bg-surface p-2 text-start text-ink" aria-label={nodeLabel(step, state)}
                  data-step={step.n} data-state={state} disabled={!onStep || busy === step.n} onClick={() => onStep?.(step.n)}>
                  <span className="al-node" data-state={state} style={{ position: 'relative', transform: 'none', width: 56, height: 56, flex: 'none' }}>
                    <span className="al-node__face"><Face step={step} state={state} size={56} /></span>
                    <Marks state={state} />
                  </span>
                  <span className="min-w-0 break-words">{rewardWords(step)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  const { points, height } = layoutTrail(width, shown.length);
  const bulge = Math.min(points[0].x - 6, 34);
  const at = steps > 0 ? points[Math.min(steps, shown.length) - 1] : null;
  return (
    <div ref={ref} data-tone={pathTone(pathId)} className="relative" style={{ height: preview ? height - 34 : height, overflow: preview ? 'hidden' : undefined }}>
      <svg width="100%" height={height} className="absolute inset-0" aria-hidden>
        <path d={trailPath(points, points.length, bulge)} fill="none" stroke="var(--oh-surface-2)" strokeWidth="17" strokeLinecap="round" />
        <path d={trailPath(points, points.length, bulge)} fill="none" stroke="var(--oh-line-strong)" strokeWidth="2" strokeLinecap="round" strokeDasharray="1 9" />
        {steps > 1 && (
          <path d={trailPath(points, steps, bulge)} fill="none" stroke="color-mix(in oklab, var(--oh-tone) 45%, var(--oh-tone-soft))" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        )}
        {steps >= PATH_STEPS && !preview && (
          <path className="al-draw" pathLength={1} d={trailPath(points, points.length, bulge)} fill="none" stroke="var(--oh-tone)" strokeWidth="9" strokeLinecap="round" />
        )}
      </svg>
      <ol className="al-trail" aria-label={t('paths.trail', { path: path.title })}>
        {shown.map((step, i) => {
          const state = stateOf(step.n);
          const size = step.n === PATH_HEADLINE_STEP ? 60 : 48;
          return (
            <li key={step.n} aria-hidden={preview && i >= preview ? true : undefined}>
              <button
                type="button" className="al-node" data-state={state} data-step={step.n} aria-label={nodeLabel(step, state)} aria-busy={busy === step.n || undefined}
                disabled={!onStep || busy === step.n} onClick={() => onStep?.(step.n)}
                style={{ left: points[i].x, top: points[i].y, width: size, height: size, transitionDelay: `${(i % 6) * 80}ms` }}
              >
                <span className="al-node__face">
                  {busy === step.n ? <span className="al-spin block size-5 rounded-full border-[3px] border-current border-t-transparent" /> : <Face {...{ step, state, size }} />}
                </span>
                <Marks state={state} />
              </button>
            </li>
          );
        })}
      </ol>
      {!preview && (
        <span className="pointer-events-none absolute" style={{ left: at?.x ?? points[0].x, top: (at?.y ?? points[0].y) - (steps === PATH_HEADLINE_STEP ? 52 : 46), transform: 'translate(-50%, -30%)' }}>
          <Otters />
        </span>
      )}
      {preview && <span className="al-mist" style={{ height: ROW_H + 40 }} aria-hidden />}
      <p className="sr-only">{steps > 0 ? t('paths.otters', { n: steps }) : t('paths.ottersStart')}</p>
    </div>
  );
}

/** The first stone of a window of `count`, centred on the next step and kept inside the path. */
export function windowStart(steps: number, count: number): number {
  const next = Math.min(PATH_STEPS, steps + 1);
  return Math.max(1, Math.min(PATH_STEPS - count + 1, next - Math.floor(count / 2)));
}

function TrailWindow({ pathId, count }: { pathId: string; count: number }): ReactElement {
  const path = pathById(pathId)!;
  const steps = useSnap().paths.progress[pathId].steps;
  const stateOf = useStates(pathId);
  const from = windowStart(steps, count);
  const shown = path.steps.slice(from - 1, from - 1 + count);
  const x = (i: number) => ((i + 0.5) / count) * 100;
  const y = (i: number) => 46 + (i % 2 ? -5 : 5);
  const size = 34;
  return (
    <div className="relative" data-tone={pathTone(pathId)} style={{ height: 76 }} role="img"
      aria-label={steps > 0 ? t('paths.otters', { n: steps }) : t('paths.ottersStart')}>
      <svg className="absolute inset-0" width="100%" height="76" viewBox="0 0 100 76" preserveAspectRatio="none" aria-hidden>
        {([['var(--oh-surface-2)', 12, count], ['color-mix(in oklab, var(--oh-tone) 45%, var(--oh-tone-soft))', 7, steps - from + 1]] as const).map(([stroke, w, n]) => (
          <polyline key={stroke} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
            points={shown.slice(0, Math.max(0, n)).map((_, i) => `${x(i)},${y(i)}`).join(' ')} />
        ))}
      </svg>
      {shown.map((step, i) => {
        const state = stateOf(step.n);
        return (
          <span key={step.n} className="al-node" data-state={state} style={{ left: `${x(i)}%`, top: y(i), width: size, height: size }}>
            <span className="al-node__face"><Face {...{ step, state, size }} /></span>
            <Marks state={state} />
          </span>
        );
      })}
      <span className="absolute" style={{ left: `${x(Math.max(0, Math.min(count - 1, steps - from)))}%`, top: 12, transform: 'translate(-50%, -50%)' }}><Otters size={26} /></span>
    </div>
  );
}
