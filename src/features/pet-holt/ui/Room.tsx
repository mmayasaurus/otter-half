// One room with everything in it, at any size: the overview, the close-up and the arranging view are the same tree.
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from 'react';
import { useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { formatRelative } from '@/core/ui';
import { S } from '../content/strings';
import { describeRoom, otterWords, placeOf } from '../logic/describe';
import { piecesIn } from '../logic/pieces';
import { ROOMS } from '../logic/rooms';
import { ring } from '../sounds';
import { useDen, type Den } from '../store/den';
import type { RoomKey } from '../types';
import { Crate, type CrateStage } from './Crate';
import { useOnScreen } from './useOnScreen';
import { DenOtter } from './DenOtter';
import { FlagArt, MouthWater, RoomArt } from './RoomArt';
import { Piece } from './Piece';
import { ROOM_HEIGHT, boxOf, nearestBox, type Box } from './geometry';
import type { Scene } from './useScene';

const TOUCH_REACH = 22;

export function roomTitle(den: Den, room: RoomKey): string {
  if (room === 'commons') return S.commons;
  if (room === den.myNook) return S.yourNook;
  return den.partner ? S.theirNook(den.otterName(den.partner.id)) : S.sparePlaque;
}

export interface RoomProps {
  room: RoomKey;
  cell: number;
  scene: Scene;
  /** 'den': the small overview, where quiet things lead into the room */
  mode: 'den' | 'close' | 'edit';
  /** a tap that landed on nothing in particular, in cells */
  onOpen?(at: { x: number; y: number }): void;
  onSlotPiece?(slot: string): void;
  selected?: string | null;
  dragging?: string | null;
  pulse?: string | null;
  /** where the watching otter looks, as a column */
  lookAt?: number | null;
  onPieceTap?(id: string, at: { x: number; y: number }): void;
  onGrab?(id: string, event: PointerEvent<HTMLElement>): void;
  onArrange?(): void;
  innerRef?: RefObject<HTMLDivElement | null>;
  children?: ReactNode;
}

export function Room({ room, cell, scene, mode, onOpen, onSlotPiece, selected, dragging, pulse, lookAt, onPieceTap, onGrab, onArrange, innerRef, children }: RoomProps) {
  const den = useDen();
  const still = useReducedMotion();
  const own = useRef<HTMLDivElement>(null);
  const root = innerRef ?? own;
  const spec = ROOMS[room];
  const [taps, setTaps] = useState<Record<string, number>>({});
  const [note, setNote] = useState<{ id: string; text: string } | null>(null);
  const [crate, setCrate] = useState<CrateStage>('shut');
  const edit = mode === 'edit';

  const pieces = useMemo(() => piecesIn(den.state, room).map((piece) => ({ piece, box: boxOf(room, piece.def, piece.spot) })), [den.state, room]);
  // whatever was here when the room first drew does not pop in
  const first = useRef<Set<string> | null>(null);
  if (den.ready && !first.current) first.current = new Set(pieces.map((p) => p.piece.id));

  const title = roomTitle(den, room);
  const otters = scene.otters.filter((o) => o.room === room);
  const flags = den.flags.shown.filter((p) => p.where === room);
  const flagged = new Set(flags.map((p) => p.id));
  const partnerColor = den.partner?.color ?? 'var(--color-tone)';

  const cellsAt = (clientX: number, clientY: number) => {
    const rect = root.current?.getBoundingClientRect();
    return rect ? { x: (clientX - rect.left) / cell, y: (clientY - rect.top) / cell } : { x: 0, y: 0 };
  };

  const tapPiece = (id: string, at?: { x: number; y: number }) => {
    const found = pieces.find((p) => p.piece.id === id);
    if (!found) return;
    const { piece, box } = found;
    if (onPieceTap) { onPieceTap(id, at ?? { x: box.x + box.w / 2, y: box.y + box.h / 2 }); return; }
    if (flagged.has(id) && piece.doc?.arrived) {
      den.tapFlag(id);
      setNote({ id, text: S.flag(den.otterName(piece.doc.arrived.by), formatRelative(piece.doc.arrived.at)) });
      setTimeout(() => setNote((n) => (n?.id === id ? null : n)), 3600);
    }
    const sounding = piece.def.sound !== undefined;
    if (mode === 'close' && piece.spot.slot && onSlotPiece) { onSlotPiece(piece.spot.slot); return; }
    if (mode === 'den' && !sounding && !piece.def.animated && !flagged.has(id)) { onOpen?.({ x: box.x, y: box.y }); return; }
    if (sounding && den.sound !== 'off') ring(id, piece.def.itemId, now());
    setTaps((t) => ({ ...t, [id]: (t[id] ?? 0) + 1 }));
  };

  // pieces are memoised: during a drag only the marks around them change, so what they are given has to stay the same
  const tapRef = useRef(tapPiece);
  useLayoutEffect(() => { tapRef.current = tapPiece; });
  const onTap = useCallback((id: string) => tapRef.current(id), []);

  return (
    <div
      ref={root} role="group" data-room={room}
      aria-label={describeRoom(den.state, room, title, otters.map((o) => otterWords(den.otterName(o.memberId), o.pose)))}
      className="holt-room" style={{ width: spec.cols * cell, height: ROOM_HEIGHT * cell, cursor: mode === 'den' ? 'pointer' : undefined }}
      onClick={(event) => {
        // React hands clicks in a crate's sheet up to the room it was opened from
        if (!event.currentTarget.contains(event.target as Node)) return;
        const at = cellsAt(event.clientX, event.clientY);
        const near = nearestBox(pieces.map((p) => ({ id: p.piece.id, box: p.box })), at, TOUCH_REACH / cell);
        if (near) tapPiece(near.id, at);
        else onOpen?.(at);
      }}
    >
      <RoomArt room={room} tod={scene.tod} />
      {pieces.map(({ piece, box }, i) => (
        <Piece
          key={piece.id} piece={piece} box={box} cell={cell} still={still} edit={edit} hidden={dragging === piece.id}
          selected={selected === piece.id} pulse={pulse === piece.id} taps={taps[piece.id] ?? 0}
          fresh={first.current !== null && !first.current.has(piece.id)}
          stagger={piece.doc?.moved.batch ? i * 30 : 0}
          holder={den.live.held.has(piece.id) ? partnerColor : undefined}
          label={`${piece.def.name}, ${placeOf(piece)}, ${title}${flagged.has(piece.id) ? `, ${S.newFrom(den.personName(piece.doc!.arrived!.by))}` : ''}${den.live.held.has(piece.id) ? `, in ${den.personName(den.partner!.id)}’s paws` : ''}`}
          onTap={onTap} {...(onGrab ? { onGrab } : {})}
        />
      ))}
      {otters.map((spot) => (
        <DenOtter
          key={spot.memberId} spot={spot} cell={cell} cols={spec.cols} mine={spot.memberId === den.me.id} quiet={den.quiet} still={still}
          watching={edit} cheer={crate === 'open'} label={otterWords(den.otterName(spot.memberId), spot.pose)}
          lean={edit && lookAt != null && !still ? Math.max(-6, Math.min(6, (lookAt - spot.x - 1) * 1.6)) : 0}
        />
      ))}
      {room === 'commons' && <MouthWater />}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'var(--h-wash)', zIndex: 95 }} />
      {!edit && flags.map((piece) => (
        <Flag key={piece.id} box={boxOf(room, piece.def, piece.spot)} cell={cell} cols={spec.cols} color={partnerColor} />
      ))}
      {!edit && ((room === den.myNook && den.crates.mine) || (room === 'commons' && den.crates.raft) || crate !== 'shut') && (
        <Crate kind={room === 'commons' ? 'raft' : 'mine'} cell={cell} cols={spec.cols} stage={crate} setStage={setCrate} {...(onArrange ? { onArrange } : {})} />
      )}
      {room !== 'commons' && room !== den.myNook && !den.partner && (
        <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 text-center font-display" style={{ top: cell * 4.1, fontSize: Math.max(12, cell * 0.42), color: 'var(--h-plaque-ink)', opacity: 0.62, zIndex: 25 }}>{S.spareChalk}</p>
      )}
      {note && <Note box={pieces.find((p) => p.piece.id === note.id)?.box} cell={cell} cols={spec.cols} text={note.text} />}
      {children}
    </div>
  );
}

