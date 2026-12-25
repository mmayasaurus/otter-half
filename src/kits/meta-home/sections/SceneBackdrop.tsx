// Sky and water, tinted by season and hour (spec 4.3). `Back` is drawn behind the otters, `Front` over their
// lower halves so they sit in the water. Decorative: hidden from screen readers.
import type { SceneTint } from '../types';

function wave(y: number, amp: number, depth: number): string {
  let d = `M-60 ${y}`;
  for (let x = -60; x < 440; x += 60) d += `q15 ${-amp} 30 0t30 0`;
  return `${d}V${y + depth}H-60Z`;
}

const STARS: readonly [number, number, number][] = [[42, 34, 1.5], [104, 20, 1.1], [168, 40, 1.4], [232, 18, 1.2], [296, 58, 1.3], [138, 62, 0.9], [340, 24, 1]];
const PROPS: readonly [number, number, number][] = [[40, 163, 12], [322, 170, -18], [182, 181, 40], [96, 188, -30], [268, 158, 25], [140, 158, 5], [226, 192, 60], [350, 190, 10]];
const SNOW: readonly [number, number, number][] = [[30, 52, 1.8], [82, 22, 1.4], [126, 70, 1.9], [178, 18, 1.5], [214, 60, 1.4], [258, 34, 1.9], [312, 78, 1.5], [346, 44, 1.7]];

function Orb({ tint, tucked }: { tint: SceneTint; tucked: boolean }) {
  if (tint.timeOfDay === 'night') {
    return (
      <>
        {STARS.slice(0, tucked ? 7 : 5).map(([x, y, r]) => (
          <circle key={x} className="mh-twinkle" cx={x} cy={y} r={r} fill="#fdf3cf" style={{ animationDelay: `${(x % 7) * -0.5}s` }} />
        ))}
        <circle cx={292} cy={40} r={30} fill="#fdf3cf" opacity={0.08} />
        <path d="M298 24a17 17 0 1 0 11 27 14.5 14.5 0 0 1-11-27Z" fill="#fbeec2" />
      </>
    );
  }
  const at = { dawn: [70, 88], day: [306, 38], dusk: [300, 90] }[tint.timeOfDay];
  const glow = tint.timeOfDay === 'day' ? '#fff3c4' : tint.timeOfDay === 'dawn' ? '#fff0d2' : '#ffe0a8';
  return (
    <>
      <circle cx={at[0]} cy={at[1]} r={42} fill={glow} opacity={0.4} />
      <circle cx={at[0]} cy={at[1]} r={20} fill={tint.timeOfDay === 'dusk' ? '#ffb27a' : '#ffe08a'} />
    </>
  );
}

function Clouds({ night }: { night: boolean }) {
  return (
    <g fill="#ffffff" opacity={night ? 0.07 : 0.62} className="mh-drift">
      <path d="M52 52c2-10 16-12 21-4 8-6 20 0 18 9 6 1 6 9-1 9H46c-9 0-7-13 6-14Z" />
      <path d="M196 34c2-8 13-9 17-3 7-4 16 0 15 7 5 1 4 7-1 7h-36c-7 0-5-10 5-11Z" />
    </g>
  );
}

function Prop({ tint }: { tint: SceneTint }) {
  if (tint.prop === 'snow') return null;
  return (
    <g>
      {PROPS.slice(0, tint.propCount).map(([x, y, turn]) =>
        tint.prop === 'glints' ? (
          <path key={x} d={`M${x} ${y - 5}l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5Z`} fill="#fff6d6" />
        ) : (
          <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
            {tint.prop === 'petals' ? (
              <path d="M-6 0c2-5 9-5 12 0-3 4-10 4-12 0Z" fill="#f8bfd2" />
            ) : (
              <>
                <path d="M-8 0c3-6 11-6 16 0-5 5-13 5-16 0Z" fill="#d98a3c" />
                <path d="M-9 0h15" stroke="#9c5a22" strokeWidth={1} />
              </>
            )}
          </g>
        ),
      )}
    </g>
  );
}

export function SceneBack({ tint, tucked, id }: { tint: SceneTint; tucked: boolean; id: string }) {
  const night = tint.timeOfDay === 'night';
  return (
    <svg viewBox="0 0 360 202" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tint.skyTop} />
          <stop offset="1" stopColor={tint.skyLow} />
        </linearGradient>
        <linearGradient id={`${id}-sea`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tint.waterTop} />
          <stop offset="1" stopColor={tint.waterDeep} />
        </linearGradient>
      </defs>
      <rect width={360} height={202} fill={`url(#${id}-sky)`} />
      <Orb tint={tint} tucked={tucked} />
      <Clouds night={night} />
      <rect width={360} height={120} fill={tint.wash} opacity={tint.washOpacity} />
      <path d="M-4 116c18-22 40-30 62-24 14 4 22 10 34 10 14 0 24 4 34 14Z" fill={tint.kelp} opacity={night ? 0.3 : 0.42} />
      <path d="M246 116c18-14 34-20 52-15 12 3 20-2 32-8 14-6 26-2 34 2v21Z" fill={tint.kelp} opacity={night ? 0.22 : 0.3} />
      <rect y={112} width={360} height={90} fill={`url(#${id}-sea)`} />
      {!night && tint.timeOfDay !== 'day' && (
        <path d="M0 0m0 113h360" stroke="#fff6e0" strokeWidth={1.5} opacity={0.5} />
      )}
      <path className="mh-drift" d={wave(122, 3, 90)} fill={tint.waterTop} opacity={0.55} />
      {tint.prop === 'snow' && SNOW.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#ffffff" opacity={night ? 0.7 : 0.95} />)}
    </svg>
  );
}

export function SceneFront({ tint }: { tint: SceneTint }) {
  const frond = 'c-6-12 5-20 0-32s4-18 1-28';
  return (
    <svg viewBox="0 0 360 202" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      <path className="mh-drift" data-late="true" d={wave(143, 4, 70)} fill={tint.waterDeep} opacity={0.62} />
      <path className="mh-drift" d={wave(163, 4, 50)} fill={tint.waterDeep} opacity={0.75} />
      <g fill="none" stroke={tint.kelp} strokeWidth={6} strokeLinecap="round">
        <path d={`M8 206${frond}`} />
        <path d={`M350 208${frond}`} />
        <path d="M22 208c-5-10 3-16 0-26M337 208c-5-10 3-18 0-28" strokeWidth={4.5} opacity={0.8} />
      </g>
      <Prop tint={tint} />
    </svg>
  );
}
