import { useEffect, useRef } from 'react';
import { useSealedStep } from '@/kits/party-play-kit';

/** Seals one step as a skip the moment it is mounted, without ever showing it: a resting card, or "Wrap it up here" (spec 4.6, 4.8). */
export function QuietSkip(p: { sessionId: string; step: number }) {
  const { status, mine, seal } = useSealedStep<string, string>(p.sessionId, p.step);
  const sent = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || mine || sent.current) return;
    sent.current = true;
    seal(null).catch((err) => { sent.current = false; console.warn('[party-confessions] skip', err); });
  }, [status, mine, seal]);
  return null;
}
