// Who is in this session with me, and a make-your-case timer that starts on both phones (spec 5.4). Best effort, never stored.
import { useCallback, useEffect, useRef, useState } from 'react';
import { now, useChannel, usePresence } from '@/core/sdk';
import { derivePartnerState } from '@/kits/party-stage-kit';
import type { PartnerState } from '@/kits/party-stage-kit';
import { HERE_EVERY_MS, MODULE_ID, PRESENT_WINDOW_MS, THINKING_WINDOW_MS } from '../config';
import { usePair, usePartnerHere } from './usePair';

export type Where = 'answer' | 'reveal' | 'other';
export interface CaseStart { step: number; at: number; ms: number }
type LiveMsg = { t: 'here'; view: Where; step?: number } | ({ t: 'case' } & CaseStart);

export interface LiveLink {
  /** The partner is looking at this very session. */
  present: boolean;
  /** Undefined before a partner exists: the shell then draws no badge. */
  state: PartnerState | undefined;
  /** The last timer my partner started here. */
  caseStart: CaseStart | null;
  sendCase: (c: CaseStart) => void;
}

const RECHECK_MS = 3000;

export function useLiveLink(sessionId: string, where: Where, step: number | undefined, partnerSealed: boolean): LiveLink {
  const { partner } = usePair();
  const inModule = usePartnerHere();
  const { online, at } = usePresence();
  const onThisPage = online && at?.split('?')[0] === `/f/${MODULE_ID}/s/${sessionId}`; // a lost hello does not matter then
  const [last, setLast] = useState<{ view: Where; step?: number; at: number } | null>(null);
  const [caseStart, setCaseStart] = useState<CaseStart | null>(null);
  const [, recheck] = useState(0);
  const beat = useRef<() => void>(() => {});

  const send = useChannel<LiveMsg>(`${MODULE_ID}.s.${sessionId}`, (msg, from) => {
    if (from !== partner?.id) return;
    if (msg.t === 'case') { setCaseStart({ step: msg.step, at: msg.at, ms: msg.ms }); return; }
    if (msg.t !== 'here') return;
    const news = !last || now() - last.at > PRESENT_WINDOW_MS;
    setLast({ view: msg.view, step: msg.step, at: now() });
    if (news) beat.current(); // they just arrived: say hello back instead of letting them wait for my next beat
  });

  useEffect(() => {
    if (!partner) return undefined;
    beat.current = () => send({ t: 'here', view: where, ...(step === undefined ? {} : { step }) });
    beat.current();
    const id = setInterval(() => beat.current(), HERE_EVERY_MS);
    return () => clearInterval(id);
  }, [partner, send, where, step]);

  useEffect(() => {
    if (!last) return undefined;
    const id = setInterval(() => recheck((n) => n + 1), RECHECK_MS);
    return () => clearInterval(id);
  }, [last]);

  const age = last ? now() - last.at : Number.POSITIVE_INFINITY;
  const typing = where === 'answer' && last?.view === 'answer' && last.step === step && age < THINKING_WINDOW_MS;
  const sendCase = useCallback((c: CaseStart) => { send({ t: 'case', ...c }); }, [send]);
  return {
    present: onThisPage || (inModule && age < PRESENT_WINDOW_MS),
    state: partner ? derivePartnerState({ online, inThisGame: inModule, typing, sealed: partnerSealed }) : undefined,
    caseStart, sendCase,
  };
}
