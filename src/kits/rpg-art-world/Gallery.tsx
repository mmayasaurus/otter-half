import type { JSX, ReactNode } from 'react';
import { FrayMascot } from './FrayMascot';
import { FAMILY_IDS } from './ids';
import { REGION_IDS } from './geom';
import { REGION_COLORS } from './palette';
import { LooseEnd } from './LooseEnd';

const Tile = ({ bg, children }: { bg: string; children: ReactNode }): JSX.Element => <div style={{ background: bg }} className="grid place-items-center rounded-xl p-2">{children}</div>;

export function WorldArtGallery(): JSX.Element {
  const q = new URLSearchParams(window.location.search);
  const view = q.get('view') ?? 'ends';
  const px = Number(q.get('px') ?? 86);
  return (
    <div className="grid gap-2 p-2">
      {view === 'ends' && FAMILY_IDS.map((f, n) => (
        <div key={f} className="grid grid-cols-4 gap-1">
          {([1, 2, 3, 4] as const).map((t) => <Tile key={t} bg={REGION_COLORS[REGION_IDS[(n + t) % 10]!].a}><LooseEnd defId={`${f}${t}`} family={f} tier={t} mood="tangled" size={px} still art={t === 2 ? 'le-left-behinds-mitten' : undefined} /></Tile>)}
        </div>
      ))}
      {view === 'moods' && FAMILY_IDS.map((f, n) => (
        <div key={f} className="grid grid-cols-4 gap-1">
          {(['wary', 'winding-up', 'settling', 'settled'] as const).map((m, t) => <Tile key={m} bg={REGION_COLORS[REGION_IDS[(n + t) % 10]!].a}><LooseEnd defId={`${f}${t}`} family={f} tier={(t + 1) as 1} mood={m} size={px} tangle={50} still={m !== 'settling'} /></Tile>)}
        </div>
      ))}
      {view === 'fray' && (['bouncy', 'holding', 'tangled', 'proud', 'asleep'] as const).map((m) => <Tile key={m} bg={REGION_COLORS['greenhush'].a}><FrayMascot mood={m} size={150} still /></Tile>)}
    </div>
  );
}
