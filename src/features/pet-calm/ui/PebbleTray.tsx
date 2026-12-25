// The active tray, large: a hollow for everything there is to find, and a pebble for everything found.
import type { Tray } from '../logic/sweep';

const LEAN = [-9, 6, -3, 11, -6];

export function PebbleTray({ tray }: { tray: Tray }) {
  return (
    <div className="relative mx-auto w-full max-w-80" aria-hidden="true">
      <div className="flex items-center justify-center gap-[3%] rounded-t-3xl rounded-b-[3rem] bg-cove-soft px-[6%] pt-4 pb-5 ring-1 ring-cove/40 ring-inset">
        {Array.from({ length: tray.need }, (_, i) => (
          <span key={i} className="relative aspect-square w-[16%] max-w-12 min-w-7 rounded-pill bg-surface shadow-[inset_0_2px_5px_rgb(var(--oh-shadow-rgb)/0.35)]">
            {i < tray.got && (
              <span
                data-pebble
                className="pcl-toss absolute inset-[11%] rounded-[48%_52%_55%_45%] bg-cove shadow-card"
              >
                <span
                  className="absolute top-[18%] left-[20%] h-[22%] w-[36%] rounded-pill bg-surface opacity-50"
                  style={{ transform: `rotate(${LEAN[i % LEAN.length] - 20}deg)` }}
                />
              </span>
            )}
          </span>
        ))}
      </div>
      {tray.status === 'filled' && <span className="pcl-ripple rounded-[3rem]!" />}
    </div>
  );
}
