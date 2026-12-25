// The Holt: routes, links from elsewhere, and the store around it all.
import { useEffect } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMe, useSpace } from '@/core/sdk';
import { toast } from '@/core/ui';
import { useCovePresence } from '@/kits/pet-cove-kit';
import './holt.css';
import { hint } from './content/strings';
import { isPlaced } from './logic/pieces';
import { ROOMS, hasZone, nookKeyOf, nooksOf } from './logic/rooms';
import { Overview } from './screens/Overview';
import { PlansScreen } from './screens/PlansScreen';
import { RoomScreen, type Which } from './screens/RoomScreen';
import { DenProvider, useDen } from './store/den';
import type { DenPiece, LiveRoom, RoomKey } from './types';
import { useScene } from './ui/useScene';

const isWhich = (value: string | undefined): value is Which => value === 'mine' || value === 'theirs' || value === 'commons';

export default function Holt() {
  const nav = useNav();
  const me = useMe();
  const space = useSpace();
  useCovePresence();
  const which = nav.match('/room/:which')?.which;
  const mine = nookKeyOf(nooksOf(space.members), me.id) ?? 'west';
  const room: LiveRoom = which === 'commons' ? 'commons' : which === 'mine' ? mine : which === 'theirs' ? (mine === 'west' ? 'east' : 'west') : 'den';
  return <DenProvider room={room}><Screens /></DenProvider>;
}

function Screens() {
  const nav = useNav();
  const scene = useScene();
  const still = useReducedMotion();
  useLinkedPiece();
  const which = nav.match('/room/:which')?.which;
  const plans = nav.match('/plans/:room')?.room;
  const known = nav.path === '/' || isWhich(which) || plans === 'mine' || plans === 'commons';
  const { go } = nav;
  // '/room' and '/plans' are only ever reached by going "up" from a cold link
  useEffect(() => { if (!known) go('/', { replace: true }); }, [known, go]);

  return (
    <div className={`holt contents${still ? ' holt-still' : ''}`} data-tod={scene.tod}>
      {isWhich(which) ? <RoomScreen key={which} which={which} scene={scene} />
        : plans === 'mine' || plans === 'commons' ? <PlansScreen key={plans} which={plans} />
          : <Overview scene={scene} />}
    </div>
  );
}

/** The room a loose piece most likely belongs in. */
function homeFor(piece: DenPiece, me: string, myNook: RoomKey): RoomKey | null {
  const { owner } = piece.item;
  if (owner !== me && owner !== 'raft' && piece.where !== 'chest') return null;
  return owner === me && hasZone(ROOMS[myNook], piece.def.zone) ? myNook : 'commons';
}

/** `?item=<ownedId>` and `?place=<ownedId>` on any route lead to the right room (spec section 3). */
function useLinkedPiece(): void {
  const den = useDen();
  const nav = useNav();
  const item = nav.query.get('item');
  const place = nav.query.get('place');
  const wanted = item ?? place;
  const which = nav.match('/room/:which')?.which;
  useEffect(() => {
    if (!wanted || !den.ready) return;
    const piece = den.state.pieces.get(wanted);
    const nameOf = (room: RoomKey): Which => (room === 'commons' ? 'commons' : room === den.myNook ? 'mine' : 'theirs');
    const from = nav.query.get('from');
    const tail = from ? `&from=${encodeURIComponent(from)}` : '';
    if (!piece) {
      toast(hint('gone', { otter: '', partner: '', room: 'nook', cap: 0 }), { key: 'pet-holt' });
      nav.go(nav.path, { replace: true });
      return;
    }
    if (isPlaced(piece)) {
      if (nameOf(piece.where) !== which) nav.go(`/room/${nameOf(piece.where)}?item=${encodeURIComponent(piece.id)}${tail}`, { replace: true });
      return;
    }
    const target = homeFor(piece, den.me.id, den.myNook);
    if (!target) { nav.go(nav.path, { replace: true }); return; }
    if (nameOf(target) !== which || nav.query.get('edit') !== '1') nav.go(`/room/${nameOf(target)}?edit=1&place=${encodeURIComponent(piece.id)}${tail}`, { replace: true });
  }, [wanted, den.ready]);
}
