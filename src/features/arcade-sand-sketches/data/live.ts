// The live extras of a shared board: where my partner's paw is, the stroke they are drawing, and pings (spec 5.6).
// Decoration only. The document is the truth.
import { useCallback, useEffect, useRef, useState } from 'react';
import { setPresence, useChannel, usePresence } from '@/core/sdk';
import { sfx } from '@/core/fx';
import { CURSOR_FADE_MS, LIVE_MIN_INTERVAL_MS, PING_MIN_INTERVAL_MS, PING_SHOW_MS } from '../logic/constants';
import type { Axis, CellState } from '../logic/clues';
import { LIVE_CHANNEL } from './model';

type LiveMsg =
  | { t: 'at'; b: string; c: number }
  | { t: 'band'; b: string; cells: number[]; to: CellState }
  | { t: 'ping'; b: string; ax: 'r' | 'c'; i: number; e: number };

export interface Ping { id: number; axis: Axis; index: number; emote: number; mine: boolean }
export interface Ghost { cursor: number | null; band: { cells: number[]; to: CellState } | null }
export interface Live {
  partnerHere: boolean; ghost: Ghost; pings: Ping[];
  /** My stroke in progress; an empty list when it ends. */
  show: (cursor: number, cells: number[], to: CellState) => void;
  ping: (axis: Axis, index: number, emote: number) => void;
}

const NO_GHOST: Ghost = { cursor: null, band: null };

export function useLive(boardId: string, active: boolean): Live {
  const presence = usePresence();
  const partnerHere = active && presence.online && (presence.state as { ssBoard?: unknown } | undefined)?.ssBoard === boardId;
  const [ghost, setGhost] = useState<Ghost>(NO_GHOST);
  const [pings, setPings] = useState<Ping[]>([]);
  const nextId = useRef(1);
  const fade = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    if (!active) return undefined;
    setPresence({ ssBoard: boardId });
    return () => setPresence({ ssBoard: null });
  }, [active, boardId]);

  const addPing = useCallback((ping: Omit<Ping, 'id'>) => {
    const id = nextId.current++;
    setPings((list) => [...list.slice(-3), { ...ping, id }]);
    sfx.play('pop');
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setPings((list) => list.filter((p) => p.id !== id));
    }, PING_SHOW_MS);
    timers.current.add(timer);
  }, []);

  const send = useChannel<LiveMsg>(LIVE_CHANNEL, (msg) => {
    if (!active || msg?.b !== boardId) return;
    if (msg.t === 'ping') {
      if (Number.isInteger(msg.i) && msg.e >= 0 && msg.e <= 4) addPing({ axis: msg.ax === 'r' ? 'row' : 'col', index: msg.i, emote: msg.e, mine: false });
      return;
    }
    if (msg.t === 'at') setGhost((g) => ({ ...g, cursor: msg.c >= 0 ? msg.c : null }));
    else if (Array.isArray(msg.cells)) setGhost((g) => ({ cursor: msg.cells.at(-1) ?? g.cursor, band: msg.cells.length ? { cells: msg.cells, to: msg.to } : null }));
    if (fade.current) clearTimeout(fade.current);
    fade.current = setTimeout(() => setGhost(NO_GHOST), CURSOR_FADE_MS);
  });

  useEffect(() => {
    if (!partnerHere) setGhost(NO_GHOST);
  }, [partnerHere]);
  useEffect(() => {
    const all = timers.current;
    return () => {
      if (fade.current) clearTimeout(fade.current);
      all.forEach(clearTimeout);
    };
  }, []);

  // Leading and trailing edge: the last position always arrives, at most ten times a second.
  const sent = useRef({ at: 0, band: false });
  const queued = useRef<{ job: () => void; timer: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => () => { if (queued.current) clearTimeout(queued.current.timer); }, []);
  const show = useCallback((cursor: number, cells: number[], to: CellState) => {
    if (!partnerHere) return;
    const job = (): void => {
      sent.current.at = performance.now();
      if (cells.length || sent.current.band) send({ t: 'band', b: boardId, cells, to });
      sent.current.band = cells.length > 0;
      if (!cells.length) send({ t: 'at', b: boardId, c: cursor });
    };
    if (queued.current) clearTimeout(queued.current.timer);
    queued.current = null;
    const wait = LIVE_MIN_INTERVAL_MS - (performance.now() - sent.current.at);
    if (wait <= 0) job();
    else queued.current = { job, timer: setTimeout(() => { queued.current = null; job(); }, wait) };
  }, [partnerHere, send, boardId]);

  const lastPing = useRef(0);
  const ping = useCallback((axis: Axis, index: number, emote: number) => {
    if (!partnerHere || performance.now() - lastPing.current < PING_MIN_INTERVAL_MS) return;
    lastPing.current = performance.now();
    addPing({ axis, index, emote, mine: true });
    send({ t: 'ping', b: boardId, ax: axis === 'row' ? 'r' : 'c', i: index, e: emote });
  }, [partnerHere, addPing, send, boardId]);

  return { partnerHere, ghost, pings, show, ping };
}
