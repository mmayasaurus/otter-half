// The live peek while both of you are dressing a Tender: sent now and then, never stored, never trusted.
import { useCallback, useEffect, useRef, useState } from 'react';
import { now, useChannel } from '@/core/sdk';
import { normalizeLook } from '@/kits/rpg-art';
import type { CallingId, ContentIndex, HeroLook } from '@/kits/rpg-engine';
import { cleanName } from '@/kits/rpg-ui';
import { callingOf, NAME_MAX } from './core';
import { STEPS, type HeroDraft, type Step } from './draft';

export const PEEK_CHANNEL = 'rpg-hero.live';
const GAP_MS = 500;
const BEAT_MS = 10_000;
export const PEEK_TTL_MS = 25_000;

export type PeekMsg = { t: 'hello' } | { t: 'done' }
  | { t: 'peek'; step: Step; look?: HeroLook; name?: string; calling?: CallingId };
/** What the other phone may show. Without a look its owner prefers not to be watched. */
export interface Peek { step: Step; look?: HeroLook; name?: string; calling?: CallingId; at: number }

export function peekOf(d: HeroDraft): PeekMsg {
  if (!d.peek) return { t: 'peek', step: d.step };
  const name = cleanName(d.name, NAME_MAX);
  return { t: 'peek', step: d.step, look: d.look, ...(name ? { name } : {}), ...(d.calling ? { calling: d.calling } : {}) };
}

/** A message from the other phone, made safe to draw. */
export function readPeek(msg: unknown, c: ContentIndex, at: number): Peek | undefined {
  const m = msg as Partial<Extract<PeekMsg, { t: 'peek' }>> | null;
  if (!m || m.t !== 'peek') return undefined;
  const name = typeof m.name === 'string' ? cleanName(m.name, NAME_MAX) : '';
  return {
    step: STEPS.includes(m.step as Step) ? m.step! : 'look', at, ...(m.look ? { look: normalizeLook(m.look) } : {}), ...(name ? { name } : {}),
    ...(typeof m.calling === 'string' && callingOf(c, m.calling) ? { calling: m.calling } : {}),
  };
}

/** Mounted with the wizard. `active` is false without a partner. */
export function usePeek(d: HeroDraft | undefined, c: ContentIndex, active: boolean): { theirs: Peek | undefined; done(): void } {
  const [theirs, setTheirs] = useState<Peek>();
  const draft = useRef(d);
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const push = useRef<() => void>(() => undefined);

  const send = useChannel<PeekMsg>(PEEK_CHANNEL, (msg) => {
    if (!active) return;
    if (msg?.t === 'hello') push.current();
    // the signed Tender takes over as soon as it lands; until then the last look stays up
    else if (msg?.t === 'done') setTheirs((was) => was && { ...was, at: now() - PEEK_TTL_MS + BEAT_MS });
    else {
      const seen = readPeek(msg, c, now());
      if (seen) setTheirs(seen);
    }
  });
  useEffect(() => {
    push.current = () => {
      if (timer.current !== undefined) return;
      const fire = (): void => {
        timer.current = undefined;
        last.current = performance.now();
        if (draft.current) send(peekOf(draft.current));
      };
      timer.current = setTimeout(fire, Math.max(0, last.current + GAP_MS - performance.now()));
    };
  }, [send]);

  useEffect(() => {
    draft.current = d;
    if (active && d) push.current();
  }, [active, d]);
  useEffect(() => {
    if (!active) return undefined;
    send({ t: 'hello' });
    const beat = setInterval(() => {
      push.current();
      setTheirs((was) => (was && now() - was.at > PEEK_TTL_MS ? undefined : was));
    }, BEAT_MS);
    return () => {
      clearInterval(beat);
      clearTimeout(timer.current);
      timer.current = undefined;
    };
  }, [active, send]);

  const done = useCallback(() => { if (active) send({ t: 'done' }); }, [active, send]);
  return { theirs: active ? theirs : undefined, done };
}
