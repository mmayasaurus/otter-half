// The den at a glance: both nooks, the commons, whoever is in (spec 3.1).
import { useState } from 'react';
import { BookMarked, House, Package, SlidersHorizontal, Users } from 'lucide-react';
import { useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { Button, EmptyState, IconButton, Screen, cx } from '@/core/ui';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { S } from '../content/strings';
import { ROOMS, ownerOfRoom } from '../logic/rooms';
import { drawerPieces, isPlaced } from '../logic/pieces';
import { useDen } from '../store/den';
import type { LiveRoom, RoomKey } from '../types';
import { DenShell } from '../ui/RoomArt';
import { Room, roomTitle } from '../ui/Room';
import { SettingsSheet } from '../ui/sheets';
import { useSize, type Scene } from '../ui/useScene';
import { Banner } from '../ui/Banner';

const CANVAS = { cols: 13, rows: 16.5 };
const AT: Readonly<Record<RoomKey, { x: number; y: number }>> = { west: { x: 0.25, y: 1.5 }, east: { x: 6.75, y: 1.5 }, commons: { x: 0.5, y: 9 } };
const MAX_WIDTH = 520;
const FOOT = 'min-h-12 gap-1.5 px-1.5 whitespace-nowrap';

export function Overview({ scene }: { scene: Scene }) {
  const den = useDen();
  const nav = useNav();
  const [settings, setSettings] = useState(false);
  const [frame, size] = useSize<HTMLDivElement>();
  const cell = Math.min(size.width, MAX_WIDTH) / CANVAS.cols;
  const open = (room: RoomKey) => nav.go(`/room/${room === 'commons' ? 'commons' : room === den.myNook ? 'mine' : 'theirs'}`);

  const partnerRoom: LiveRoom | null = den.partner ? den.live.partnerRoom : null;
  const loose = { mine: drawerPieces(den.state, 'mine', den.me.id).length, chest: drawerPieces(den.state, 'chest', den.me.id).length };
  const unopened = den.crates.mine || den.crates.raft;
  const nothing = den.ready && ![...den.state.pieces.values()].some(isPlaced) && !unopened
    && loose.mine + loose.chest === 0;

  return (
    <Screen
      title={S.title} padded={false} bodyClassName="flex flex-col"
      actions={(
        <>
          {partnerRoom && den.partner && (
            <span role="img" aria-label={S.inTheDenToo(den.partner.name)} title={S.inTheDenToo(den.partner.name)} data-testid="partner-here"><OtterAvatar memberId={den.partner.id} size={32} ring /></span>
          )}
          <IconButton label={S.settings.open} icon={SlidersHorizontal} onClick={() => setSettings(true)} />
        </>
      )}
      footer={(
        <div className="grid grid-cols-3 gap-2">
          <Button size="sm" className={FOOT} icon={House} onClick={() => open(den.myNook)}>{S.footer.nook}</Button>
          <Button size="sm" className={FOOT} variant="secondary" icon={Users} onClick={() => open('commons')}>{S.footer.commons}</Button>
          <Button size="sm" className={FOOT} variant="secondary" icon={BookMarked} onClick={() => nav.go('/plans/mine')}>{S.footer.plans}</Button>
        </div>
      )}
    >
      {!den.online && <div className="px-3 pt-2"><Banner>{S.offlineDen}</Banner></div>}
      <div ref={frame} className="flex w-full justify-center">
        {size.width > 0 && (
          <div className="relative overflow-hidden" style={{ width: cell * CANVAS.cols, height: cell * CANVAS.rows }} data-testid="den-scene">
            <DenShell />
            {(['west', 'east', 'commons'] as const).map((room) => (
              <div key={room} className="holt-abs" style={{ transform: `translate(${AT[room].x * cell}px, ${AT[room].y * cell}px)` }}>
                <Room room={room} cell={cell} scene={scene} mode="den" onOpen={() => open(room)} {...(room === den.myNook || room === 'commons' ? { onArrange: () => nav.go(`/room/${room === 'commons' ? 'commons' : 'mine'}?edit=1`) } : {})} />
                {partnerRoom === room && <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 30%, var(--h-glow), transparent 65%)', zIndex: 120 }} />}
              </div>
            ))}
            {(['west', 'east'] as const).map((room) => <Plaque key={room} room={room} cell={cell} scene={scene} onOpen={() => open(room)} />)}
          </div>
        )}
      </div>
      <div className="flex flex-col items-center gap-2 px-5 pt-3 pb-4 text-center">
        {den.flags.more > 0 && <span className="rounded-pill bg-tone-soft px-3 py-1 text-sm text-ink">{S.moreNew(den.flags.more)}</span>}
        <p className="text-ink-2" data-testid="caption">{scene.caption}</p>
        {partnerRoom && den.partner && <p className="text-sm font-semibold text-tone">{S.inTheDenToo(den.partner.name)}</p>}
        {den.ready && !unopened && loose.mine + loose.chest > 0 && (
          <Button size="sm" variant="ghost" icon={Package} onClick={() => nav.go(`/room/${loose.mine ? 'mine' : 'commons'}?edit=1`)}>{S.waiting(loose.mine + loose.chest)}</Button>
        )}
        {nothing && (
          <EmptyState compact icon="🪵" title={S.emptyDen.title} body={S.emptyDen.body}
            action={getFeature('pet-market') ? <Button variant="secondary" onClick={() => nav.open('pet-market')}>{S.emptyDen.action}</Button> : undefined} />
        )}
      </div>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </Screen>
  );
}

function Plaque({ room, cell, scene, onOpen }: { room: 'west' | 'east'; cell: number; scene: Scene; onOpen(): void }) {
  const den = useDen();
  const owner = ownerOfRoom(den.state.nooks, room);
  const mine = owner === den.me.id;
  const out = owner ? scene.outLine(owner) : null;
  const text = !owner ? S.sparePlaque : out !== null ? (out ? S.out(out) : S.outPlain) : den.otterName(owner);
  return (
    <button
      type="button" onClick={onOpen} aria-label={owner ? `${roomTitle(den, room)}${out !== null ? `, ${text}` : ''}` : S.spareNook} data-plaque={room}
      className={cx('holt-hit holt-abs flex items-center justify-center')}
      style={{ width: ROOMS[room].cols * cell, height: Math.max(44, cell * 1.3), transform: `translate(${AT[room].x * cell}px, ${cell * 0.75 - Math.max(44, cell * 1.3) / 2}px)`, zIndex: 130 }}
    >
      <span className="flex max-w-full items-center gap-1.5 rounded-pill border-2 px-2 py-0.5 shadow-card" style={{ background: 'var(--h-plaque)', color: 'var(--h-plaque-ink)', borderColor: 'var(--h-wood-2)' }}>
        {owner && <OtterAvatar memberId={owner} size={24} />}
        <span className="truncate text-sm font-semibold">{text}</span>
        {mine && out === null && <span className="shrink-0 text-xs opacity-80">{S.yours}</span>}
      </span>
    </button>
  );
}
