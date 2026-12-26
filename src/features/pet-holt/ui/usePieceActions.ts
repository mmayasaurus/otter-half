// Everything a piece can do, worked out once for the piece bar, the pieces list and the chest (spec 3.3, 3.4).
import { useCallback } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { formatRelative, toast } from '@/core/ui';
import { S } from '../content/strings';
import { firstFit, stepSpot, type Direction } from '../logic/fit';
import { placeOf } from '../logic/describe';
import { canPutBack } from '../logic/moves';
import { isPlaced, piecesIn, type PlacedPiece } from '../logic/pieces';
import { ROOMS, hasZone } from '../logic/rooms';
import { useDen } from '../store/den';
import type { Action, DenPiece, MoveReason, RoomKey, Spot } from '../types';
import { tuckAway } from './tuck';

export interface PieceActions {
  /** each returns true when the piece is on its way; otherwise the reason has been said */
  step(piece: PlacedPiece, dir: Direction): boolean;
  flip(piece: PlacedPiece): boolean;
  depth(piece: PlacedPiece): boolean;
  /** `from`: what shows the piece right now, when that is not its place in the room */
  away(piece: DenPiece, from?: Element | null): boolean;
  carry(piece: DenPiece, to: RoomKey): boolean;
  place(piece: DenPiece, room: RoomKey, spot: Spot): boolean;
  placeForMe(piece: DenPiece, room: RoomKey): boolean;
  putBack(piece: DenPiece): boolean;
  takeHome(piece: DenPiece): boolean;
  /** 'was in the commons until…', when a partner's move can still be put back */
  wasThere(piece: DenPiece): string | null;
}

export function usePieceActions(say: (hint: string) => void): PieceActions {
  const den = useDen();
  const nav = useNav();
  const { act, state, hintFor, announce } = den;

  const refuse = useCallback((reason: MoveReason, piece: DenPiece, room: RoomKey) => {
    const text = hintFor(reason, piece, room);
    say(text);
    announce(text);
    haptics.tap();
    return false;
  }, [hintFor, say, announce]);

  const run = (piece: DenPiece, action: Action, room: RoomKey, spoken?: string): boolean => {
    const reason = act(piece.id, action);
    if (reason) return refuse(reason, piece, room);
    if (spoken) announce(spoken);
    return true;
  };
  const roomOf = (piece: DenPiece): RoomKey => (isPlaced(piece) ? piece.where : 'commons');
  const put = (piece: DenPiece, room: RoomKey, spot: Spot) => run(piece, { do: 'put', to: room, spot }, room, `${piece.def.name} is ${placeOf({ ...piece, where: room, spot } as PlacedPiece)}`);

  const place = (piece: DenPiece, room: RoomKey, spot: Spot) => {
    if (!put(piece, room, spot)) return false;
    sfx.play('place');
    haptics.light();
    return true;
  };

  /** Undo may be pressed before the first move has its answer: give that a moment. */
  const bringBack = async (piece: DenPiece, room: RoomKey, spot: Spot) => {
    let why = act(piece.id, { do: 'put', to: room, spot, restore: true });
    for (let i = 0; why === 'pending' && i < 12; i++) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      why = act(piece.id, { do: 'put', to: room, spot, restore: true });
    }
    if (why) toast(hintFor(why, piece, room), { key: 'pet-holt' });
  };

  return {
    place,
    step(piece, dir) {
      const spot = stepSpot(ROOMS[piece.where], piece, dir, piecesIn(state, piece.where));
      if (!spot) return refuse('occupied', piece, piece.where);
      sfx.play('tick');
      return put(piece, piece.where, spot);
    },
    flip(piece) {
      const { flip: was, ...spot } = piece.spot;
      sfx.play('flip', { volume: 0.6 });
      return run(piece, { do: 'put', to: piece.where, spot: was ? spot : { ...spot, flip: true } }, piece.where, `${piece.def.name} faces the other way`);
    },
    depth(piece) {
      const front = piece.spot.depth === 1;
      return run(piece, { do: 'put', to: piece.where, spot: { ...piece.spot, depth: front ? 0 : 1 } }, piece.where, `${piece.def.name} is ${front ? 'behind' : 'in front'}`);
    },
    away(piece, from) {
      if (!isPlaced(piece)) return false;
      const { where: room, spot } = piece;
      const home = room !== 'commons' && piece.item.owner !== 'raft';
      const shown = from ?? document.querySelector(`[data-piece="${CSS.escape(piece.id)}"]`);
      if (!run(piece, { do: 'away' }, room, home ? S.drawered : S.tucked)) return false;
      tuckAway(shown, home ? 'mine' : 'chest');
      sfx.play('whoosh', { volume: 0.4 });
      toast(home ? S.drawered : S.tucked, {
        key: 'pet-holt-away', duration: 6000,
        action: { label: S.undo, onClick: () => { void bringBack(piece, room, spot); } },
      });
      return true;
    },
    carry(piece, to) {
      const spot = firstFit(ROOMS[to], piece, piecesIn(state, to));
      if (!spot) return refuse(hasZone(ROOMS[to], piece.def.zone) ? 'occupied' : 'zone-not-here', piece, to);
      if (!place(piece, to, spot)) return false;
      toast(to === 'commons' ? S.movedTo.commons(piece.def.name) : S.movedTo.nook(piece.def.name), {
        key: 'pet-holt-away', action: { label: S.goLook, onClick: () => nav.go(`/room/${to === 'commons' ? 'commons' : 'mine'}?item=${encodeURIComponent(piece.id)}`) },
      });
      return true;
    },
    placeForMe(piece, room) {
      const spot = firstFit(ROOMS[room], piece, piecesIn(state, room));
      if (!spot) { say(S.noSpot); announce(S.noSpot); return false; }
      return place(piece, room, spot);
    },
    putBack(piece) {
      if (!run(piece, { do: 'undo' }, roomOf(piece), `${piece.def.name} is back where it was`)) return false;
      sfx.play('place');
      return true;
    },
    takeHome(piece) {
      if (!run(piece, { do: 'home' }, 'commons')) return false;
      toast(S.tookHome, { key: 'pet-holt-away' });
      return true;
    },
    wasThere(piece) {
      return canPutBack(piece, den.me.id, now()) ? S.wasThere(formatRelative(piece.doc!.moved.at)) : null;
    },
  };
}
