import { TableGameScreen } from '@/kits/table-shell-kit';
import { def } from './def';
import { Resident } from './Residents';

const POOL = 'M-32 -42C-10 -45 12 -40 32 -42C41 -42 43 -34 42 -24C40 -6 44 10 42 30C42 40 36 43 26 42C8 40 -12 44 -30 42C-40 42 -43 36 -42 26C-40 8 -44 -10 -42 -30C-42 -38 -40 -42 -32 -42Z';
export default function DotsAndBoxes() {
  if (new URLSearchParams(location.search).has('gallery')) {
    return (
      <svg viewBox="0 0 400 800" width="390" style={{ background: '#E9D9B4' }}>
        {Array.from({ length: 24 }, (_, i) => (
          <g key={i} transform={`translate(${50 + 100 * (i % 4)} ${50 + 100 * Math.floor(i / 4)})`}>
            <path d={POOL} fill={i < 12 ? '#17595A' : '#F7E7C6'} stroke={i < 12 ? '#BFE3D6' : '#74451B'} strokeWidth={3} />
            <g transform="translate(-10 -5) scale(1.7)"><Resident who={(i % 12) + 1} inks={{ body: '#F7E7C6', edge: '#74451B' }} /></g>
            <g transform="translate(31 31) scale(0.7)"><Resident who={(i % 12) + 1} inks={{ body: '#F7E7C6', edge: '#74451B' }} /></g>
          </g>
        ))}
      </svg>
    );
  }
  return <TableGameScreen def={def} />;
}
