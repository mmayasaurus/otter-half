// The inventory drawer: what is not on show, ready to be dragged or tapped into the room (spec 3.3).
import { memo, useMemo, useState, type PointerEvent } from 'react';
import { Chip, Tabs } from '@/core/ui';
import { ItemArt } from '@/kits/pet-goods-kit';
import { S, ZONE_HOME } from '../content/strings';
import { drawerPieces, type DrawerTab } from '../logic/pieces';
import { ROOMS, hasZone, isLane } from '../logic/rooms';
import { roomIsFull, useDen } from '../store/den';
import type { DenPiece, RoomKey, Zone } from '../types';
import { ZoneGlyph } from './ZoneGlyph';

export type ZoneChip = 'all' | 'floor' | 'wall' | 'hang' | 'rug' | 'shelf' | 'water';
const inChip = (chip: ZoneChip, zone: Zone) => chip === 'all' || chip === zone || (chip === 'shelf' && zone === 'rack');

export interface DrawerProps {
  room: RoomKey;
  tab: DrawerTab;
  chip: ZoneChip;
  onTab(tab: DrawerTab): void;
  onChip(chip: ZoneChip): void;
  onPick(piece: DenPiece): void;
  onGrab(id: string, event: PointerEvent<HTMLElement>): void;
  onHint(text: string): void;
  picked: string | null;
  dragging: string | null;
}

interface Stack { piece: DenPiece; count: number }

/** Identical things share a tile; anything with its own story (a woven blanket) keeps its own. */
function stacks(pieces: readonly DenPiece[]): Stack[] {
  const out = new Map<string, Stack>();
  for (const piece of pieces) {
    const { item } = piece;
    const key = item.meta ? piece.id : `${item.itemId}|${item.variant ?? ''}|${item.owner}|${piece.where}`;
    const there = out.get(key);
    if (there) there.count += 1; else out.set(key, { piece, count: 1 });
  }
  return [...out.values()];
}

/** Memoised: a drag asks the room to draw at every new cell, and the drawer has nothing to add to that. */
export const Drawer = memo(function Drawer({ room, tab, chip, onTab, onChip, onPick, onGrab, onHint, picked, dragging }: DrawerProps) {
  const den = useDen();
  const mine = useMemo(() => drawerPieces(den.state, 'mine', den.me.id), [den.state, den.me.id]);
  const chest = useMemo(() => drawerPieces(den.state, 'chest', den.me.id), [den.state, den.me.id]);
  const all = tab === 'mine' ? mine : chest;
  const shown = useMemo(() => stacks(all.filter((p) => inChip(chip, p.def.zone))), [all, chip]);
  const full = roomIsFull(den.state, room);
  const chips: ZoneChip[] = ['all', 'floor', 'wall', 'hang', 'rug', 'shelf', ...(room === 'commons' ? ['water' as const] : [])];
  // one row of tiles for large text and for short phones, where the room needs the space more
  const [single] = useState(() => parseFloat(getComputedStyle(document.documentElement).fontSize) >= 24 || window.innerHeight < 700);

  return (
    <>
      <div className="px-3 pt-1">
        <Tabs
          label="Where to take from" fit value={tab} onChange={onTab}
          tabs={[{ value: 'mine', label: `${S.tabs.mine} · ${mine.length}` }, { value: 'chest', label: `${S.tabs.chest} · ${chest.length}` }]}
        />
      </div>
      <div className="holt-strip flex shrink-0 gap-1.5 overflow-x-auto px-3 py-2" role="group" aria-label="Kind of piece">
        {chips.map((c) => <Chip key={c} size="sm" selected={chip === c} onClick={() => onChip(c)}>{S.chips[c]}</Chip>)}
      </div>
      {shown.length === 0 ? (
        <p className="px-6 py-7 text-center text-sm text-ink-2">{all.length === 0 ? S.emptyTab[tab] : S.emptyChip}</p>
      ) : (
        <div className="holt-strip grid auto-cols-[4.6rem] grid-flow-col gap-2 overflow-x-auto px-3 pb-2" style={{ gridTemplateRows: `repeat(${single || shown.length <= 4 ? 1 : 2}, auto)` }} data-testid="drawer-tiles">
          {shown.map(({ piece, count }) => {
            const here = hasZone(ROOMS[room], piece.def.zone);
            const theirs = tab === 'chest' && piece.item.owner !== 'raft';
            const owner = theirs ? (piece.item.owner === den.me.id ? den.me : den.partner) : null;
            const dim = !here || (full && isLane(piece.def.zone)) || (tab === 'chest' && !den.online);
            const label = [piece.def.name, count > 1 ? `${count} of them` : '', S.chips[piece.def.zone === 'rack' ? 'shelf' : piece.def.zone].toLowerCase(), owner ? `belongs to ${owner.name}` : ''].filter(Boolean).join(', ');
            return (
              <button
                key={piece.id} type="button" data-tile={piece.id} data-held={den.live.held.has(piece.id) ? '' : undefined} aria-label={label} aria-pressed={picked === piece.id}
                className={`holt-tile relative flex flex-col items-center gap-0.5 rounded-control border bg-surface px-1 pt-1.5 pb-1 text-ink select-none ${picked === piece.id ? 'border-tone ring-2 ring-tone' : 'border-line'}`}
                style={{ ...(den.live.held.has(piece.id) ? { outline: `2.5px dashed ${den.partner?.color ?? 'var(--oh-focus)'}`, outlineOffset: -1 } : {}), opacity: dragging === piece.id && count === 1 ? 0.35 : dim ? 0.55 : 1 }}
                onPointerDown={(event) => { if (here) onGrab(piece.id, event); }}
                onContextMenu={(event) => event.preventDefault()}
                onClick={() => { if (here) onPick(piece); else onHint(ZONE_HOME[piece.def.zone]); }}
              >
                <span className="pointer-events-none"><ItemArt itemId={piece.item.itemId} size={44} decorative {...(piece.item.variant ? { variant: piece.item.variant } : {})} {...(piece.item.meta ? { meta: piece.item.meta } : {})} /></span>
                <span className="pointer-events-none line-clamp-2 flex min-h-7 w-full items-center justify-center text-center text-xs leading-3.5">{piece.def.name}</span>
                <span className="pointer-events-none absolute top-1 left-1 text-ink-3"><ZoneGlyph zone={piece.def.zone} /></span>
                {count > 1 && <span className="pointer-events-none absolute top-1 right-1 rounded-pill bg-surface-2 px-1 text-xs text-ink-2 nums">×{count}</span>}
                {owner && (
                  <span className="pointer-events-none absolute top-1 right-1 flex size-4 items-center justify-center rounded-full border border-surface text-[0.6rem] font-bold text-ink" style={{ background: `color-mix(in oklab, ${owner.color} 45%, var(--oh-surface))` }}>
                    {owner.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
});
