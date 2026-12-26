// The tale on my desk (spec 4.7): private, saved while I type, and sent in steps that may each be repeated.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, useDoc, useMe } from '@/core/sdk';
import { useDeck } from '@/kits/party-deck-kit';
import { CATEGORY_DECK_ID, DRAFTS, DRAFT_SAVE_MS, LOG, RESPINS, SECRETS, TALES_EACH } from '../config';
import { categoryDeck, toCats } from '../decks';
import { tidy } from '../logic/fake';
import { EMPTY_DRAFT, checkTale, landed, orderTale, sealKey, secretId, tailsGame } from '../logic/tails';
import type { TailsMatch } from '../logic/tails';
import type { Statements, TaleDraft, TaleSecret, Three } from '../logic/types';
import { tailsActions } from './useTails';

export const newDraftId = (me: string): string => `new.${me}`;
export const draftId = (matchId: string | null, k: number, me: string): string => (matchId ? `${matchId}.${k}.${me}` : newDraftId(me));

/** Anything of mine worth coming back to? */
export const isStarted = (d: TaleDraft | undefined): boolean => Boolean(d && (d.fibIndex !== null || d.s.some((t) => t.trim() !== '')));

export type Sent = { ok: true; matchId: string } | { ok: false; matchId: string | null; message: string };

const TANGLED = 'That got tangled in the net. Your tale is safe, try once more.';
const sending = new Set<string>();
const dealing = new Map<string, Promise<boolean>>();

async function send(given: { matchId: string | null; k: number; talesEach: 1 | 3 }, me: string, draft: TaleDraft, s: Statements, fibIndex: Three): Promise<Sent> {
  let { matchId } = given;
  let seed = matchId ? db.get<TailsMatch>(tailsGame.collection, matchId)?.data?.seed : undefined;
  if (!matchId) {
    // A second try after a dropped connection carries on with the set the first one opened.
    const before = draft.matchId ? db.get<TailsMatch>(tailsGame.collection, draft.matchId)?.data : undefined;
    if (draft.matchId && before?.status === 'active') {
      matchId = draft.matchId;
      seed = before.seed;
    } else {
      const made = await tailsActions.create({ vs: 'partner', first: 'me', config: { talesEach: given.talesEach } });
      if (!made.ok) return { ok: false, matchId: null, message: made.message };
      matchId = made.id;
      seed = made.match.seed;
      await db.merge(DRAFTS, newDraftId(me), { matchId });
    }
    const { matchId: _known, talesEach: _each, ...tale } = draft;
    await db.set(DRAFTS, draftId(matchId, 0, me), { ...tale, s, fibIndex }, { private: true });
    await db.del(DRAFTS, newDraftId(me));
  }
  const cat = landed(draft);
  if (seed === undefined || !cat) return { ok: false, matchId, message: TANGLED };
  const { k } = given;
  const mine = draftId(matchId, k, me);
  const ordered = orderTale(s, fibIndex, seed, k);
  // The answer is out of reach before the tale is: whoever sees the tale finds the secret already sealed.
  await db.set<TaleSecret>(SECRETS, secretId(matchId, k, me), { fib: ordered.fib }, { sealed: sealKey(matchId, k) });
  await db.merge(DRAFTS, mine, { sent: true, fib: ordered.fib });
  const { nudge: _nudge, ...shared } = cat;
  const res = await tailsActions.play(matchId, { t: 'tell', cat: shared, s: ordered.s });
  if (!res.ok) {
    const now = db.get<TailsMatch>(tailsGame.collection, matchId)?.data;
    if (!now?.state.tales[k]) return { ok: false, matchId, message: res.message };
  }
  await db.merge(DRAFTS, mine, { s: EMPTY_DRAFT.s, fibIndex: null });
  return { ok: true, matchId };
}

export interface DraftDesk {
  status: 'loading' | 'resting' | 'error' | 'ready';
  retry: () => void;
  draft: TaleDraft | undefined;
  s: Statements;
  fibIndex: Three | null;
  /** 'ok', or what is still missing. */
  check: ReturnType<typeof checkTale>;
  spinsLeft: number;
  write: (i: Three, text: string) => void;
  chooseFib: (i: Three) => void;
  spinAgain: () => void;
  /** How long the set will be; fixed once it exists. */
  length: 1 | 3 | null;
  setLength: (talesEach: 1 | 3) => void;
  save: () => Promise<void>;
  sending: boolean;
  send: () => Promise<Sent | null>;
}

