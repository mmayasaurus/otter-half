// One room up close, and the arranging view with its drawer (spec 3.2, 3.3).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { BookMarked, Check, List, PencilRuler } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Screen, toast } from '@/core/ui';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { S } from '../content/strings';
import { fittingSpots, snap } from '../logic/fit';
import { columnOf, isPlaced, piecesIn, type DrawerTab } from '../logic/pieces';
import { ROOMS, fixtureOfSlot, hasZone, isLane } from '../logic/rooms';
import { roomIsFull, useDen } from '../store/den';
import type { DenPiece, RoomKey, SpotReason } from '../types';
import { Drawer, type ZoneChip } from '../ui/Drawer';
import { Earth } from '../ui/RoomArt';
import { landHere } from '../store/gestures';
import { PieceArt } from '../ui/Piece';
import { PawBar, PieceBar } from '../ui/PieceBar';
import { PiecesList } from '../ui/PiecesList';
import { Room, roomTitle } from '../ui/Room';
import { ShelfSheet } from '../ui/sheets';
import { boxOf, centreOf, heldBox } from '../ui/geometry';
import { useDrag } from '../ui/useDrag';
import { usePieceActions } from '../ui/usePieceActions';
import { useSize, type Scene } from '../ui/useScene';
import { Banner } from '../ui/Banner';

export type Which = 'mine' | 'theirs' | 'commons';
const HINT_MS = 3600;
/** Arrange was pressed in this visit, so leaving it can simply go back. */
let pushedEdit = false;

