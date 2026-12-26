// The coin and the wheel (spec 4.9, 8). `play` starts the show; the answer was settled before it.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { coinTumbles, sliceUnderPointer, wheelStop } from '../logic/tide';
import type { OptId, Pick } from '../types';
import { easeOutCubic, useShow, type Step } from './useShow';

export interface InstrumentProps { pick: Pick; rounds: readonly OptId[]; play: boolean; onDone(): void }
const GAP_MS = 700;
const STILL_MS = 600;

/** With reduced motion there is no show: a breath, then the answer is marked. */
function useStill(play: boolean, still: boolean, end: () => void): void {
  const latest = useRef(end);
  useEffect(() => {
    latest.current = end;
  });
  useEffect(() => {
    if (!play || !still) return;
    const timer = setTimeout(() => latest.current(), STILL_MS);
    return () => clearTimeout(timer);
  }, [play, still]);
}

/** One mark per finished round, for best of three. */
function Marks({ pick, rounds }: { pick: Pick; rounds: readonly OptId[] }): ReactElement | null {
  if (!pick.tide?.best3) return null;
  return (
    <ol className="flex min-h-9 flex-wrap justify-center gap-2" aria-label="Rounds so far">
      {rounds.map((id, i) => <li key={i} className="up-pop rounded-pill border border-line bg-surface px-3 py-1 text-sm font-bold">{pick.options[id]?.emoji} {pick.options[id]?.title}</li>)}
    </ol>
  );
}

export function Coin({ pick, rounds, play, onDone }: InstrumentProps): ReactElement {
  const still = useReducedMotion();
  const coin = useRef<HTMLDivElement>(null);
  const [landed, setLanded] = useState(0);
  const [paw, wave] = pick.order as [OptId, OptId];
  useStill(play, still, () => {
    setLanded(rounds.length);
    if (coin.current) coin.current.style.transform = rounds.at(-1) === wave ? 'rotateX(180deg)' : 'none';
    onDone();
  });
  useShow(play && !still, () => {
    let up = paw;
    return rounds.map((to, i): Step => {
      const from = up === wave ? 180 : 0;
      const turns = coinTumbles(pick, up, to, i);
      up = to;
      let thrown = false;
      return {
        ms: 1_400 + 260,
        frame: (t) => {
          if (!thrown) {
            thrown = true;
            sfx.play('whoosh');
            haptics.light();
          }
          const air = Math.min(1, t / 0.845);
          const wobble = t > 0.845 ? Math.sin((t - 0.845) * 60) * 12 * (1 - (t - 0.845) / 0.155) : 0;
          const angle = from + turns * 180 * (air < 1 ? air ** 0.92 : 1);
          if (coin.current) coin.current.style.transform = `translateY(${-78 * 4 * air * (1 - air) * 0.62}px) scale(${1 + 0.18 * Math.sin(Math.PI * air)}) rotateX(${angle + wobble}deg)`;
        },
        end: () => {
          sfx.play('coin');
          haptics.medium();
          setLanded(i + 1);
        },
      };
    });
  }, GAP_MS, onDone);

  const last = landed > 0 ? rounds[landed - 1] : undefined;
  return (
    <div className="grid gap-2">
      <div className="up-coin-stage" aria-hidden="true">
        <div ref={coin} className={cx('up-coin', !play && 'up-coin-idle')}><span className="up-face">🐾</span><span className="up-face">🌊</span></div>
        <span className="up-shadow" />
      </div>
      <ul className="grid grid-cols-2 gap-2" aria-label="The two sides">
        {([[paw, '🐾', 'Paw side'], [wave, '🌊', 'Wave side']] as const).map(([id, side, name]) => (
          <li key={id} className={cx('rounded-card border-2 px-3 py-2 text-center', last === id ? 'border-primary bg-primary-soft' : 'border-line bg-surface')}>
            <span className="block text-sm text-ink-2">{side} {name}</span>
            <span className="block font-display text-lg font-semibold leading-tight [overflow-wrap:anywhere]">{pick.options[id]?.title}</span>
          </li>
        ))}
      </ul>
      <Marks pick={pick} rounds={rounds.slice(0, landed)} />
    </div>
  );
}

const TONES = ['var(--oh-shell-soft)', 'var(--oh-cove-soft)', 'var(--oh-together-soft)'];
const at = (deg: number, r: number): string => `${(r * Math.sin((deg * Math.PI) / 180)).toFixed(2)} ${(-r * Math.cos((deg * Math.PI) / 180)).toFixed(2)}`;
const short = (s: string, max: number): string => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

