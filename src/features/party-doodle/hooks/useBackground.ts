// What the module does by itself while any of its screens is open: settle finished rounds, send a packed doodle
// when the connection returns, and bring home ink that a reload left on this phone.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { now, useConnection, useMe } from '@/core/sdk';
import { toast } from '@/core/ui';
import { isBlank, saveDrawing } from '@/kits/party-canvas-kit';
import { SETTLE_YIELD_MS } from '../config';
import { isOpen } from '../logic/set';
import type { RoundView } from '../logic/types';
import { utcMonth } from '../logic/views';
import { forgetDeviceDrawing, readDeviceDrawing, useDraft } from '../store/draft';
import { rememberDrawing, useMonths } from '../store/gallery';
import { useRounds } from '../store/rounds';
import { isSending, sendDraft } from '../store/send';
import { useSets } from '../store/sets';
import { countable, housekeeping, settlePending } from '../store/settle';
import { useResting } from './useResting';

export const SENT_LINE = "Sent. It's floating.";

function useSettler(rounds: RoundView[], fresh: boolean): void {
  const me = useMe();
  const done = useMemo(() => countable(rounds), [rounds]);
  const months = useMemo(() => [...new Set(done.map((r) => utcMonth(r.finishedAt!)))].sort(), [done]);
  const { rows, loading } = useMonths(months);
  const open = useMemo(() => {
    const known = new Set(rows.map((r) => r.id));
    return loading ? [] : done.filter((r) => !known.has(r.id));
  }, [done, rows, loading]);
  const key = open.map((r) => r.id).join(' ');
  const mineOnly = open.every((r) => r.iDraw);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!fresh || !key) return;
    let retry: ReturnType<typeof setTimeout> | undefined;
    // the guesser's phone has just made the last move and holds the ink: let it go first
    const start = setTimeout(() => {
      void settlePending(me.id).then(() => { retry = setTimeout(() => setTurn((n) => n + 1), 5_000); });
    }, mineOnly ? SETTLE_YIELD_MS : 0);
    return () => {
      clearTimeout(start);
      clearTimeout(retry);
    };
  }, [fresh, key, mineOnly, me.id, turn]);
}

function usePackedSender(resting: ReadonlySet<string>, ready: boolean): void {
  const me = useMe();
  const nav = useNav();
  const { online } = useConnection();
  const { draft } = useDraft('easel');
  const packed = Boolean(draft?.ready) && ready;
  const latest = useRef({ nav, resting });
  useEffect(() => { latest.current = { nav, resting }; });
  useEffect(() => {
    if (!online || !packed || isSending()) return;
    void sendDraft(me.id, latest.current.resting).then((r) => {
      if (r.status !== 'sent') return;
      toast(SENT_LINE, { icon: '⛵', key: 'doodle-sent' });
      if (latest.current.nav.path === '/draw') latest.current.nav.go(`/m/${r.id}`, { replace: true });
    });
  }, [online, packed, me.id]);
}

/** A live drawing whose phone reloaded before "Pen down" still has its device copy: store it once the set moved on. */
function useInkRescue(rounds: RoundView[]): void {
  const { sets, loading } = useSets();
  const tried = useRef(new Set<string>());
  useEffect(() => {
    if (loading) return;
    const open = new Set(sets.filter((s) => isOpen(s.set, now())).map((s) => s.id));
    for (const r of rounds) {
      const { ink, rid, set, pace } = r.config;
      if (!r.iDraw || pace !== 'live' || !ink || r.status === 'abandoned' || (set && open.has(set.id)) || tried.current.has(rid)) continue;
      tried.current.add(rid);
      void readDeviceDrawing(rid).then(async (d) => {
        if (!d || isBlank(d)) return;
        await saveDrawing(ink.coll, ink.id, d);
        rememberDrawing(rid, d);
        await forgetDeviceDrawing(rid);
      }).catch((e: unknown) => console.warn('[party-doodle] a kept drawing could not be stored yet', e));
    }
  }, [rounds, sets, loading]);
}

export function useBackground(): void {
  const me = useMe();
  const { rounds, loading } = useRounds();
  const { online, syncing } = useConnection();
  const { path } = useNav();
  const { resting, loading: checking } = useResting(useMemo(
    () => rounds.filter((r) => r.status === 'active').map((r) => r.config.cardId), [rounds]));
  const fresh = online && !syncing && !loading;
  useSettler(rounds, fresh);
  usePackedSender(resting, !loading && !checking);
  useInkRescue(rounds);
  const inLobby = path === '/';
  useEffect(() => {
    if (inLobby && fresh && !checking) void housekeeping(me.id, resting);
  }, [inLobby, fresh, checking, resting, me.id]);
}