export function RoomScreen({ which, scene }: { which: Which; scene: Scene }) {
  const den = useDen();
  const nav = useNav();
  const theirs: RoomKey = den.myNook === 'west' ? 'east' : 'west';
  const room: RoomKey = which === 'commons' ? 'commons' : which === 'mine' ? den.myNook : theirs;
  const arrangeable = which !== 'theirs';
  const edit = arrangeable && nav.query.get('edit') === '1';
  const here = `/room/${which}`;
  const commons = room === 'commons';

  /* ---- size ---- */
  const [area, size] = useSize<HTMLDivElement>();
  const roomRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const byHeight = (size.height - 8) / 7;
  const cell = size.width === 0 ? 0 : Math.floor(Math.max(22, commons
    ? Math.min(byHeight, Math.max(40, Math.min(48, size.width / 9)))
    : Math.min(byHeight, size.width / 6.5, 84)));

  /* ---- hints, selection, the piece in my paws ---- */
  const [hint, setHint] = useState<string | null>(null);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(null), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);
  const actions = usePieceActions(setHint);
  const [selectedId, setSelected] = useState<string | null>(null);
  const [pawId, setPaw] = useState<string | null>(null);
  const [tab, setTab] = useState<DrawerTab>(commons ? 'chest' : 'mine');
  const [chip, setChip] = useState<ZoneChip>(nav.query.get('chip') === 'shelf' ? 'shelf' : 'all');
  const selectedPiece = selectedId ? den.state.pieces.get(selectedId) : undefined;
  const selected = selectedPiece && isPlaced(selectedPiece) && selectedPiece.where === room ? selectedPiece : null;
  const pawPiece = pawId ? den.state.pieces.get(pawId) : undefined;
  const paw = pawPiece && !isPlaced(pawPiece) ? pawPiece : null;

  useEffect(() => {
    if (!edit) { setSelected(null); setPaw(null); setHint(null); }
  }, [edit]);
  useEffect(() => {
    if (!selectedId || selected) return;
    setSelected(null);
    if (den.partner && selectedPiece?.doc?.moved.by === den.partner.id) toast(S.partnerMoved(den.partner.name), { key: 'pet-holt' });
  }, [selectedId, selected, selectedPiece, den.partner]);

  // the piece in my paws found a place without me
  useEffect(() => {
    if (!pawId || paw) return;
    setPaw(null);
    if (den.partner && pawPiece?.doc?.moved.by === den.partner.id) toast(S.conflictFirst(den.partner.name), { key: 'pet-holt', tone: 'warn' });
  }, [pawId, paw, pawPiece, den.partner]);

  /* ---- an arranging session ends when the view does ---- */
  const wrapUp = useRef(den.wrapUp);
  useLayoutEffect(() => { wrapUp.current = den.wrapUp; });
  useEffect(() => (edit ? () => wrapUp.current() : undefined), [edit]);

  /* ---- links from elsewhere: ?item= shows a piece, ?place= puts it in my paws ---- */
  const [pulse, setPulse] = useState<string | null>(null);
  const item = nav.query.get('item');
  const place = nav.query.get('place');
  const measured = cell > 0;
  useEffect(() => {
    const wanted = item ?? place;
    if (!wanted || !den.ready || !measured) return;
    const piece = den.state.pieces.get(wanted);
    if (piece && isPlaced(piece) && piece.where === room) {
      setPulse(piece.id);
      const strip = area.current;
      const box = boxOf(room, piece.def, piece.spot);
      if (strip && commons) strip.scrollTo({ left: (centreOf(box).x + 0.5) * cell - size.width / 2 });
    } else if (piece && edit) {
      setPaw(piece.id);
      setTab(piece.where === 'free' && piece.item.owner === den.me.id ? 'mine' : 'chest');
    }
    nav.go(edit ? `${here}?edit=1` : here, { replace: true });
  }, [item, place, den.ready, measured]);
  useEffect(() => {
    if (!pulse) return;
    const timer = setTimeout(() => setPulse(null), 2200);
    return () => clearTimeout(timer);
  }, [pulse]);

  /* ---- the commons opens on its middle ---- */
  const centred = useRef(false);
  useLayoutEffect(() => {
    if (!commons || !measured || centred.current || !area.current) return;
    centred.current = true;
    area.current.scrollLeft = (area.current.scrollWidth - area.current.clientWidth) / 2;
  }, [commons, measured, area]);

  /* ---- the drawer never shrinks while I arrange, or the room would jump under my finger ---- */
  const barRef = useRef<HTMLDivElement>(null);
  const [barHeight, setBarHeight] = useState(0);
  useLayoutEffect(() => {
    const height = edit ? Math.min(340, barRef.current?.offsetHeight ?? 0) : 0;
    if (!edit || height > barHeight) setBarHeight(height);
  });

  /* ---- dragging ---- */
  const others = useMemo(() => piecesIn(den.state, room), [den.state, room]);
  const drag = useDrag({
    room, cell, state: den.state, roomRef, stripRef: area, drawerRef, floatRef,
    onStart(piece) {
      const full = piece.where !== room && isLane(piece.def.zone) && roomIsFull(den.state, room);
      const reason = den.canLift(piece.id, room) ?? (full ? 'room-full' : null);
      if (reason) { const text = den.hintFor(reason, piece, room); setHint(text); den.announce(text); return false; }
      setPaw(null);
      setHint(null);
      if (commons || piece.where === 'chest') den.live.hold(piece.id);
      return true;
    },
    onDrop(piece, spot) {
      landHere(piece.id);
      return actions.place(piece, room, spot);
    },
    onAway(piece) {
      setSelected(null);
      return actions.away(piece, floatRef.current?.firstElementChild ?? null);
    },
    onTaken(piece) {
      if (!den.partner || den.state.pieces.get(piece.id)?.doc?.moved.by !== den.partner.id) return;
      const text = isPlaced(piece) ? S.conflictMoved(den.partner.name) : S.conflictFirst(den.partner.name);
      toast(text, { key: 'pet-holt', tone: 'warn' });
      den.announce(text);
    },
    onEnd: () => den.live.hold(null),
  });
  const { view, grab } = drag;
  const grabInRoom = useCallback((id: string, event: PointerEvent<HTMLElement>) => grab(id, 'room', event), [grab]);
  const grabInDrawer = useCallback((id: string, event: PointerEvent<HTMLElement>) => grab(id, 'drawer', event), [grab]);
  const pick = (piece: DenPiece) => {
    if (drag.justDragged()) return;
    const full = isLane(piece.def.zone) && roomIsFull(den.state, room);
    const reason = !hasZone(ROOMS[room], piece.def.zone) ? 'zone-not-here' : den.canLift(piece.id, room) ?? (full ? 'room-full' : null);
    if (reason && !(reason === 'not-yours' || reason === 'room-full')) { setHint(den.hintFor(reason, piece, room)); return; }
    if (reason) setHint(den.hintFor(reason, piece, room));
    if (reason !== 'room-full') setPaw(piece.id);
  };
  const pickRef = useRef(pick);
  useLayoutEffect(() => { pickRef.current = pick; });
  const onPick = useCallback((piece: DenPiece) => pickRef.current(piece), []);
  const dragged = view ? den.state.pieces.get(view.id) : undefined;
  const complaint: SpotReason | undefined = view?.snap && !view.snap.ok ? view.snap.reason : undefined;

  const placeAt = (at: { x: number; y: number }) => {
    if (!paw) return;
    const target = snap(ROOMS[room], paw, at, others);
    if (!target.ok || !target.spot) { setHint(target.reason ? den.hintFor(target.reason, paw, room) : S.noSpot); return; }
    landHere(paw.id);
    if (actions.place(paw, room, target.spot)) setPaw(null);
  };

  const targets = useMemo(() => (paw && !view ? fittingSpots(ROOMS[room], paw, others).map((spot) => boxOf(room, paw.def, spot)) : []), [paw, view, room, others]);
  const snapBox = dragged && view?.snap?.spot ? boxOf(room, dragged.def, view.snap.spot) : null;

  /* ---- leaving ---- */
  const done = () => {
    if (pushedEdit) { pushedEdit = false; nav.back(); } else nav.go(here, { replace: true });
  };
  const arrange = (extra = '') => { pushedEdit = true; nav.go(`${here}?edit=1${extra}`); };
  const shelf = nav.query.get('shelf');
  const list = nav.query.get('list') === '1';
  const closeSheet = () => nav.go(edit ? `${here}?edit=1` : here, { replace: true });

  const line = complaint && dragged ? den.hintFor(complaint, dragged, room)
    : view?.away ? S.dropAway : hint ?? (commons && !den.online ? S.offlineCommons
      : roomIsFull(den.state, room) ? den.hintFor('room-full', undefined, room) : S.dragHint);
  const partner = den.partner;
  const partnerHere = partner && den.live.partnerRoom === room;

  return (
    <Screen
      title={roomTitle(den, room)} padded={false} scroll={false} bodyClassName="flex flex-col"
      back={edit ? done : true} backLabel={edit ? S.footer.done : 'Back'}
      actions={(
        <>
          {partnerHere && <span role="img" aria-label={S.inTheDenToo(partner.name)} data-testid="partner-here"><OtterAvatar memberId={partner.id} size={32} ring /></span>}
          {edit && <Button size="sm" icon={Check} onClick={done}>{S.footer.done}</Button>}
        </>
      )}
      footer={edit ? undefined : arrangeable ? (
        <div className="flex gap-2">
          <Button block icon={PencilRuler} onClick={() => arrange()}>{S.footer.arrange}</Button>
          <Button variant="secondary" className="shrink-0 whitespace-nowrap" icon={BookMarked} onClick={() => nav.go(`/plans/${which}`)}>{S.footer.plans}</Button>
          <Button variant="ghost" className="shrink-0 whitespace-nowrap px-3" icon={List} onClick={() => nav.go(`${here}?list=1`, { replace: true })}>{S.footer.list}</Button>
        </div>
      ) : <p className="py-2 text-center text-ink-2">{partner ? S.theirsToArrange(den.otterName(partner.id)) : S.spareNook}</p>}
    >
      {!edit && !den.online && <div className="px-3 py-2"><Banner>{commons ? S.offlineCommons : S.offlineDen}</Banner></div>}
      <div className="relative min-h-0 flex-1">
      <Earth />
      <div
        ref={area} className="holt-strip absolute inset-0 flex items-center" data-testid="room-area"
        style={{ overflowX: commons ? 'auto' : 'hidden', overflowY: 'hidden', justifyContent: commons && cell * 13 > size.width ? 'flex-start' : 'center' }}
      >
        {measured && (
          <div className="holt-zoom shrink-0" style={{ padding: commons ? `0 ${cell / 2}px` : 0 }}>
            <Room
              room={room} cell={cell} scene={scene} mode={edit ? 'edit' : 'close'} innerRef={roomRef} pulse={pulse}
              {...(edit ? {
                selected: selected?.id ?? null, dragging: view?.id ?? null,
                lookAt: view?.snap?.spot && dragged ? (snapBox ? snapBox.x + snapBox.w / 2 : null) : selected ? columnOf(selected) : null,
                onGrab: grabInRoom,
                onPieceTap: (id, at) => {
                  if (drag.justDragged()) return;
                  if (paw) { placeAt(at); return; }
                  if (den.live.held.has(id)) { setHint(den.hintFor('held-by-partner', undefined, room)); return; }
                  sfx.play('tick', { volume: 0.5 });
                  setSelected((s) => (s === id ? null : id));
                },
                onOpen: (at) => { if (drag.justDragged()) return; if (paw) placeAt(at); else setSelected(null); },
              } : {
                onSlotPiece: (slot) => nav.go(`${here}?shelf=${fixtureOfSlot(slot)}`, { replace: true }),
                onOpen: (at) => {
                  const fixture = ROOMS[room].fixtures.find((f) => f.slots.length > 0 && at.x >= f.x && at.x <= f.x + f.w && at.y >= f.y && at.y <= f.y + f.h + 0.2);
                  if (fixture) nav.go(`${here}?shelf=${fixture.id}`, { replace: true });
                },
                ...(arrangeable ? { onArrange: () => arrange() } : {}),
              })}
            >
              {!edit && ROOMS[room].fixtures.filter((f) => f.slots.length > 0).map((f) => (
                <button
                  key={f.id} type="button" className="holt-hit absolute" aria-label={f.id === 'rack' ? S.shelf.rail : S.shelf.title} data-fixture={f.id}
                  style={{ left: f.x * cell, top: (f.y + f.h) * cell - Math.max(14, cell * 0.3), width: f.w * cell, height: Math.max(20, cell * 0.45), zIndex: 21 }}
                  onClick={(event) => { event.stopPropagation(); nav.go(`${here}?shelf=${f.id}`, { replace: true }); }}
                />
              ))}
              {targets.map((box, i) => {
                const c = centreOf(box);
                return <div key={i} className="holt-target pointer-events-none absolute rounded-full" style={{ left: (c.x - 0.22) * cell, top: (c.y - 0.22) * cell, width: cell * 0.44, height: cell * 0.44, background: 'var(--h-fit-soft)', border: '2px solid var(--h-fit)', zIndex: 105 }} data-testid="target" />;
              })}
              {snapBox && (
                <div
                  className={`pointer-events-none absolute rounded-lg ${view?.snap?.ok ? 'holt-fits' : 'holt-hatch'}`} data-testid={view?.snap?.ok ? 'fits' : 'no-fit'}
                  style={{ left: snapBox.x * cell, top: snapBox.y * cell, width: snapBox.w * cell, height: snapBox.h * cell, zIndex: 105 }}
                />
              )}
            </Room>
          </div>
        )}
      </div>
      </div>

      {edit && (
        <div ref={drawerRef} className="relative flex shrink-0 flex-col border-t border-line bg-surface pb-safe-1" data-testid="drawer">
          <p className={`px-4 pt-1.5 text-center text-sm ${complaint ? 'font-semibold text-warn' : 'text-ink-2'}`} data-testid="hint">{line}</p>
          <div ref={barRef} style={{ minHeight: Math.max(176, barHeight) }}>
            {selected && !view ? <PieceBar piece={selected} room={room} actions={actions} onClose={() => setSelected(null)} />
              : paw && !view ? <PawBar piece={paw} room={room} actions={actions} onClose={() => setPaw(null)} />
                : (
                  <Drawer
                    room={room} tab={tab} chip={chip} onTab={setTab} onChip={setChip} onHint={setHint} picked={pawId} dragging={view?.id ?? null}
                    onGrab={grabInDrawer}
                    onPick={onPick}
                  />
                )}
          </div>
          {view?.from === 'room' && <div className={`pointer-events-none absolute inset-2 flex items-center justify-center rounded-card border-2 border-dashed bg-surface-2 text-ink ${view.away ? 'border-tone' : 'border-line-strong opacity-85'}`}>{S.dropAway}</div>}
        </div>
      )}

      {view && dragged && createPortal(
        <div className="holt" data-tod={scene.tod}>
          <div ref={floatRef} className="pointer-events-none fixed top-0 left-0" style={{ zIndex: 60, width: heldBox(dragged.def, { x: 0, y: 0 }).w * cell, height: heldBox(dragged.def, { x: 0, y: 0 }).h * cell, transform: 'translate3d(-999px, 0, 0)', willChange: 'transform' }} data-testid="floating">
            <div className="relative size-full" style={{ transform: 'scale(1.06)', filter: 'drop-shadow(0 8px 6px rgb(30 20 5 / 0.35))' }}>
              <PieceArt def={dragged.def} variant={dragged.item.variant} meta={dragged.item.meta} flip={dragged.spot?.flip === true} box={heldBox(dragged.def, { x: 0, y: 0 })} cell={cell} />
            </div>
          </div>
        </div>, document.body)}

      <ShelfSheet room={room} fixture={shelf} editable={arrangeable} onClose={closeSheet} onChange={() => { pushedEdit = false; nav.go(`${here}?edit=1&chip=shelf`, { replace: true }); setChip('shelf'); }} />
      <PiecesList room={room} open={list} editable={arrangeable} onClose={() => { closeSheet(); den.wrapUp(); }} />
    </Screen>
  );
}
