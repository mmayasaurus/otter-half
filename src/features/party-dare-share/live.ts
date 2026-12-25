// A small live hint: is my partner looking at the choice, or holding a card? Never stored, and never which card,
// which kind or how many.
import { useEffect, useRef, useState } from 'react';
import { useChannel, usePresence } from '@/core/sdk';
import { derivePartnerState, type PartnerState } from '@/kits/party-stage-kit';
import { HINT_TTL_MS } from './game';

type Phase = 'choosing' | 'holding' | 'away';
interface Hint { m: string; p: Phase }

/** `mine`: what I am doing in this game right now. Passing keeps it at 'holding', so a pass sends nothing. */
export function useTableState(gameId: string | null, mine: Phase): PartnerState {
  const presence = usePresence();
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const send = useChannel<Hint>('party-dare-share.live', (hint) => {
    if (hint?.m !== gameId) return;
    clearTimeout(timer.current);
    setBusy(hint.p === 'choosing' || hint.p === 'holding');
    timer.current = setTimeout(() => setBusy(false), HINT_TTL_MS);
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!gameId || mine === 'away') return;
    send({ m: gameId, p: mine });
  }, [gameId, mine, send]);
  useEffect(() => {
    if (!gameId || mine === 'away') return;
    return () => send({ m: gameId, p: 'away' });
    // Only when my turn ends or the screen goes, not between choosing and holding.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, mine === 'away', send]);
  return derivePartnerState({
    online: presence.online, inThisGame: presence.at?.startsWith('/f/party-dare-share') ?? false, typing: busy, sealed: false,
  });
}
