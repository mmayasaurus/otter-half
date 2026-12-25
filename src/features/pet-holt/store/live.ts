// Who else is standing in the den, and which piece is in their paws. Nothing here is stored (spec section 5).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { now, useChannel } from '@/core/sdk';
import type { LiveMsg, LiveRoom } from '../types';

export const HERE_EVERY_MS = 20_000;
export const HERE_FOR_MS = 45_000;
export const HOLD_EVERY_MS = 2_000;
export const HOLD_FOR_MS = 4_000;

export interface LiveDen {
  /** where my partner is in the den right now; null when they are not in it */
  partnerRoom: LiveRoom | null;
  held: ReadonlySet<string>;
  /** I lifted a piece (null: I let go) */
  hold(id: string | null): void;
}

interface Seen { room: LiveRoom | null; hereUntil: number; holds: Record<string, number> }
const NOBODY: Seen = { room: null, hereUntil: 0, holds: {} };

export function useLiveDen(room: LiveRoom, partnerId: string | null): LiveDen {
  const [seen, setSeen] = useState<Seen>(NOBODY);
  const roomRef = useRef(room);

  const sendRef = useRef<(msg: LiveMsg) => void>(() => undefined);
  const send = useChannel<LiveMsg>('pet-holt.live', (msg, from) => {
    if (!partnerId || from !== partnerId || !msg || typeof msg !== 'object') return;
    const t = now();
    if (msg.t === 'bye') { setSeen(NOBODY); return; }
    if (msg.t === 'here') {
      setSeen((s) => ({ ...s, room: msg.room, hereUntil: t + HERE_FOR_MS }));
      if (!msg.re) sendRef.current({ t: 'here', room: roomRef.current, re: true });
    } else if (msg.t === 'hold') {
      setSeen((s) => ({ ...s, holds: { ...s.holds, [msg.id]: t + HOLD_FOR_MS } }));
    } else if (msg.t === 'drop') {
      setSeen((s) => { const { [msg.id]: _gone, ...holds } = s.holds; return { ...s, holds }; });
    }
  });
  useEffect(() => { sendRef.current = send; }, [send]);

  // say where I am: on arriving, on changing rooms, every 20 seconds, and when the page comes back into view
  useEffect(() => {
    roomRef.current = room;
    if (!partnerId) return;
    const here = () => { if (document.visibilityState === 'visible') send({ t: 'here', room }); };
    here();
    const timer = setInterval(here, HERE_EVERY_MS);
    document.addEventListener('visibilitychange', here);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', here); };
  }, [room, partnerId, send]);

  useEffect(() => {
    if (!partnerId) return;
    const bye = () => { if (document.visibilityState === 'hidden') send({ t: 'bye' }); };
    const gone = () => send({ t: 'bye' });
    document.addEventListener('visibilitychange', bye);
    window.addEventListener('pagehide', gone);
    return () => {
      document.removeEventListener('visibilitychange', bye);
      window.removeEventListener('pagehide', gone);
      gone();
    };
  }, [partnerId, send]);

  // let whatever has run out run out
  useEffect(() => {
    const ends = [seen.room ? seen.hereUntil : 0, ...Object.values(seen.holds)].filter((t) => t > 0);
    if (!ends.length) return;
    const timer = setTimeout(() => {
      const t = now();
      setSeen((s) => ({
        room: s.hereUntil > t ? s.room : null,
        hereUntil: s.hereUntil,
        holds: Object.fromEntries(Object.entries(s.holds).filter(([, until]) => until > t)),
      }));
    }, Math.max(50, Math.min(...ends) - now() + 30));
    return () => clearTimeout(timer);
  }, [seen]);

  const holding = useRef<{ id: string; timer: ReturnType<typeof setInterval> } | null>(null);
  const hold = useCallback((id: string | null) => {
    const was = holding.current;
    if (was && was.id !== id) {
      clearInterval(was.timer);
      holding.current = null;
      send({ t: 'drop', id: was.id });
    }
    if (id && partnerId && holding.current?.id !== id) {
      send({ t: 'hold', id });
      holding.current = { id, timer: setInterval(() => send({ t: 'hold', id }), HOLD_EVERY_MS) };
    }
  }, [partnerId, send]);
  useEffect(() => () => hold(null), [hold]);

  const held = useMemo(() => new Set(Object.keys(seen.holds)), [seen.holds]);
  return useMemo(() => ({ partnerRoom: seen.room, held, hold }), [seen.room, held, hold]);
}
