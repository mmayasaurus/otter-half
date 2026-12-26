// Quiet work that must happen on whichever screen I am: paying for lines and books, tidying up after a binding or a
// drift, and taking finished title steps off the Sandbar's stack (spec 4.8, 4.12, 7.1). Everything here can run twice.
import { useEffect, useRef } from 'react';
import { link } from '@/core/nav';
import { day } from '@/core/services';
import { db, now, useCollection, useConnection, useMe } from '@/core/sdk';
import { finishPlay, useModuleSessions, useSealedStep, useSession } from '@/kits/party-play-kit';
import type { FinishResult } from '@/kits/party-play-kit';
import { BOOK_FINISHES_PER_VISIT, COLL, DAY_MS, ID, LINE_REWARDS_PER_DAY } from '../config';
import { clearLoose, markPaid, useBooks, useMetas } from '../data';
import { authored } from '../logic/book';
import { rewardSlots } from '../logic/rewards';
import { clipUnits } from '../logic/text';
import type { BookDoc, DraftDoc, LineDoc, MemberId } from '../logic/types';
import { isMyTurn, loadYarns, playDrift, useYarns, yarnNow } from '../store';
import type { TitleConfig } from './useTitle';

const quietly = (what: string, job: Promise<unknown>): void => { job.catch((err: unknown) => console.warn(`[party-yarn] ${what} has to wait`, err)); };

