// The live Raft lexicon: one subscription for the whole app, optimistic writes, events, and the view every
// dictionary reads on each lookup. The rules live in lexicon-core.ts.
import { link } from '@/core/nav';
import {
  LEXICON_LIMITS, assertRemovable, canAskAbout, diffEntries, newestAskFirst, pendingByAsker, planAsk, planDecide,
  readEntry,
} from './lexicon-core';
import { normalizeWord } from './normalize';
import { extra } from './platform';
import type { Platform } from './platform';
import type { AskOutcome, LexiconEntry, LexiconEvent, LexiconView, Word } from './types';

export const LEXICON_COLL = 'word-kit.lexicon';
export const vouchKey = (askerId: string): string => `word-kit:vouch:${askerId}`;

export interface LexiconSnapshot {
  /** Newest ask first. */
  entries: LexiconEntry[];
  byWord: ReadonlyMap<Word, LexiconEntry>;
  /** Goes up whenever the set of vouched words changes. */
  rev: number;
}

export interface LexiconStore {
  view: LexiconView;
  /** Starts syncing (once). Safe to call before anyone is signed in. */
  start(): void;
  subscribe(cb: () => void): () => void;
  snapshot(): LexiconSnapshot;
  onEvent(listener: (event: LexiconEvent) => void): () => void;
  ask(raw: string, moduleId: string): Promise<AskOutcome>;
  decide(word: Word, status: 'vouched' | 'declined'): Promise<void>;
  remove(word: Word): Promise<void>;
  /** Resolves when the rewards, notices and posts started so far are done (tests). */
  settled(): Promise<void>;
}

const NOTHING: LexiconSnapshot = { entries: [], byWord: new Map(), rev: 0 };

