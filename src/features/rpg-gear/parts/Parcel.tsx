// Parcels: brown paper for finds, coloured paper with a bow for gifts, a hank of line for materials, a cloth on the bench.
import type { CSSProperties } from 'react';
import { cx } from '@/core/ui';
import type { HeroLook } from '@/kits/rpg-engine';

export type ParcelLook = 'found' | 'gift' | 'bundle' | 'cloth';
export interface Paper { look: ParcelLook; paper?: string; ribbon?: string }
const BROWN = '#c99a5f';

/** Gift paper in the giver's own colours. */
export const paperOf = (look: ParcelLook, giver?: HeroLook): Paper =>
  (look === 'gift' && giver ? { look, paper: giver.palette.accent, ribbon: giver.palette.main } : { look });

const Bow = () => (
  <g className="gear-p-bow" fill="var(--gear-ribbon)" stroke="#3b2a1a" strokeOpacity="0.55" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M60 58C48 38 27 35 27 47 27 59 46 63 60 60 74 63 93 59 93 47 93 35 72 38 60 58Z" />
    <path d="M57 60 44 82 52 80 56 88 61 62ZM63 60 76 82 68 80 64 88 59 62Z" />
    <circle cx="60" cy="59" r="6" />
  </g>
);

function Paper4({ look }: { look: 'found' | 'gift' }) {
  const flap = (side: string, d: string) => <path className={`gear-p-flap gear-p-flap--${side}`} d={d} />;
  return (
    <>
      <rect x="20" y="22" width="80" height="78" rx="7" fill="var(--gear-paper)" />
      <rect x="20" y="22" width="80" height="78" rx="7" fill="#2b1a08" fillOpacity="0.26" />
      <g fill="var(--gear-paper)" stroke="#3b2a1a" strokeOpacity="0.5" strokeWidth="1.6" strokeLinejoin="round">
        {flap('left', 'M20 26Q20 22 23 23L63 61 23 99Q20 100 20 96Z')}
        {flap('right', 'M100 26Q100 22 97 23L57 61 97 99Q100 100 100 96Z')}
        {flap('top', 'M24 22H96Q100 22 97 25L60 64 23 25Q20 22 24 22Z')}
        {flap('bottom', 'M24 100H96Q100 100 97 97L60 57 23 97Q20 100 24 100Z')}
      </g>
      {look === 'gift' && (
        <g className="gear-p-spots" fill="#fff" fillOpacity="0.5">
          {[[36, 40], [84, 42], [34, 82], [86, 80], [60, 34], [60, 90]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" />)}
        </g>
      )}
      <g className="gear-p-string" fill="none" strokeLinecap="round">
        <path d="M60 21V101M19 61H101" stroke="#3b2a1a" strokeOpacity="0.4" strokeWidth={look === 'gift' ? 9 : 5} />
        <path d="M60 21V101M19 61H101" stroke="var(--gear-ribbon)" strokeWidth={look === 'gift' ? 6.4 : 3} strokeDasharray={look === 'gift' ? undefined : '5 1.4'} />
        {look === 'gift' ? <Bow /> : (
          <g className="gear-p-bow" stroke="#f3e3bf" strokeWidth="3">
            <path d="M60 60C46 42 34 46 36 54S52 64 60 60C74 64 88 60 84 52S70 44 60 60M59 61 46 78M61 61 76 76" />
          </g>
        )}
      </g>
    </>
  );
}

const Hank = () => (
  <g fill="none" strokeLinecap="round">
    <ellipse cx="60" cy="64" rx="36" ry="28" stroke="#3b2a1a" strokeOpacity="0.45" strokeWidth="23" />
    <ellipse cx="60" cy="64" rx="36" ry="28" stroke="#d9b26f" strokeWidth="19" />
    {[0, 1, 2].map((i) => <ellipse key={i} cx="60" cy="64" rx={29 + i * 7} ry={21 + i * 7} stroke="#a87b3d" strokeWidth="1.8" strokeDasharray="7 3" />)}
    <path d="M52 27 50 55M60 26V55M68 27 70 55" stroke="#3b2a1a" strokeOpacity="0.45" strokeWidth="9" />
    <path d="M52 27 50 55M60 26V55M68 27 70 55" stroke="#c1564a" strokeWidth="6" />
    <path d="M91 80Q104 88 99 101" stroke="#d9b26f" strokeWidth="7" />
  </g>
);

const Cloth = () => (
  <g stroke="#3b2a1a" strokeOpacity="0.5" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M12 98H108V106H12Z" fill="#a97b4c" />
    <path className="gear-p-cloth" fill="#7fa9a3" d="M17 99C22 66 33 34 60 33 87 34 98 66 103 99 96 95 92 102 85 98 78 94 74 102 66 98 58 94 53 102 45 98 38 94 32 102 25 98 22 96 20 97 17 99Z" />
    <g className="gear-p-cloth" fill="none" stroke="#e7f1ea" strokeOpacity="0.75" strokeWidth="2.4"><path d="M44 40Q35 62 32 92M60 36V93M76 40Q85 62 88 92" /></g>
  </g>
);

export function ParcelArt({ paper, size, open, className }: { paper: Paper; size: number; open?: boolean; className?: string }) {
  const { look } = paper;
  const style = { '--gear-paper': paper.paper ?? BROWN, '--gear-ribbon': paper.ribbon ?? '#f3e3bf' } as CSSProperties;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" overflow="visible" aria-hidden="true" className={cx('gear-parcel', className)} data-open={open || undefined} style={style}>
      <ellipse cx="60" cy="106" rx="42" ry="6" fill="rgb(var(--oh-shadow-rgb) / 0.2)" />
      {look === 'bundle' ? <Hank /> : look === 'cloth' ? <Cloth /> : <Paper4 look={look} />}
    </svg>
  );
}
