// Who is in this session with me, and where their marker is right now (spec 5.4). Best effort, never stored.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { now, useChannel, usePresence } from '@/core/sdk';
import type { PartnerState } from '@/kits/party-stage-kit';
import { DRAG_SEND_MS, HERE_EVERY_MS, MODULE_ID, PRESENT_MS, THINKING_MS } from '../config';
import { usePair, usePartnerHere } from './usePair';

export type Where = 'clue' | 'guess' | 'watch' | 'answer' | 'other';
type LiveMsg = { t: 'here'; view: Where; line?: number } | { t: 'drag'; line: number; pos: number };
export interface Ghost { line: number; pos: number; at: number }

export interface LiveLink {
  /** The partner is in this very session. */
  present: boolean;
  /** Undefined before a partner exists: the shell then draws no badge. */
  state: PartnerState | undefined;
  ghost: Ghost | null;
  /** Tells the other phone where my marker is. Call it as often as you like; it sends at most one per 80 ms, and the last one always. */
  sendDrag: (line: number, pos: number) => void;
}

const RECHECK_MS = 3000;
const WORKING: readonly Where[] = ['clue', 'guess', 'answer'];

export function useLiveLink(sessionId: string, where: Where, line: number | undefined, partnerSealed: boolean): LiveLink {
  const { partner } = usePair();
  const inModule = usePartnerHere();
  const { online, at } = usePresence();
  const onThisPage = online && at?.split('?')[0] === `/f/${MODULE_ID}/s/${sessionId}`; // a lost hello does not matter then
  const [last, setLast] = useState<{ view: Where; at: number } | null>(null);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [, recheck] = useState(0);
  const beat = useRef<() => void>(() => {});

  const send = useChannel<LiveMsg>(`${MODULE_ID}.s.${sessionId}`, (msg, from) => {
    if (from !== partner?.id) return;
    if (msg.t === 'drag') { setGhost({ line: msg.line, pos: msg.pos, at: now() }); return; }
    if (msg.t !== 'here') return;
    const news = !last || now() - last.at > PRESENT_MS;
    setLast({ view: msg.view, at: now() });
    if (news) beat.current(); // they just arrived: say hello back instead of letting them wait for my next beat
  });

  useEffect(() => {
    if (!partner) return undefined;
    beat.current = () => send({ t: 'here', view: where, ...(line === undefined ? {} : { line }) });
    beat.current();
    const id = setInterval(() => beat.current(), HERE_EVERY_MS);
    return () => clearInterval(id);
  }, [partner, send, where, line]);

  useEffect(() => {
    if (!last && !ghost) return undefined;
    const id = setInterval(() => recheck((n) => n + 1), RECHECK_MS);
    return () => clearInterval(id);
  }, [last, ghost]);

  const pending = useRef<{ msg: LiveMsg; timer: ReturnType<typeof setTimeout> | null; sentAt: number }>({ msg: { t: 'here', view: 'other' }, timer: null, sentAt: 0 });
  const sendDrag = useCallback((l: number, pos: number): void => {
    const p = pending.current;
    p.msg = { t: 'drag', line: l, pos };
    if (p.timer) return;
    const flush = (): void => { p.timer = null; p.sentAt = performance.now(); send(p.msg); };
    const wait = DRAG_SEND_MS - (performance.now() - p.sentAt);
    if (wait <= 0) flush(); else p.timer = setTimeout(flush, wait);
  }, [send]);
  useEffect(() => { const p = pending.current; return () => { if (p.timer) clearTimeout(p.timer); }; }, []);

  const age = last ? now() - last.at : Number.POSITIVE_INFINITY;
  const present = onThisPage || (inModule && age < PRESENT_MS);
  const working = last !== null && WORKING.includes(last.view) && age < THINKING_MS;
  const state: PartnerState = partnerSealed ? 'sealed' : inModule && working ? 'thinking' : inModule ? 'here' : 'away';
  return useMemo(() => ({ present, state: partner ? state : undefined, ghost, sendDrag }), [present, partner, state, ghost, sendDrag]);
}
