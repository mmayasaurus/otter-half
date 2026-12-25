// The Discovery Reef as one picture. Decorative for assistive tech: the list next to it says the same in words.
import type { CSSProperties, JSX } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { AREAS, areaOf } from '../areas';
import type { AreaId, KyAreas } from '../types';
import { CoralCluster } from './Coral';
import type { ReefColors } from './Coral';
import './reef.css';

const BUBBLES: readonly [number, number, number, number][] = [
  [122, 440, 5, 0], [238, 470, 4, -3], [20, 480, 6, -7], [342, 430, 4, -5], [128, 300, 3, -9], [240, 330, 5, -11],
];

function Drawing({ areas, fresh, colors }: { areas: KyAreas; fresh?: KyAreas; colors?: ReefColors }): JSX.Element {
  return (
    <svg viewBox="0 0 360 520" className="block h-auto w-full" focusable="false" aria-hidden="true">
      <path d="M70 0 L20 520 H110 L120 0Z M210 0 L190 520 H270 L252 0Z" className="ky-ray" />
      <path d="M0 146 Q90 128 180 140 T360 142 V520 H0Z" className="ky-sand-2" opacity=".28" />
      <path d="M0 274 Q100 254 190 268 T360 268 V520 H0Z" className="ky-sand-2" opacity=".45" />
      <path d="M0 402 Q110 380 200 396 T360 394 V520 H0Z" className="ky-sand" opacity=".75" />
      <path d="M0 486 Q90 470 180 478 T360 476 V520 H0Z" className="ky-sand" />
      {BUBBLES.map(([x, y, r, delay]) => <circle key={x} cx={x} cy={y} r={r} className="ky-bubble" style={{ animationDelay: `${delay}s` }} />)}
      {AREAS.map((a, i) => (
        <g key={a.id} transform={`translate(${a.at.x} ${a.at.y - 34})`} style={{ '--ky-sway': `${6 + (i * 7) % 4}s`, '--ky-phase': `${-i * 0.9}s` } as CSSProperties}>
          <CoralCluster area={a.id} pieces={areas[a.id] ?? 0} fresh={fresh?.[a.id]} colors={colors} />
        </g>
      ))}
    </svg>
  );
}

/** The top of the real reef, small, for the lobby. */
export function ReefMiniature({ areas, colors }: { areas: KyAreas; colors?: ReefColors }): JSX.Element {
  const still = useReducedMotion();
  return (
    <div aria-hidden="true" className={cx('ky-water relative h-36 overflow-hidden', still && 'ky-still')}>
      <div className="absolute inset-x-0 bottom-0 -mb-6"><Drawing areas={areas} colors={colors} /></div>
    </div>
  );
}

export function ReefScene({ areas, fresh, colors, onOpen }: { areas: KyAreas; fresh: KyAreas; colors: ReefColors; onOpen: (a: AreaId) => void }): JSX.Element {
  const still = useReducedMotion();
  return (
    <div aria-hidden="true" data-reef-scene="" className={cx('ky-water relative overflow-hidden rounded-card shadow-card', still && 'ky-still')}>
      <Drawing areas={areas} fresh={fresh} colors={colors} />
      {AREAS.map((a) => {
        const { x, y } = areaOf(a.id).at;
        const n = areas[a.id] ?? 0;
        const born = fresh[a.id] ?? 0;
        return (
          <button key={a.id} type="button" tabIndex={-1} data-area={a.id} onClick={() => onOpen(a.id)}
            className="absolute flex h-[24%] min-h-[88px] w-[31%] min-w-[88px] -translate-x-1/2 -translate-y-full flex-col items-center justify-end rounded-card"
            style={{ left: `${(x / 360) * 100}%`, top: `${((y + 22) / 520) * 100}%` }}>
            {born > 0 ? (
              <span className="nums absolute right-1 top-1 rounded-pill bg-accent px-2 py-0.5 text-[0.8125rem] font-extrabold text-accent-ink shadow-card">+{born}</span>
            ) : null}
            <span className="max-w-full rounded-pill bg-surface/90 px-2 py-0.5 text-center text-[0.8125rem] font-extrabold leading-tight text-ink shadow-card">
              {a.title} <span className="nums font-bold text-ink-2">{n}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
