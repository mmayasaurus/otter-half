// Reading together (spec 4.11): each phone says where it is, and both work out the same next page.
import { useCallback, useEffect, useRef, useState } from 'react';
import { now, setPresence, useChannel, usePresence } from '@/core/sdk';
import { haptics, sfx } from '@/core/fx';
import { toast } from '@/core/ui';
import { HERE_KEY, LANTERN_CHANNEL } from '../config';
import { BEAT_MS, isFresh, lanternStep, lanternView, meetAt, readMsg } from '../logic/lantern';
import type { Heard, Lamp, LanternMsg } from '../logic/lantern';
import { LANTERN } from '../strings';
import type { LanternModel } from './model';

interface Args {
  sid: string;
  page: number;
  /** Go to this page, however far back. */
  place: (p: number) => void;
  /** Go as far towards this page as the votes allow; says where that is. */
  advance: (to: number) => number;
  /** Came here together: both lanterns are lit from the start. */
  startOn: boolean;
}

export function useLantern({ sid, page, place, advance, startOn }: Args): LanternModel & { tap: (skip?: number) => void } {
  const [on, setOn] = useState(startOn);
  const [tapped, setTapped] = useState<{ p: number; skip?: number } | null>(null);
  const [heard, setHeard] = useState<Heard | null>(null);
  const [clock, setClock] = useState(() => now());
  const ready = tapped?.p === page;
  const skip = ready ? tapped?.skip : undefined;

  const mine: Lamp = { on, p: page, ready, ...(skip === undefined ? {} : { skip }) };
  const latest = useRef(mine);
  latest.current = mine;
  const theirsOn = heard !== null && heard.lamp.on && isFresh(heard, Math.max(clock, heard.at));
  const lit = on && theirsOn;

  const send = useChannel<LanternMsg>(LANTERN_CHANNEL, (raw) => {
    const msg = readMsg(raw);
    if (!msg || msg.sid !== sid) return;
    if (msg.t === 'q') { send({ t: 'l', sid, ...latest.current }); return; }
    const { on: isOn, p, ready: isReady, skip: to } = msg;
    setHeard({ lamp: { on: isOn, p, ready: isReady, ...(to === undefined ? {} : { skip: to }) }, at: now() });
    setClock(now());
  });

  // I am in this tale; is anybody else?
  useEffect(() => {
    setPresence({ [HERE_KEY]: sid });
    send({ t: 'q', sid });
    return () => {
      setPresence({ [HERE_KEY]: null });
      if (latest.current.on) send({ t: 'l', sid, ...latest.current, on: false, ready: false });
    };
  }, [sid, send]);
  const { online, state } = usePresence();
  const here = online && state[HERE_KEY] === sid;

  // Every change goes out at once, and again on a heartbeat while the lantern is lit.
  const spoke = useRef(false);
  useEffect(() => {
    if (!on && !spoke.current) return undefined;
    spoke.current = on;
    send({ t: 'l', sid, on, p: page, ready, ...(skip === undefined ? {} : { skip }) });
    if (!on) return undefined;
    const beat = setInterval(() => send({ t: 'l', sid, ...latest.current }), BEAT_MS);
    return () => clearInterval(beat);
  }, [sid, send, on, page, ready, skip]);

  // Silence has no message of its own.
  useEffect(() => {
    if (!theirsOn) return undefined;
    const tick = setInterval(() => setClock(now()), 1000);
    return () => clearInterval(tick);
  }, [theirsOn]);

  const wasLit = useRef(false);
  useEffect(() => {
    if (lit === wasLit.current) return;
    wasLit.current = lit;
    if (lit && heard) {
      const at = meetAt(latest.current, heard.lamp);
      setHeard({ lamp: { on: true, p: at, ready: false }, at: heard.at });
      setTapped(null);
      if (at !== latest.current.p) place(at);
      sfx.play('success', { volume: 0.4 });
      haptics.light();
      return;
    }
    setOn(false);
    if (latest.current.ready) advance(latest.current.p + 1);
    setTapped(null);
    toast(LANTERN.out, { key: 'party-tales-lantern' });
  }, [lit, heard, place, advance]);

  useEffect(() => {
    if (!lit || !heard || !ready || !wasLit.current) return;
    const to = lanternStep({ on, p: page, ready, ...(skip === undefined ? {} : { skip }) }, heard.lamp);
    if (to > page) advance(to);
  }, [lit, heard, ready, skip, on, page, advance]);

  return {
    view: lanternView(on, theirsOn, here),
    light: useCallback(() => setOn(true), []),
    out: useCallback(() => setOn(false), []),
    ready,
    theirsReady: lit && heard !== null && heard.lamp.p === page && heard.lamp.ready,
    tap: useCallback((to?: number) => {
      const p = latest.current.p;
      setTapped((t) => (t?.p === p ? null : { p, ...(to === undefined ? {} : { skip: to }) }));
    }, []),
  };
}
