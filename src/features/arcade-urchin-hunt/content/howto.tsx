// The two sets of how-to steps, each with a tiny drawing. Pools and The Hunt teach opposite goals.
import type { ReactNode } from 'react';
import type { HowToStep } from '@/kits/arcade-kit';

type Tile = 'sand' | 'kelp' | 'pick' | 'urchin' | 'caught' | number;

const CELL = 34;

function UrchinGlyph({ x, awake }: { x: number; awake?: boolean }) {
  const spikes = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return <line key={i} x1={x + Math.cos(a) * 6} y1={17 + Math.sin(a) * 6} x2={x + Math.cos(a) * 12} y2={17 + Math.sin(a) * 12} />;
  });
  return (
    <g>
      <g stroke="var(--oh-adventure)" strokeWidth="2.4" strokeLinecap="round">{spikes}</g>
      <circle cx={x} cy={17} r={8} fill="var(--oh-adventure)" />
      {awake ? (
        <circle cx={x} cy={16} r={2.4} fill="var(--oh-surface)" />
      ) : (
        <path d={`M${x - 4.5} 17 q2 2 4 0 M${x + 0.8} 17 q2 2 4 0`} stroke="var(--oh-surface)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      )}
    </g>
  );
}

function TileGlyph({ tile, x }: { tile: Tile; x: number }) {
  const covered = tile === 'sand' || tile === 'kelp' || tile === 'pick';
  const mid = x + CELL / 2;
  return (
    <g>
      <rect
        x={x + 1.5} y={1.5} width={CELL - 3} height={CELL - 3} rx={6}
        fill={covered ? 'var(--oh-shell-soft)' : 'var(--oh-surface-2)'}
        stroke={tile === 'pick' ? 'var(--oh-primary)' : 'var(--oh-line-strong)'} strokeWidth={tile === 'pick' ? 3 : 1.5}
      />
      {typeof tile === 'number' && tile > 0 && (
        <text x={mid} y={24} textAnchor="middle" fontSize="20" fontWeight="700" fontFamily="var(--font-display)" fill="var(--oh-ink)">{tile}</text>
      )}
      {tile === 'kelp' && (
        <path d={`M${mid} 28 C${mid - 7} 22 ${mid + 7} 15 ${mid - 1} 7 M${mid} 21 q-8 -1 -8 -7 M${mid + 1} 17 q8 -1 7 -7`} stroke="var(--oh-good)" strokeWidth="3" fill="none" strokeLinecap="round" />
      )}
      {(tile === 'urchin' || tile === 'caught') && <UrchinGlyph x={mid} awake={tile === 'urchin'} />}
      {tile === 'caught' && <circle cx={mid} cy={17} r={14} fill="none" stroke="var(--oh-together)" strokeWidth="2.5" />}
    </g>
  );
}

function Tiles({ rows }: { rows: Tile[][] }) {
  const cols = Math.max(...rows.map((r) => r.length));
  return (
    <svg viewBox={`0 0 ${cols * CELL} ${rows.length * CELL}`} width={cols * CELL} height={rows.length * CELL} aria-hidden="true" className="max-w-full">
      {rows.map((row, y) => (
        <g key={y} transform={`translate(0 ${y * CELL})`}>
          {row.map((tile, x) => <TileGlyph key={x} tile={tile} x={x * CELL} />)}
        </g>
      ))}
    </svg>
  );
}

function Pads({ on, of }: { on: number; of: number }): ReactNode {
  return (
    <svg viewBox={`0 0 ${of * 30} 28`} width={of * 30} height={28} aria-hidden="true">
      {Array.from({ length: of }, (_, i) => (
        <g key={i} transform={`translate(${i * 30} 0)`} fill={i < on ? 'var(--oh-accent)' : 'var(--oh-line-strong)'}>
          <ellipse cx={14} cy={19} rx={7} ry={6} />
          <circle cx={5} cy={11} r={3} /><circle cx={11} cy={6} r={3} /><circle cx={18} cy={6} r={3} /><circle cx={24} cy={11} r={3} />
        </g>
      ))}
    </svg>
  );
}

function Rings(): ReactNode {
  return (
    <svg viewBox="0 0 102 102" width={84} height={84} aria-hidden="true">
      <g fill="none" stroke="var(--oh-primary)">
        <rect x={6} y={6} width={90} height={90} rx={12} strokeWidth={3} strokeDasharray="8 6" />
        <circle cx={51} cy={51} r={14} strokeWidth={3} /><circle cx={51} cy={51} r={26} strokeWidth={2} opacity={0.6} /><circle cx={51} cy={51} r={37} strokeWidth={1.5} opacity={0.35} />
      </g>
      <text x={51} y={58} textAnchor="middle" fontSize="20" fontWeight="700" fontFamily="var(--font-display)" fill="var(--oh-ink)">3</text>
    </svg>
  );
}

function Clock(): ReactNode {
  return (
    <svg viewBox="0 0 80 40" width={80} height={40} aria-hidden="true">
      <circle cx={20} cy={21} r={15} fill="var(--oh-surface-2)" stroke="var(--oh-primary)" strokeWidth={3} />
      <path d="M20 12 V21 L26 25" stroke="var(--oh-ink)" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <g fill="var(--oh-ink-2)" fontFamily="var(--font-display)" fontWeight={700}><text x={42} y={30} fontSize={18}>z</text><text x={55} y={20} fontSize={13}>z</text><text x={65} y={12} fontSize={10}>z</text></g>
    </svg>
  );
}

export const POOL_HOW_TO: HowToStep[] = [
  {
    title: 'Numbers are neighbours',
    body: 'A 2 means two sleepy urchins touch that cell, corners included. Clear sand means none do.',
    art: <Tiles rows={[['sand', 'urchin', 1], ['urchin', 2, 0]]} />,
  },
  {
    title: 'Dip to open, kelp to mark',
    body: 'Hold a cell to do the other one. Slide to aim if your thumb is in the way.',
    art: <Tiles rows={[['sand', 'pick', 'kelp', 'sand']]} />,
  },
  {
    title: 'Let the number do the work',
    body: 'Tap a number that already has its kelp and the rest opens for you.',
    art: <Tiles rows={[['kelp', 1, 'pick', 'pick']]} />,
  },
  {
    title: 'Three ouches and the tide comes in',
    body: 'No pool ever needs a guess: there is always a cell you can be sure about.',
    art: <Pads on={2} of={3} />,
  },
  {
    title: 'Take your time together',
    body: 'In a shared pool the tide clock naps while you think. Come back in an hour or a week.',
    art: <Clock />,
  },
];

export const HUNT_HOW_TO: HowToStep[] = [
  {
    title: 'Here you want the urchins',
    body: 'Find one and it goes in your bucket: a point, and you dip again.',
    art: <Tiles rows={[['caught', 'caught', 'pick']]} />,
  },
  {
    title: 'Sand passes the turn',
    body: 'Open plain sand and your turn ends, leaving a clue for both of you.',
    art: <Tiles rows={[['sand', 3, 'sand']]} />,
  },
  {
    title: 'First to 15 fills the bucket',
    body: 'There are 29 urchins in the pool, so somebody always gets there. You both earn the same Shells.',
    art: <Tiles rows={[['caught', 1, 'caught', 2, 'caught']]} />,
  },
  {
    title: 'One sonar ping each',
    body: 'It counts the urchins in a 3×3 patch, for your eyes only. It does not end your turn.',
    art: <Rings />,
  },
  {
    title: 'Second place gets a splash',
    body: 'Whoever goes second gets a fresh splash of open sand to start from. Next hunt, you swap.',
    art: <Tiles rows={[[0, 0, 1, 'sand'], [0, 1, 2, 'sand']]} />,
  },
];

/** What each comfort level changes, for the kit's picker. */
export function describeComfort(level: 'calm' | 'rolling' | 'choppy'): string[] {
  if (level === 'calm') {
    return [
      'Ask for a hint: a safe cell lights up, with the numbers that prove it',
      'Long-presses wait a little longer, so a slow tap never plants kelp by accident',
      'Three ouches before the tide comes in',
    ];
  }
  if (level === 'choppy') return ['No hints', 'Solo pools end on the first ouch', "Shared pools keep the team's three"];
  return ['No hints', 'Three ouches before the tide comes in'];
}