export function createLexiconStore(p: Platform, inBase: (word: Word) => boolean): LexiconStore {
  let current = NOTHING;
  let vouched: ReadonlySet<Word> = new Set();
  let started = false;
  let identity = '';
  let primed = false; // events flow only after the first load, so old news is not announced as new
  const subscribers = new Set<() => void>();
  const listeners = new Set<(event: LexiconEvent) => void>();
  const removing = new Set<Word>();
  const extras = new Set<Promise<void>>();
  let notices: Promise<void> = Promise.resolve(); // sent and cleared in order: a clear never overtakes its notice

  const later = (what: string, run: () => Promise<unknown>): void => {
    const job = extra(what, run).finally(() => extras.delete(job));
    extras.add(job);
  };

  const notice = (what: string, run: () => Promise<unknown>): void =>
    later(what, () => (notices = notices.then(() => extra(what, run))));

  /** Takes the vouch notice of this asker out of the inbox, unless something is waiting again by then. */
  const clearNotice = (askerId: string, isCurrent: () => Promise<boolean> = async () => true): void =>
    notice('clearing the vouch notice', async () => {
      if ((await isCurrent()) && !pendingByAsker(current.byWord).has(askerId)) await p.notify.clear(vouchKey(askerId));
    });

  const refresh = (): void => {
    const byWord = new Map<Word, LexiconEntry>();
    const updatedBy = new Map<Word, string>();
    for (const doc of p.db.list(LEXICON_COLL)) {
      const entry = readEntry(doc.id, doc.data);
      if (!entry) continue;
      byWord.set(entry.word, entry);
      updatedBy.set(entry.word, doc.updatedBy);
    }
    const changes = diffEntries(current.byWord, byWord);
    const waitedBefore = pendingByAsker(current.byWord);
    const nextVouched = new Set([...byWord.values()].filter((e) => e.status === 'vouched').map((e) => e.word));
    const vouchedChanged = nextVouched.size !== vouched.size || [...nextVouched].some((word) => !vouched.has(word));
    vouched = nextVouched;
    current = {
      entries: [...byWord.values()].sort(newestAskFirst),
      byWord,
      rev: current.rev + (vouchedChanged ? 1 : 0),
    };
    for (const cb of [...subscribers]) cb();

    if (primed) {
      // Decided or withdrawn, here or on the other phone: with the last ask of a member gone, so is the notice.
      const waiting = pendingByAsker(byWord);
      for (const askerId of waitedBefore.keys()) if (!waiting.has(askerId)) clearNotice(askerId);
    }

    const me = p.session.get().me?.id;
    for (const change of changes) {
      const { word } = change.entry;
      const byMe = change.type === 'removed' ? removing.has(word) : updatedBy.get(word) === me;
      if (change.type === 'removed') removing.delete(word);
      if (primed) for (const listener of [...listeners]) listener({ ...change, byMe });
    }
  };

  const bind = (): void => {
    const { status, space, me } = p.session.get();
    const next = status === 'ready' && space && me ? `${space.id}:${me.id}` : '';
    if (next === identity) return;
    identity = next;
    primed = false;
    refresh();
    if (!next) return;
    void p.db.load(LEXICON_COLL).then(
      () => {
        if (identity !== next) return;
        refresh();
        primed = true;
        // My partner may have withdrawn an ask while this app was closed. An old cache must not decide that.
        const { partner } = p.session.get();
        if (partner && !pendingByAsker(current.byWord).has(partner.id)) {
          clearNotice(partner.id, async () => (await p.db.refresh(LEXICON_COLL)) && identity === next);
        }
      },
      (error: unknown) => console.warn('[word-kit] the Raft lexicon could not be loaded', error),
    );
  };

  const start = (): void => {
    if (started) return;
    started = true;
    p.db.subscribe(LEXICON_COLL, refresh);
    p.session.subscribe(bind);
    bind();
  };

  /** The signed-in member, once the collection is in memory. */
  const ready = async (): Promise<{ id: string; name: string }> => {
    start();
    await p.db.load(LEXICON_COLL);
    const { me } = p.session.get();
    if (!me) throw new Error('The Raft lexicon needs a signed-in session');
    refresh();
    return me;
  };

  return {
    view: {
      isVouched: (word) => vouched.has(word),
      stateOf: (word) => current.byWord.get(word)?.status,
      canAsk: (word) => canAskAbout(word, current.byWord.get(word), p.now()),
    },
    start,
    subscribe(cb) {
      subscribers.add(cb);
      return () => {
        subscribers.delete(cb);
      };
    },
    snapshot: () => current,
    onEvent(listener) {
      start();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async ask(raw, moduleId) {
      const me = await ready();
      const plan = planAsk({ entries: current.byWord, raw, me: me.id, moduleId, now: p.now(), inBase });
      if (plan.outcome !== 'asked') return plan.outcome;
      await p.db.set(LEXICON_COLL, plan.entry.word, plan.entry);
      if (p.session.get().partner) {
        // Offered for every ask; the service lets one an hour through and the others ride along silently.
        notice('the vouch request', () =>
          p.notify.partner({
            feature: moduleId,
            kind: 'nudge',
            key: vouchKey(me.id),
            title: 'Vouch for a word?',
            body: `${me.name} thinks “${plan.entry.word}” should count.`,
            link: link(moduleId, '/'),
          }),
        );
      }
      return 'asked';
    },

    async decide(rawWord, status) {
      const me = await ready();
      const word = normalizeWord(rawWord) ?? rawWord;
      const entry = planDecide(current.byWord.get(word), status, me.id, p.now());
      if (!entry) return;
      // The whole document, never a merge: a removal that races with this can then not leave half an entry.
      await p.db.set(LEXICON_COLL, word, entry);
      if (status === 'vouched') {
        const key = `word-kit:vouched:${word}`;
        later('the vouch reward', () =>
          p.rewards.grant({ feature: entry.askedIn, reason: 'Vouched for a word', shells: 2, xp: 2, key }),
        );
        later('the vouch post', () =>
          p.activity.post({
            feature: entry.askedIn,
            text: `vouched for “${word}”. It is a word on this Raft now.`,
            icon: '🤝',
            link: link('word-pocket', '/'),
            key,
          }),
        );
      }
      refresh();
    },

    async remove(rawWord) {
      const me = await ready();
      const word = normalizeWord(rawWord) ?? rawWord;
      const entry = current.byWord.get(word);
      if (!entry) return;
      assertRemovable(entry, me.id);
      removing.add(word);
      try {
        await p.db.del(LEXICON_COLL, word);
      } catch (error) {
        removing.delete(word);
        throw error;
      }
    },

    async settled() {
      while (extras.size) await Promise.all(extras);
    },
  };
}

export { LEXICON_LIMITS };
