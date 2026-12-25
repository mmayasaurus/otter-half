// A light heartbeat between two phones on the same game. Nothing here is stored or needed for correctness.
import { useCallback, useEffect, useRef, useState } from 'react';
import { now, useChannel, usePresence } from '@/core/sdk';
import { link } from '@/core/nav';
import type { PartnerState } from '@/kits/party-stage-kit';
import { MODULE_ID } from '../config';

const BEAT_MS = 10_000;
const THINKING_MS = 15_000;
const PRESENT_MS = 25_000;

type LiveMsg = { t: 'here'; view: 'question' | 'other' } | { t: 'eye'; opt: number | null };

export interface LiveLink {
  partnerState: PartnerState;
  /** The partner has this very game open. Read it at the moment it matters. */
  present(): boolean;
  /** The option the answerer is weighing up right now (the Climb's helper view). */
  eye: number | null;
  look(opt: number | null): void;
}

/** Whether the partner is somewhere in this game right now. */
export function usePartnerNearby(also: readonly string[] = []): boolean {
  const { online, at } = usePresence();
  return online && at !== null && [MODULE_ID, ...also].some((id) => at === link(id) || at.startsWith(`${link(id)}/`));
}

export function useLiveLink(gameId: string, view: 'question' | 'other', sealed: boolean): LiveLink {
  const nearby = usePartnerNearby();
  const heard = useRef<{ at: number; question: boolean }>({ at: -Infinity, question: false });
  const [eye, setEye] = useState<number | null>(null);
  const [, refresh] = useState(0);
  const send = useChannel<LiveMsg>(`${MODULE_ID}.g.${gameId}`, (msg) => {
    if (msg?.t === 'eye') setEye(typeof msg.opt === 'number' ? msg.opt : null);
    else if (msg?.t === 'here') {
      heard.current = { at: now(), question: msg.view === 'question' };
      refresh((n) => n + 1);
    }
  });
  useEffect(() => {
    send({ t: 'here', view });
    const timer = setInterval(() => { send({ t: 'here', view }); refresh((n) => n + 1); }, BEAT_MS);
    return () => clearInterval(timer);
  }, [send, view, nearby]);

  const look = useCallback((opt: number | null) => send({ t: 'eye', opt }), [send]);
  const present = useCallback(() => now() - heard.current.at < PRESENT_MS, []);
  const thinking = nearby && heard.current.question && now() - heard.current.at < THINKING_MS;
  return { partnerState: sealed ? 'sealed' : thinking ? 'thinking' : nearby ? 'here' : 'away', present, eye, look };
}