export function finishBook(id: string, book: BookDoc, me: MemberId): Promise<FinishResult> {
  const lines = authored(book.pages);
  return finishPlay({ id, moduleId: ID, launch: book.launch, quiet: book.quiet }, {
    tier: 'long',
    outcome: { kind: 'shared' },
    participants: [...book.seats],
    mode: 'book',
    stats: { books: 1, lines: lines.filter((p) => p.by === me).length },
    bests: { longest: lines.length },
    feed: null, // the keepsake is the feed moment
    keepsake: {
      moduleId: ID, kind: 'book', title: clipUnits(book.title, 60), by: [...book.seats],
      preview: book.quiet ? { glyph: '🧶' } : { glyph: '🧶', text: clipUnits(book.pages[0]?.text ?? '', 140) },
      link: link(ID, `/b/${id}`),
    },
    summaryLine: `${clipUnits(`Wrote "${book.title}`, 68)}" together.`,
  });
}

/** Up to four of my lines a day pay the quick tier; the target is the day and the rank, never the yarn. */
function useLineRewards(): void {
  const me = useMe();
  const { online } = useConnection();
  const { yarns } = useYarns();
  const metas = useMetas();
  const today = day.today();
  const slots = rewardSlots(yarns, me.id, today, (ms) => day.key(ms)).filter((s) => s.slot <= LINE_REWARDS_PER_DAY);
  const key = slots.map((s) => `${s.slot}${metas.get(s.matchId)?.quiet ? 'q' : ''}`).join(' ');
  const paid = useRef(new Set<string>());
  useEffect(() => {
    if (!online || !key) return;
    for (const entry of key.split(' ')) {
      const quiet = entry.endsWith('q');
      const id = `yl.${today}.${parseInt(entry, 10)}`;
      if (paid.current.has(id)) continue;
      paid.current.add(id);
      finishPlay({ id, moduleId: ID, quiet }, { tier: 'quick', outcome: { kind: 'shared' }, participants: [me.id], mode: 'line', feed: null })
        .catch((err: unknown) => { paid.current.delete(id); console.warn('[party-yarn] a line is still to be paid', err); });
    }
  }, [online, key, today, me.id]);
}

function useBookFinishes(): void {
  const me = useMe();
  const { online } = useConnection();
  const { books } = useBooks();
  const left = useRef(BOOK_FINISHES_PER_VISIT);
  const busy = useRef(new Set<string>());
  useEffect(() => {
    if (!online) return;
    for (const { id, book, confirmed } of books) {
      if (!confirmed || book.paid?.[me.id] || busy.current.has(id) || left.current <= 0) continue;
      busy.current.add(id);
      left.current -= 1;
      finishBook(id, book, me.id).then(() => markPaid(id, me.id))
        .catch((err: unknown) => { left.current += 1; console.warn('[party-yarn] a book is still to be paid', err); })
        .finally(() => { setTimeout(() => busy.current.delete(id), 5_000); });
    }
  }, [online, books, me.id]);
}

function useTidying(): void {
  const me = useMe();
  const { online } = useConnection();
  const { yarns } = useYarns();
  const { books } = useBooks();
  const metas = useMetas();
  const { docs: lines } = useCollection<LineDoc>(COLL.lines);
  const { docs: drafts } = useCollection<DraftDoc>(COLL.drafts);
  const busy = useRef(new Set<string>());

  useEffect(() => {
    if (!online) return;
    const once = (key: string, what: string, job: () => Promise<unknown>): void => {
      if (busy.current.has(key)) return;
      busy.current.add(key);
      quietly(what, job().finally(() => { setTimeout(() => busy.current.delete(key), 3_000); }));
    };
    const bound = new Set(books.filter((b) => b.confirmed).map((b) => b.id));
    const drifted = new Set(yarns.filter((y) => y.state.drifted || metas.get(y.id)?.drifted).map((y) => y.id));
    const mine = new Set([
      ...lines.filter((d) => d.data?.by === me.id).map((d) => d.data.m),
      ...drafts.map((d) => d.id.slice(0, d.id.lastIndexOf('.'))),
    ]);
    for (const id of mine) if (bound.has(id) || drifted.has(id)) once(`clear ${id}`, 'tidying a yarn', () => clearLoose(id, me.id, bound.has(id)));
    // The flag hides a yarn at once; the turn itself is closed by whoever holds the pen. Never with "resign", which names them.
    for (const y of yarns) {
      if (metas.get(y.id)?.drifted && isMyTurn(y, me.id)) once(`drift ${y.id}`, 'closing a yarn', () => playDrift(y.id));
    }
    // A day's grace, so that a yarn this phone has simply not heard of yet is left alone.
    const old = lines.filter((d) => d.data?.by === me.id && now() - d.updatedAt > DAY_MS).map((d) => d.data.m);
    const known = new Set(yarns.map((y) => y.id));
    for (const id of new Set(old)) {
      if (known.has(id) || bound.has(id)) continue;
      once(`stray ${id}`, 'clearing stray lines', async () => { await loadYarns(); if (!yarnNow(id)) await clearLoose(id, me.id, false); });
    }
  }, [online, yarns, books, metas, lines, drafts, me.id]);
}

/**
 * The yarn of this title step is a book already, or gone. Nothing is left to answer, so nobody should be asked: my half
 * is sealed as a skip, and a step the other one never touched is taken back.
 */
function SettledTitle({ sid }: { sid: string }): null {
  const me = useMe();
  const { online } = useConnection();
  const { session, withdraw } = useSession(sid);
  const step = useSealedStep(sid, 0);
  const actions = useRef({ step, withdraw });
  actions.current = { step, withdraw };
  const todo = !session || session.status === 'archived' || step.status !== 'ready' ? null
    : step.revealed ? (step.watched ? null : 'watch')
      : step.mine ? null
        : step.partnerSealed ? 'skip'
          : session.createdBy === me.id ? 'withdraw' : null;
  useEffect(() => {
    if (!todo || !online) return;
    const { step: s, withdraw: takeBack } = actions.current;
    quietly('a finished title step', todo === 'watch' ? s.markWatched() : todo === 'skip' ? s.seal(null) : takeBack());
  }, [todo, online]);
  return null;
}

function SettledTitles() {
  const { forMe, toReveal, resumable } = useModuleSessions(ID);
  const { books } = useBooks();
  const metas = useMetas();
  const { yarns } = useYarns();
  const done = (matchId: string): boolean => books.some((b) => b.id === matchId && b.confirmed) || Boolean(metas.get(matchId)?.drifted)
    || yarns.some((y) => y.id === matchId && y.state.drifted);
  return [...new Set([...forMe, ...toReveal, ...resumable])]
    .filter((s) => done((s.config as TitleConfig | undefined)?.matchId ?? ''))
    .map((s) => <SettledTitle key={s.id} sid={s.id} />);
}

export function Chores() {
  useLineRewards();
  useBookFinishes();
  useTidying();
  // Everything the lobby reads is asked for together, so its parts arrive together.
  useEffect(() => { for (const coll of Object.values(COLL)) db.load(coll).catch(() => undefined); }, []);
  return <SettledTitles />;
}