function Flag({ box, cell, cols, color }: { box: Box; cell: number; cols: number; color: string }) {
  const size = Math.max(16, cell * 0.8);
  const x = Math.min(cols * cell - size, (box.x + box.w) * cell - size * 0.55);
  return (
    <div className="pointer-events-none holt-abs" data-testid="paw-flag" style={{ width: size, height: size * 1.15, zIndex: 100, transform: `translate3d(${x}px, ${Math.max(0, box.y * cell - size * 0.5)}px, 0)` }}>
      <FlagArt color={color} />
    </div>
  );
}

function Note({ box, cell, cols, text }: { box: Box | undefined; cell: number; cols: number; text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useOnScreen(ref, `${text}|${box?.x}|${box?.y}`);
  if (!box) return null;
  const right = box.x + box.w / 2 > cols / 2;
  const above = box.y > 1.6;
  return (
    <div ref={ref} className="pointer-events-none absolute w-max" style={{
      zIndex: 110, ...(right ? { right: Math.max(4, (cols - box.x - box.w) * cell) } : { left: Math.max(4, box.x * cell) }),
      ...(above ? { bottom: (ROOM_HEIGHT - box.y) * cell + 6 } : { top: (box.y + box.h) * cell + 6 }),
    }}>
      <div className="holt-bubble max-w-52 rounded-card border border-line bg-surface px-3 py-1.5 text-sm text-ink shadow-pop" role="status">{text}</div>
    </div>
  );
}