export function useTaleDraft(matchId: string | null, k: number, talesEach: 1 | 3 = TALES_EACH): DraftDesk {
  const me = useMe();
  const id = draftId(matchId, k, me.id);
  const deck = useDeck(categoryDeck);
  const { data: draft } = useDoc<TaleDraft>(DRAFTS, id);
  const [known, setKnown] = useState(false);
  const [resting, setResting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState<{ s: Statements; fibIndex: Three | null } | null>(null);

  // My words live here while I type; the document follows a moment later.
  const latest = useRef(text);
  latest.current = text;
  const stored = useRef(draft);
  stored.current = draft;
  const dirty = useRef(false);
  /** The draft has moved on to the set it opened: this desk is done and deals no more. */
  const handed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const s = text?.s ?? draft?.s ?? EMPTY_DRAFT.s;
  const fibIndex = text ? text.fibIndex : draft?.fibIndex ?? null;

  const save = useCallback(async (): Promise<void> => {
    clearTimeout(timer.current);
    if (!dirty.current || !latest.current || !stored.current) return;
    dirty.current = false;
    await db.merge(DRAFTS, id, { s: latest.current.s, fibIndex: latest.current.fibIndex });
  }, [id]);
  const saveQuietly = useCallback(() => { save().catch((err) => console.warn(LOG, 'draft', err)); }, [save]);

  useEffect(() => {
    const onHide = (): void => { if (document.visibilityState === 'hidden') saveQuietly(); };
    document.addEventListener('visibilitychange', onHide);
    return () => { document.removeEventListener('visibilitychange', onHide); saveQuietly(); };
  }, [saveQuietly]);

  useEffect(() => {
    let here = true;
    const done = (): void => { if (here) setKnown(true); };
    db.load(DRAFTS).then(done, done);
    return () => { here = false; };
  }, [id]);

  // No draft yet: three categories are dealt and kept at once, so a reload shows the same wheel.
  useEffect(() => {
    if (!known || draft || resting || deck.status !== 'ready' || handed.current || sending.has(id)) return;
    let job = dealing.get(id);
    if (!job) {
      job = (async () => {
        if (db.get(DRAFTS, id)) return true;
        const cats = toCats(await deck.deal(RESPINS + 1));
        if (cats.length === 0) return false;
        const fresh: TaleDraft = { cats, ...EMPTY_DRAFT, ...(matchId ? {} : { talesEach }) };
        await db.set(DRAFTS, id, fresh, { private: true });
        return true;
      })().finally(() => dealing.delete(id));
      dealing.set(id, job);
    }
    let here = true;
    job.then((ok) => { if (here && !ok) setResting(true); }, (err) => {
      console.warn(LOG, CATEGORY_DECK_ID, err);
      if (here) setResting(true);
    });
    return () => { here = false; };
  }, [known, draft, resting, deck, id, matchId, talesEach]);

  const change = useCallback((next: { s: Statements; fibIndex: Three | null }) => {
    dirty.current = true;
    latest.current = next;
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(saveQuietly, DRAFT_SAVE_MS);
  }, [saveQuietly]);

  const check = checkTale(s, fibIndex);
  const spinsLeft = draft ? Math.max(0, draft.cats.length - 1 - draft.spin) : 0;

  return useMemo(() => ({
    status: draft ? 'ready' : resting ? 'resting' : deck.status === 'error' ? 'error' : 'loading',
    retry: () => { setResting(false); if (deck.status === 'error') deck.retry(); },
    draft, s, fibIndex, check, spinsLeft,
    write: (i, t) => change({ s: s.map((old, j) => (j === i ? t : old)) as Statements, fibIndex }),
    chooseFib: (i) => change({ s, fibIndex: i }),
    spinAgain: () => {
      if (!draft || spinsLeft === 0) return;
      db.merge(DRAFTS, id, { spin: draft.spin + 1 }).catch((err) => console.warn(LOG, 'spin', err));
    },
    length: matchId || draft?.matchId ? null : draft?.talesEach ?? talesEach,
    setLength: (n) => { db.merge(DRAFTS, id, { talesEach: n }).catch((err) => console.warn(LOG, 'length', err)); },
    save,
    sending: busy,
    send: async () => {
      if (!draft || check !== 'ok' || fibIndex === null || sending.has(id)) return null;
      sending.add(id);
      setBusy(true);
      try {
        await save();
        const sent = await send({ matchId, k, talesEach: draft.talesEach ?? talesEach }, me.id, draft, s.map(tidy) as Statements, fibIndex);
        handed.current = matchId === null && sent.matchId !== null;
        return sent;
      } catch (err) {
        console.warn(LOG, 'sending a tale', err);
        return { ok: false, matchId, message: TANGLED };
      } finally {
        sending.delete(id);
        setBusy(false);
      }
    },
  }), [draft, resting, deck, s, fibIndex, check, spinsLeft, change, id, save, busy, matchId, k, talesEach, me.id]);
}
