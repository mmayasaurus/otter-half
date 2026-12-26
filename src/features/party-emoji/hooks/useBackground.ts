// What the module does by itself while any of its screens is open: settle finished glyphs, send a packed one when it
// can go, put old results away and tidy up from the lobby.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { now, useConnection, useMe, usePartner } from '@/core/sdk';
import { toast } from '@/core/ui';
import { MAX_FLOATING, SETTLE_YIELD_MS } from '../config';
import { homecoming, monthBefore, utcMonth } from '../logic/shelf';
import type { GlyphRound } from '../logic/types';
import { cardOf, dropDraft, floatingOf, isSending, sendDraft, useDraft } from '../store/desk';
import { housekeeping } from '../store/housekeeping';
import { countable, useRounds } from '../store/rounds';
import { finishForMe, settlePending, useMonths } from '../store/shelf';
import { useResting } from './useResting';

export const SENT_LINE = 'Sent. It is out there now.';
export const DRIFTED_LINE = 'That phrase has drifted off. Pick another.';

/** This month and the one before it, as they were when the screen opened. */
export function useRecentMonths(): string[] {
  const [months] = useState(() => {
    const m = utcMonth(now());
    return [m, monthBefore(m)];
  });
  return months;
}

function useSettler(rounds: GlyphRound[], fresh: boolean): void {
  const me = useMe();
  const done = useMemo(() => countable(rounds), [rounds]);
  const months = useMemo(() => [...new Set(done.map((r) => utcMonth(r.finishedAt!)))].sort(), [done]);
  const { rows, loading } = useMonths(months);
  const open = useMemo(() => {
    const known = new Set(rows.map((r) => r.id));
    return loading ? [] : done.filter((r) => !known.has(r.id));
  }, [done, rows, loading]);
  const key = open.map((r) => r.id).join(' ');
  const mineOnly = open.every((r) => r.iMade);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!fresh || !key) return;
    let retry: ReturnType<typeof setTimeout> | undefined;
    // the guesser's phone has just made the last move: let it go first
    const start = setTimeout(() => {
      void settlePending(me.id).then(() => { retry = setTimeout(() => setTurn((n) => n + 1), 5_000); });
    }, mineOnly ? SETTLE_YIELD_MS : 0);
    return () => {
      clearTimeout(start);
      clearTimeout(retry);
    };
  }, [fresh, key, mineOnly, me.id, turn]);
}

function usePackedSender(rounds: GlyphRound[], resting: ReadonlySet<string>, ready: boolean): void {
  const me = useMe();
  const partner = usePartner();
  const nav = useNav();
  const { online } = useConnection();
  const { draft } = useDraft('desk');
  const card = draft?.pick?.id;
  const { resting: mine, loading } = useResting([card]);
  const packed = Boolean(draft?.ready) && ready && !loading;
  const room = floatingOf(rounds, resting).length < MAX_FLOATING;
  const drifted = Boolean(card && mine.has(card));
  const rid = draft?.rid;
  const paired = Boolean(partner);
  const latest = useRef({ nav, resting });
  useEffect(() => { latest.current = { nav, resting }; });
  useEffect(() => {
    if (!packed || isSending('desk')) return;
    if (drifted) {
      void dropDraft(me.id, 'desk', rid).then(() => toast(DRIFTED_LINE, { icon: '🌊', key: 'glyph-drifted' }));
      return;
    }
    if (!online || !room || !paired) return;
    void sendDraft(me.id, 'desk', latest.current.resting).then((r) => {
      if (r.status !== 'sent') return;
      toast(SENT_LINE, { icon: '🗿', key: 'glyph-sent' });
      if (latest.current.nav.path === '/make') latest.current.nav.go(`/m/${r.id}`, { replace: true });
    });
  }, [packed, drifted, rid, online, room, paired, me.id]);
}

export function useBackground(): void {
  const me = useMe();
  const { rounds, loading } = useRounds();
  const { online, syncing } = useConnection();
  const { path } = useNav();
  const { resting, loading: checking } = useResting(useMemo(() => rounds.filter((r) => r.status === 'active').map(cardOf), [rounds]));
  const fresh = online && !syncing && !loading;
  useSettler(rounds, fresh);
  usePackedSender(rounds, resting, !loading && !checking);
  const inLobby = path === '/';
  useEffect(() => {
    if (inLobby && fresh && !checking) void housekeeping(me.id, resting);
  }, [inLobby, fresh, checking, resting, me.id]);

  // results nobody opened for two weeks are finished without a word
  const { rows } = useMonths(useRecentMonths());
  const old = useMemo(() => homecoming(rows, me.id, now()).old, [rows, me.id]);
  useEffect(() => {
    if (inLobby && fresh) for (const row of old.slice(0, 5)) if (!row.pending) void finishForMe(row, me.id, true);
  }, [inLobby, fresh, old, me.id]);
}
