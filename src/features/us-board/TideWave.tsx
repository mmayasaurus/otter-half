// The wave that sweeps the board (spec 8), and the pins it carries off or brings back.
import { useEffect, type CSSProperties, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { rng } from '@/core/gamekit';

export const TIDE_MS = 1400;
export const TIDE_BACK_MS = 700;

/** How one pin drifts as the edge passes it: sideways, a little turn, forty milliseconds after its neighbour. */
export function driftStyle(id: string, place: number, index: number, back: boolean): CSSProperties {
  const r = rng(id).fork('tide');
  const total = back ? TIDE_BACK_MS : TIDE_MS;
  const y = Math.min(1, Math.max(0, place));
  return {
    '--at': `${Math.round((back ? 1 - y : y) * total * 0.6 + (index % 4) * 40)}ms`,
    '--dx': `${r.int(-46, 46)}px`,
    '--turn': `${r.int(-22, 22)}deg`,
  } as CSSProperties;
}

export function TideWave({ back, still, onDone }: { back: boolean; still: boolean; onDone(): void }): ReactElement {
  useEffect(() => {
    sfx.play('splash');
    haptics.medium();
    if (!still) sfx.play('whoosh', { delay: back ? 0.12 : 0.35, volume: 0.7 });
    const timer = setTimeout(onDone, still ? 160 : back ? TIDE_BACK_MS + 350 : TIDE_MS + 900);
    return () => clearTimeout(timer);
  }, [back, still, onDone]);
  if (still) return <div className="usb-fade pointer-events-none absolute inset-0 z-[300] bg-primary-soft opacity-40" aria-hidden="true" />;
  return (
    <div className="pointer-events-none absolute inset-0 z-[300] overflow-hidden" aria-hidden="true" data-tide={back ? 'back' : 'out'}>
      {!back && <div className="usb-sheen absolute inset-0" />}
      <div className="usb-wave absolute inset-x-0 top-0 h-[70%]" data-back={back} style={{ '--dur': `${back ? TIDE_BACK_MS : TIDE_MS}ms` } as CSSProperties}>
        <svg viewBox="0 0 400 300" preserveAspectRatio="none" className="h-full w-full">
          <path d="M0 0 H400 V236 C372 262 350 214 318 238 C288 262 268 222 236 244 C204 266 184 224 150 244 C116 264 98 222 64 242 C38 256 20 232 0 246 Z" fill="var(--oh-primary)" opacity="0.3" />
          <path d="M0 0 H400 V214 C366 240 344 194 306 218 C272 240 252 200 216 222 C178 244 160 202 122 222 C84 242 62 200 30 218 C16 226 8 220 0 224 Z" fill="var(--oh-primary)" opacity="0.5" />
          <path d="M0 224 C8 220 16 226 30 218 C62 200 84 242 122 222 C160 202 178 244 216 222 C252 200 272 240 306 218 C344 194 366 240 400 214" fill="none" stroke="var(--oh-surface)" strokeWidth="11" strokeLinecap="round" />
          <path d="M0 238 C20 230 34 244 60 232 M126 238 C150 228 168 246 190 236 M262 234 C284 226 300 240 326 230" fill="none" stroke="var(--oh-surface)" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
          {[34, 98, 171, 238, 309, 372].map((x, i) => (
            <circle key={x} cx={x} cy={250 + ((i * 17) % 26)} r={3 + (i % 3)} fill="var(--oh-surface)" opacity="0.85" />
          ))}
        </svg>
      </div>
    </div>
  );
}
