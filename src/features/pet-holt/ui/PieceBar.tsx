// The bar above the drawer: for a piece in the room, and for one in my paws (spec 3.3).
import type { ReactNode } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, FlipHorizontal2, Hand, House, Layers, Package, Undo2, Users, X } from 'lucide-react';
import { Button, IconButton } from '@/core/ui';
import { S } from '../content/strings';
import type { PlacedPiece } from '../logic/pieces';
import { useDen } from '../store/den';
import type { DenPiece, RoomKey } from '../types';
import { ZoneGlyph } from './ZoneGlyph';
import type { PieceActions } from './usePieceActions';

function Head({ piece, note, onClose }: { piece: DenPiece; note?: string | null; onClose(): void }) {
  return (
    <div className="flex items-center gap-2 pl-4 pr-2">
      <span className="text-ink-3"><ZoneGlyph zone={piece.def.zone} size={18} /></span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-lg leading-tight text-ink">{piece.def.name}</p>
        {note && <p className="truncate text-sm text-ink-2">{note}</p>}
      </div>
      <IconButton label={S.bar.close} icon={X} onClick={onClose} />
    </div>
  );
}

function Act({ icon, children, onClick }: { icon: ReactNode; children: string; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-13 min-w-15 flex-1 flex-col items-center justify-center gap-0.5 rounded-control border border-line bg-surface px-2 py-1 text-xs text-ink shadow-card active:translate-y-px">
      <span aria-hidden="true" className="text-tone [&_svg]:size-5">{icon}</span>
      {children}
    </button>
  );
}

export function PieceBar({ piece, room, actions, onClose }: { piece: PlacedPiece; room: RoomKey; actions: PieceActions; onClose(): void }) {
  const den = useDen();
  const { zone } = piece.def;
  const was = actions.wasThere(piece);
  const mayCome = piece.item.owner === 'raft' || piece.item.owner === den.me.id;
  const other = room === 'commons' ? (mayCome && zone !== 'water' && zone !== 'rack' ? den.myNook : null) : 'commons';
  return (
    <div role="group" aria-label={piece.def.name} data-testid="piece-bar" className="flex flex-col gap-2 pt-1 pb-2">
      <Head piece={piece} note={was} onClose={onClose} />
      <div className="flex flex-wrap gap-2 px-3">
        <Act icon={<ArrowLeft />} onClick={() => actions.step(piece, 'left')}>{S.bar.left}</Act>
        <Act icon={<ArrowRight />} onClick={() => actions.step(piece, 'right')}>{S.bar.right}</Act>
        {zone === 'wall' && <Act icon={<ArrowUp />} onClick={() => actions.step(piece, 'up')}>{S.bar.up}</Act>}
        {zone === 'wall' && <Act icon={<ArrowDown />} onClick={() => actions.step(piece, 'down')}>{S.bar.down}</Act>}
        <Act icon={<FlipHorizontal2 />} onClick={() => actions.flip(piece)}>{S.bar.flip}</Act>
        {(zone === 'floor' || zone === 'hang') && <Act icon={<Layers />} onClick={() => actions.depth(piece)}>{piece.spot.depth === 1 ? S.bar.back : S.bar.forward}</Act>}
      </div>
      <div className="flex flex-wrap gap-2 px-3">
        {other && <Button size="sm" variant="secondary" className="flex-1" icon={other === 'commons' ? Users : House} onClick={() => { if (actions.carry(piece, other)) onClose(); }}>{other === 'commons' ? S.bar.toCommons : S.bar.toNook}</Button>}
        <Button size="sm" variant="secondary" className="flex-1" icon={Package} onClick={() => { if (actions.away(piece)) onClose(); }}>{S.bar.away}</Button>
        {was && <Button size="sm" className="basis-full" icon={Undo2} onClick={() => actions.putBack(piece)}>{S.bar.putBack}</Button>}
      </div>
    </div>
  );
}

export function PawBar({ piece, room, actions, onClose }: { piece: DenPiece; room: RoomKey; actions: PieceActions; onClose(): void }) {
  const den = useDen();
  const was = actions.wasThere(piece);
  const done = (ok: boolean) => { if (ok) onClose(); };
  return (
    <div role="group" aria-label={piece.def.name} data-testid="paw-bar" className="flex flex-col gap-2 pt-1 pb-2">
      <Head piece={piece} note={was} onClose={onClose} />
      <p className="px-4 text-sm text-ink-2">{S.inPaw(piece.def.name)}</p>
      <div className="flex flex-wrap gap-2 px-3">
        {was && room === 'commons' && <Button size="sm" className="basis-full" icon={Undo2} onClick={() => done(actions.putBack(piece))}>{S.bar.putBack}</Button>}
        <Button size="sm" variant={was && room === 'commons' ? 'secondary' : 'primary'} className="flex-1" icon={Hand} onClick={() => done(actions.placeForMe(piece, room))}>{S.placeForMe}</Button>
        {piece.where === 'chest' && piece.item.owner === den.me.id && <Button size="sm" variant="secondary" className="flex-1" icon={House} onClick={() => done(actions.takeHome(piece))}>{S.takeHome}</Button>}
        <Button size="sm" variant="ghost" className="flex-1" onClick={onClose}>{S.neverMind}</Button>
      </div>
    </div>
  );
}
