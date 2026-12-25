// The live layer (spec 4.9): strokes while they are being drawn, sent best-effort over a channel. Nothing here is
// stored; without it the partner's ink simply appears when each stroke is finished.
import { useEffect, useMemo, useRef } from 'react';
import { useChannel } from '@/core/sdk';
import { decodePoints, encodePoints } from './codec';
import type { LiveMsg, PenId, Pt, WidthId } from './types';

export const SEND_EVERY = 60;
export const MAX_BATCH = 64;
export const DOC_WAIT = 5000;
export const SILENCE = 4000;
/** More than one hand can draw; more than this is noise. */
const MAX_REMOTE = 6;
const MAX_REMOTE_POINTS = 4200;

type Pen = PenId | 'eraser';
export interface RemoteStroke {
  sid: string;
  pen: Pen;
  w: WidthId;
  pts: Pt[];
  last: number;
  /** Committed as this document; the preview stays until that document is painted. */
  doc?: string;
}
export interface Tip extends Pt {
  down: boolean;
}

export function createRemote(doodleId: string) {
  const strokes = new Map<string, RemoteStroke>();
  let tip: Tip | null = null;
  const lift = (): void => {
    if (tip) tip = { ...tip, down: false };
  };
  return {
    /** True when there is something new to paint. */
    apply(msg: LiveMsg, t: number): boolean {
      if (!msg || msg.d !== doodleId || typeof msg.sid !== 'string') return false;
      const known = strokes.get(msg.sid);
      if (msg.t === 's') {
        if (known?.doc || (!known && strokes.size >= MAX_REMOTE)) return false;
        const pts = decodePoints(msg.p);
        if (pts.length === 0) return false;
        const stroke = known ?? { sid: msg.sid, pen: msg.pen, w: msg.w, pts: [], last: t };
        if (stroke.pts.length < MAX_REMOTE_POINTS) stroke.pts.push(...pts);
        stroke.last = t;
        strokes.set(msg.sid, stroke);
        tip = { ...pts[pts.length - 1], down: true };
        return true;
      }
      if (!known) return false;
      if (msg.t === 'e') {
        known.doc = msg.id;
        known.last = t;
      } else strokes.delete(msg.sid);
      lift();
      return true;
    },
    /** Drop the previews whose documents are on the paper now. */
    settle(painted: (id: string) => boolean): void {
      for (const [sid, s] of strokes) if (s.doc && painted(s.doc)) strokes.delete(sid);
    },
    /** Drop what went quiet. True when that changed the picture. */
    prune(t: number): boolean {
      let changed = false;
      for (const [sid, s] of strokes) {
        if (t - s.last < (s.doc ? DOC_WAIT : SILENCE)) continue;
        strokes.delete(sid);
        if (!s.doc) lift();
        changed = true;
      }
      return changed;
    },
    clear(): void {
      strokes.clear();
      tip = null;
    },
    strokes: (): RemoteStroke[] => [...strokes.values()],
    tip: (): Tip | null => tip,
  };
}
export type Remote = ReturnType<typeof createRemote>;

export const newSid = (): string => Math.floor(Math.random() * 36 ** 6).toString(36).padStart(6, '0');

export function createSender(doodleId: string, send: (msg: LiveMsg) => void, sid: () => string = newSid) {
  let open: { sid: string; pen: Pen; w: WidthId; rest: Pt[] } | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  const flush = (): void => {
    if (!open || open.rest.length === 0) return;
    const { pen, w } = open;
    send({ t: 's', d: doodleId, sid: open.sid, pen, w, p: encodePoints(open.rest.splice(0, MAX_BATCH)) });
  };
  const close = (): void => {
    clearInterval(timer);
    open = null;
  };
  return {
    begin(pen: Pen, w: WidthId): void {
      close();
      open = { sid: sid(), pen, w, rest: [] };
      timer = setInterval(flush, SEND_EVERY);
    },
    add(p: Pt): void {
      open?.rest.push(p);
    },
    end(docId: string): void {
      if (!open) return;
      while (open.rest.length > 0) flush();
      send({ t: 'e', d: doodleId, sid: open.sid, id: docId });
      close();
    },
    cancel(): void {
      if (open) send({ t: 'x', d: doodleId, sid: open.sid });
      close();
    },
  };
}

export interface LiveLink {
  remote: Remote;
  begin(pen: Pen, w: WidthId): void;
  add(p: Pt): void;
  end(docId: string): void;
  cancel(): void;
  /** Called when the remote layer has something new to show. */
  listen(fn: () => void): () => void;
}

/** `on` while the partner has the same doodle open: nothing is sent to an empty room. */
export function useLive(doodleId: string, on: boolean): LiveLink {
  const parts = useMemo(() => ({ remote: createRemote(doodleId), listeners: new Set<() => void>() }), [doodleId]);
  const send = useChannel<LiveMsg>('us-board.live', (msg) => {
    if (parts.remote.apply(msg, performance.now())) parts.listeners.forEach((fn) => fn());
  });
  const open = useRef(on);
  open.current = on;
  const link = useMemo<LiveLink>(() => {
    const sender = createSender(doodleId, (msg) => open.current && send(msg));
    return {
      remote: parts.remote, begin: sender.begin, add: sender.add, end: sender.end, cancel: sender.cancel,
      listen(fn) {
        parts.listeners.add(fn);
        return () => void parts.listeners.delete(fn);
      },
    };
  }, [doodleId, parts, send]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (parts.remote.prune(performance.now())) parts.listeners.forEach((fn) => fn());
    }, 500);
    return () => {
      clearInterval(timer);
      link.cancel();
    };
  }, [parts, link]);
  useEffect(() => {
    if (on) return;
    parts.remote.clear();
    parts.listeners.forEach((fn) => fn());
  }, [on, parts]);
  return link;
}
