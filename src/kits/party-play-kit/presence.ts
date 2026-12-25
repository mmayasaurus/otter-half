// "Your partner is here / choosing / sealed", for the otter in the corner. Nothing is stored, and there is no state
// for "slow" (spec 4.18).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { COLL, LIVE_CHANNEL } from './config';
import { entryId, packId } from './ids';
import { isInGame } from './notices';
import { useOnePhone } from './one-phone';
import { getPorts } from './ports';
import { sessionOf } from './session-docs';
import { stepsOf } from './session-logic';
import type { PartnerState, StoredSession } from './types';

export const THINKING_MS = 8000;
export const TOUCH_EVERY_MS = 3000;
interface TouchMsg { t: 'touch'; sid: string; step: number }

export function usePartnerState(sessionId: string, step?: number): PartnerState {
  const ports = getPorts();
  const { partner } = ports.hooks.useIdentity();
  const where = ports.hooks.useWhereabouts();
  const { doc } = ports.hooks.useDoc<StoredSession>(COLL.sessions, sessionId);
  const shared = useOnePhone(sessionId);
  const session = shared?.session ?? sessionOf(doc, ports.now());
  const watchId = !session || !partner || shared ? null
    : session.reveal === 'per-session' ? packId(sessionId, partner)
      : step === undefined ? null : entryId(sessionId, step, partner);
  const { doc: theirs } = ports.hooks.useDoc<unknown>(COLL.entries, watchId);

  const [thinking, setThinking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const send = ports.hooks.useChannel<TouchMsg>(LIVE_CHANNEL, (msg, from) => {
    if (msg?.t !== 'touch' || msg.sid !== sessionId || from !== partner) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setThinking(false), THINKING_MS);
    setThinking(true);
  });
  useEffect(() => () => { clearTimeout(timer.current); setThinking(false); }, [sessionId]);

  const lastTouch = useRef(-Infinity);
  const online = where.online;
  const touch = useCallback(() => {
    const t = ports.now();
    if (!online || t - lastTouch.current < TOUCH_EVERY_MS) return;
    lastTouch.current = t;
    send({ t: 'touch', sid: sessionId, step: step ?? -1 });
  }, [ports, online, send, sessionId, step]);

  const done = stepsOf(session?.sealed, partner);
  const sealed = Boolean(theirs) || (session !== undefined && (step === undefined ? done.length === session.steps.length : done.includes(step)));
  const here = session !== undefined && isInGame(where, ports.link(session.moduleId));
  const state = sealed ? 'sealed' : thinking && online ? 'thinking' : here ? 'here' : 'away';
  return useMemo(() => ({ state, touch }), [state, touch]);
}