export function Wheel({ pick, rounds, play, onDone }: InstrumentProps): ReactElement {
  const still = useReducedMotion();
  const disc = useRef<SVGGElement>(null);
  const pointer = useRef<SVGSVGElement>(null);
  const [landed, setLanded] = useState(0);
  const n = pick.order.length;
  const step = 360 / n;
  const turn = (deg: number): void => disc.current?.setAttribute('transform', `rotate(${deg.toFixed(2)})`);
  useStill(play, still, () => {
    turn(wheelStop(pick, rounds.at(-1)!, rounds.length - 1));
    setLanded(rounds.length);
    onDone();
  });
  useShow(play && !still, () => {
    let base = 0;
    let slice = 0;
    let ticked = 0;
    let edge = -1_000;
    return rounds.map((to, i): Step => {
      const from = base;
      const stop = wheelStop(pick, to, i);
      base = stop % 360;
      return {
        ms: 4_200,
        frame: (t) => {
          const angle = from + (stop - from) * easeOutCubic(t);
          turn(angle);
          const now = performance.now();
          const here = sliceUnderPointer(angle, n);
          if (here !== slice) {
            slice = here;
            edge = now;
            if (now - ticked >= 60) {
              ticked = now;
              sfx.play('tick', { volume: 0.7 });
              haptics.tap();
            }
          }
          if (pointer.current) pointer.current.style.transform = `rotate(${-20 * Math.max(0, 1 - (now - edge) / 120)}deg)`;
        },
        end: () => {
          if (pointer.current) pointer.current.style.transform = '';
          sfx.play('combo');
          haptics.medium();
          setLanded(i + 1);
        },
      };
    });
  }, GAP_MS, onDone);

  const last = landed > 0 ? rounds[landed - 1] : undefined;
  return (
    <div className="grid gap-4">
      <div className="up-wheel" role="img" aria-label={last ? `The wheel stopped at ${pick.options[last]?.title}` : `A wheel with ${n} options`}>
        <svg ref={pointer} className="up-pointer" viewBox="0 0 34 40" aria-hidden="true">
          <path d="M17 38 C10 26 3 20 3 13 A14 12 0 0 1 31 13 C31 20 24 26 17 38 Z" fill="var(--oh-accent)" stroke="var(--oh-surface)" strokeWidth="2.5" />
          <circle cx="17" cy="13" r="4.5" fill="var(--oh-accent-ink)" />
        </svg>
        <svg viewBox="-112 -112 224 224" aria-hidden="true">
          <circle r="110" fill="var(--oh-line-strong)" />
          <g ref={disc}>
            {pick.order.map((id, i) => {
              const a = i * step;
              const mid = a + step / 2;
              const o = pick.options[id];
              const tone = TONES[i === n - 1 && n % 3 === 1 ? 1 : i % 3];
              return (
                <g key={id}>
                  <path d={`M0 0 L${at(a, 103)} A103 103 0 ${step > 180 ? 1 : 0} 1 ${at(a + step, 103)} Z`} fill={tone} stroke="var(--oh-line-strong)" strokeWidth="1.8" strokeLinejoin="round" />
                  {last === id && <path d={`M0 0 L${at(a, 100)} A100 100 0 ${step > 180 ? 1 : 0} 1 ${at(a + step, 100)} Z`} fill="none" stroke="var(--oh-accent)" strokeWidth="6" strokeLinejoin="round" />}
                  <g transform={`rotate(${mid - 90})`}>
                    {n <= 8 ? (
                      <>
                        <text x="92" textAnchor="middle" dominantBaseline="central" fontSize="15" transform="rotate(90 92 0)">{o?.emoji ?? ''}</text>
                        <text x="78" textAnchor="end" dominantBaseline="central" fontSize={n <= 4 ? 10.5 : 9.5} fontWeight="700" fill="var(--oh-ink)">{short(o?.title ?? '', 13)}</text>
                      </>
                    ) : <text x="80" textAnchor="middle" dominantBaseline="central" fontSize="21" fontWeight="800" fill="var(--oh-ink)" transform="rotate(90 80 0)">{o?.emoji ?? i + 1}</text>}
                  </g>
                </g>
              );
            })}
          </g>
          <circle r="18" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="3" />
          <text textAnchor="middle" dominantBaseline="central" fontSize="17">🐾</text>
        </svg>
      </div>
      <Marks pick={pick} rounds={rounds.slice(0, landed)} />
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,9rem),1fr))] gap-x-4 gap-y-1" aria-label="On the wheel">
        {pick.order.map((id, i) => (
          <li key={id} className={cx('flex items-baseline gap-2 rounded-control px-2 py-1', last === id && 'bg-primary-soft font-bold')}>
            <span className="nums w-6 shrink-0 text-right text-sm text-ink-2" aria-hidden="true">{pick.options[id]?.emoji ?? i + 1}</span><span className="min-w-0 [overflow-wrap:anywhere]">{pick.options[id]?.title}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
