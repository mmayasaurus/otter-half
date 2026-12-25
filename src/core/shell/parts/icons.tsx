// Hand-drawn tab icons: chunky round strokes, a soft fill when active. 24px grid, currentColor.
import type { ReactNode } from 'react';
import type { TabId } from '../logic/places';

function Glyph({ children, size = 26 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const soft = (active: boolean) => ({ fill: 'currentColor', fillOpacity: active ? 0.22 : 0, stroke: 'none' as const });

/** Home: a little raft with a flag, riding a wave. */
function RaftIcon({ active }: { active: boolean }) {
  return (
    <Glyph>
      <path d="M4.5 14.5h15l-1.6 3.4H6.1z" {...soft(active)} />
      <path d="M4.5 14.5h15l-1.6 3.4H6.1z" />
      <path d="M11 14.3V4.6" />
      <path d="M11 5.2c2.2-.9 3.9.9 6 .1v4.2c-2.1.8-3.8-1-6-.1" fill="currentColor" fillOpacity={active ? 0.9 : 0} />
      <path d="M3 20.6c1.5-.9 3-.9 4.5 0s3 .9 4.5 0 3-.9 4.5 0 3 .9 4.5 0" />
    </Glyph>
  );
}

/** Cove: a sheltered bay — a rock arch over rippling water. */
function CoveIcon({ active }: { active: boolean }) {
  return (
    <Glyph>
      <path d="M3.5 16V11a8.5 8.5 0 0 1 17 0v5h-4.2v-4.3a4.3 4.3 0 0 0-8.6 0V16z" {...soft(active)} />
      <path d="M3.5 16V11a8.5 8.5 0 0 1 17 0v5" />
      <path d="M7.7 16v-4.3a4.3 4.3 0 0 1 8.6 0V16" />
      <path d="M3 20.2c1.5-.9 3-.9 4.5 0s3 .9 4.5 0 3-.9 4.5 0 3 .9 4.5 0" />
    </Glyph>
  );
}

/** Together: two hearts leaning on each other. */
function TogetherIcon({ active }: { active: boolean }) {
  const big = 'M9.2 19.3c-3.9-2.7-6.2-5-6.2-8a3.7 3.7 0 0 1 6.2-2.7 3.7 3.7 0 0 1 6.2 2.7c0 3-2.3 5.3-6.2 8z';
  return (
    <Glyph>
      <path d={big} {...soft(active)} />
      <path d={big} />
      <path d="M17.2 6.2a2.9 2.9 0 0 1 3.8 2.8c0 2.2-1.5 3.9-4 5.7" />
    </Glyph>
  );
}

/** Play: a die caught mid-tumble. */
function PlayIcon({ active }: { active: boolean }) {
  return (
    <Glyph>
      <g transform="rotate(-9 12 12)">
        <rect x={4.2} y={4.2} width={15.6} height={15.6} rx={4.2} {...soft(active)} />
        <rect x={4.2} y={4.2} width={15.6} height={15.6} rx={4.2} />
        <circle cx={8.7} cy={8.7} r={1.150} fill="currentColor" stroke="none" />
        <circle cx={15.3} cy={8.7} r={1.150} fill="currentColor" stroke="none" />
        <circle cx={12} cy={12} r={1.150} fill="currentColor" stroke="none" />
        <circle cx={8.7} cy={15.3} r={1.150} fill="currentColor" stroke="none" />
        <circle cx={15.3} cy={15.3} r={1.150} fill="currentColor" stroke="none" />
      </g>
    </Glyph>
  );
}

/** Adventure: a compass with its needle swung north-east. */
function AdventureIcon({ active }: { active: boolean }) {
  return (
    <Glyph>
      <circle cx={12} cy={12.6} r={8.2} {...soft(active)} />
      <circle cx={12} cy={12.6} r={8.2} />
      <path d="M12 2.6v1.8" />
      <path d="M15.6 9l-1.9 5.3L8.4 16.2l1.9-5.3z" fill="currentColor" fillOpacity={active ? 0.9 : 0} />
    </Glyph>
  );
}

export function TabIcon({ tab, active }: { tab: TabId; active: boolean }) {
  switch (tab) {
    case 'home':
      return <RaftIcon active={active} />;
    case 'cove':
      return <CoveIcon active={active} />;
    case 'together':
      return <TogetherIcon active={active} />;
    case 'play':
      return <PlayIcon active={active} />;
    case 'adventure':
      return <AdventureIcon active={active} />;
  }
}
