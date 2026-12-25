// The pieces list: every edit without a single drag, and the way in for screen readers (spec 3.4).
import { useMemo, useState } from 'react';
import { Button, EmptyState, ListRow, Menu, Section, Sheet, toast, type MenuItem } from '@/core/ui';
import { ItemArt } from '@/kits/pet-goods-kit';
import { S } from '../content/strings';
import { placeOf } from '../logic/describe';
import { drawerPieces, piecesIn, type PlacedPiece } from '../logic/pieces';
import { ROOMS, hasZone } from '../logic/rooms';
import { useDen, type Den } from '../store/den';
import type { DenPiece, RoomKey } from '../types';
import { roomTitle } from './Room';
import { usePieceActions } from './usePieceActions';

function ownerLine(den: Den, piece: DenPiece): string {
  const { owner } = piece.item;
  return owner === 'raft' ? S.list.raft : owner === den.me.id ? S.list.yours : S.list.theirs(den.personName(owner));
}

const Art = ({ piece }: { piece: DenPiece }) => (
  <ItemArt itemId={piece.item.itemId} size={44} decorative {...(piece.item.variant ? { variant: piece.item.variant } : {})} {...(piece.item.meta ? { meta: piece.item.meta } : {})} />
);

export function PiecesList({ room, open, editable, onClose }: { room: RoomKey; open: boolean; editable: boolean; onClose(): void }) {
  const den = useDen();
  const [adding, setAdding] = useState(false);
  const actions = usePieceActions((text) => { toast(text, { key: 'pet-holt' }); });
  const pieces = useMemo(() => piecesIn(den.state, room), [den.state, room]);
  const free = useMemo(() => [...drawerPieces(den.state, 'mine', den.me.id), ...drawerPieces(den.state, 'chest', den.me.id)], [den.state, den.me.id]);

  const menu = (piece: PlacedPiece): (MenuItem | false | 'divider')[] => {
    const { zone } = piece.def;
    const mayCome = piece.item.owner === 'raft' || piece.item.owner === den.me.id;
    return [
      { label: 'Move left', onSelect: () => { actions.step(piece, 'left'); } },
      { label: 'Move right', onSelect: () => { actions.step(piece, 'right'); } },
      zone === 'wall' && { label: 'Move up', onSelect: () => { actions.step(piece, 'up'); } },
      zone === 'wall' && { label: 'Move down', onSelect: () => { actions.step(piece, 'down'); } },
      { label: S.bar.flip, onSelect: () => { actions.flip(piece); } },
      (zone === 'floor' || zone === 'hang') && { label: piece.spot.depth === 1 ? S.bar.back : S.bar.forward, onSelect: () => { actions.depth(piece); } },
      'divider',
      room !== 'commons' && { label: S.bar.toCommons, onSelect: () => { actions.carry(piece, 'commons'); } },
      room === 'commons' && mayCome && hasZone(ROOMS[den.myNook], zone) && { label: S.bar.toNook, onSelect: () => { actions.carry(piece, den.myNook); } },
      { label: S.bar.away, onSelect: () => { actions.away(piece); } },
      actions.wasThere(piece) !== null && { label: S.bar.putBack, onSelect: () => { actions.putBack(piece); } },
    ];
  };

  return (
    <Sheet open={open} onClose={() => { setAdding(false); onClose(); }} size="half" title={adding ? S.list.addTitle : `${S.list.title} · ${roomTitle(den, room)}`}>
      {adding ? (
        <div className="flex flex-col gap-1 pb-4">
          <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>Back to the room</Button>
          {free.length === 0 && <EmptyState compact icon="🧺" title={S.emptyTab.mine} />}
          {free.map((piece) => {
            const was = actions.wasThere(piece);
            return (
              <ListRow
                key={piece.id} leading={<Art piece={piece} />} title={piece.def.name} subtitle={was ?? ownerLine(den, piece)}
                trailing={was && room === 'commons'
                  ? <Button size="sm" variant="secondary" onClick={() => { actions.putBack(piece); }}>{S.bar.putBack}</Button>
                  : <Button size="sm" variant="secondary" disabled={!hasZone(ROOMS[room], piece.def.zone)} aria-label={`${S.placeForMe}: ${piece.def.name}`} onClick={() => { actions.placeForMe(piece, room); }}>{S.placeForMe}</Button>}
              />
            );
          })}
        </div>
      ) : (
        <Section>
          <div className="flex flex-col gap-1 pb-4">
            {pieces.length === 0 && <EmptyState compact icon="🪺" title={S.list.empty} />}
            {pieces.map((piece) => (
              <ListRow
                key={piece.id} leading={<Art piece={piece} />} title={piece.def.name} subtitle={`${placeOf(piece)} · ${ownerLine(den, piece)}`}
                trailing={editable ? <Menu label={S.list.actions(piece.def.name)} items={menu(piece)} /> : undefined}
              />
            ))}
            {editable && <Button variant="secondary" block onClick={() => setAdding(true)}>{S.list.add}</Button>}
          </div>
        </Section>
      )}
    </Sheet>
  );
}
