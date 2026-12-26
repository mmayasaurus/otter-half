// "Here" and "writing", between two phones on the same yarn (spec 5.4). Best effort, stored nowhere, and never about text.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useChannel, usePartner } from '@/core/sdk';
import type { PartnerState } from '@/kits/party-stage-kit';
import { HERE_EVERY_MS, HERE_TTL_MS, TYPING_EVERY_MS, TYPING_TTL_MS, channelOf } from '../config';

type YarnMsg = { t: 'here'; view: string } | { t: 'typing' };

/** On for a while after every ping. */
function useLease(ms: number): [boolean, () => void, () => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const ping = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), ms);
    setOn(true);
  }, [ms]);
  const drop = useCallback(() => { clearTimeout(timer.current); setOn(false); }, []);
  return [on, ping, drop];
}

export function useLiveLink(matchId: string, view: string): { partnerState: PartnerState; typed: () => void } {
  const partner = usePartner();
  const [here, pingHere, dropHere] = useLease(HERE_TTL_MS);
  const [typing, pingTyping, dropTyping] = useLease(TYPING_TTL_MS);
  const answered = useRef(false);
  const viewRef = useRef(view);
  viewRef.current = view;
  const send = useChannel<YarnMsg>(channelOf(matchId), (msg, from) => {
    if (from !== partner?.id) return;
    if (msg?.t === 'typing') { pingHere(); pingTyping(); return; }
    if (msg?.t !== 'here') return;
    if (msg.view !== 'write') dropTyping();
    if (msg.view === 'gone') { dropHere(); answered.current = false; return; }
    pingHere();
    // Somebody just arrived: say hello at once instead of at the next beat.
    if (!answered.current) { answered.current = true; send({ t: 'here', view: viewRef.current }); }
  });
  useEffect(() => {
    const beat = (): void => send({ t: 'here', view });
    beat();
    const timer = setInterval(beat, HERE_EVERY_MS);
    return () => clearInterval(timer);
  }, [send, view]);
  useEffect(() => () => send({ t: 'here', view: 'gone' }), [send]);

  const last = useRef(-Infinity);
  const typed = useCallback(() => {
    const at = performance.now();
    if (at - last.current < TYPING_EVERY_MS) return;
    last.current = at;
    send({ t: 'typing' });
  }, [send]);
  return { partnerState: typing ? 'thinking' : here ? 'here' : 'away', typed };
}
