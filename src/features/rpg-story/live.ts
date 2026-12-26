// The garnish channel (spec 4.13). Nothing here is ever the truth: a scene plays the same when no message arrives.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useChannel } from '@/core/sdk';
import type { EndIndex } from './rules/pull';
import { TRUST_MS } from './rules/pull';
import type { Id } from './types';

type Body =
  | { t: 'at'; beat: Id }
  | { t: 'look'; beat: Id; opt: Id | null }
  | { t: 'busy'; beat: Id }
  | { t: 'pull'; end: EndIndex; step: number; on: boolean };
type Message = { r: string } & Body;

const LOOK_EVERY = 250;
const BUSY_MS = 4000;
/** Development only: set by the bench at /dev to play with every message lost. */
export const deaf = { on: false };

export interface LiveView {
  /** The decision my partner's reader has reached. */
  at: Id | null;
  look: { beat: Id; opt: Id } | null;
  /** They are considering the vote of this beat. */
  busy: Id | null;
  /** Their paws on the rope right now. */
  pull: { end: EndIndex; step: number } | null;
  send(body: Body): void;
}

export function useLive(runId: string, partnerIn: boolean): LiveView {
  const [at, setAt] = useState<Id | null>(null);
  const [look, setLook] = useState<LiveView['look']>(null);
  const [busy, setBusy] = useState<Id | null>(null);
  const [pull, setPull] = useState<LiveView['pull']>(null);
  const timers = useRef<{ busy?: ReturnType<typeof setTimeout>; pull?: ReturnType<typeof setTimeout>; look?: ReturnType<typeof setTimeout> }>({});
  const lastLook = useRef(0);

  const post = useChannel<Message>('rpg-story.live', (m) => {
    if (m.r !== runId || (import.meta.env.DEV && deaf.on)) return;
    if (m.t === 'at') setAt(m.beat);
    else if (m.t === 'look') setLook(m.opt === null ? null : { beat: m.beat, opt: m.opt });
    else if (m.t === 'busy') {
      setBusy(m.beat);
      clearTimeout(timers.current.busy);
      timers.current.busy = setTimeout(() => setBusy(null), BUSY_MS);
    } else if (m.t === 'pull') {
      clearTimeout(timers.current.pull);
      setPull((was) => (!m.on ? null : was?.end === m.end && was.step === m.step ? was : { end: m.end, step: m.step }));
      // a lost release never leaves a ghost on the rope
      if (m.on) timers.current.pull = setTimeout(() => setPull(null), TRUST_MS);
    }
  });
  useEffect(() => {
    const all = timers.current;
    return () => Object.values(all).forEach(clearTimeout);
  }, []);
  useEffect(() => {
    if (partnerIn) return;
    setAt(null);
    setLook(null);
    setBusy(null);
    setPull(null);
  }, [partnerIn]);

  const send = useCallback((body: Body): void => {
    const go = (): void => post({ r: runId, ...body });
    if (body.t !== 'look') return go();
    clearTimeout(timers.current.look);
    const wait = lastLook.current + LOOK_EVERY - performance.now();
    const say = (): void => {
      lastLook.current = performance.now();
      go();
    };
    if (wait <= 0) say();
    else timers.current.look = setTimeout(say, wait);
  }, [post, runId]);
  return useMemo(() => ({ at, look, busy, pull, send }), [at, look, busy, pull, send]);
}
