import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const log: string[] = [];
  const docs = new Map<string, { id: string; data: Record<string, unknown>; private: boolean }>();
  const key = (c: string, id: string): string => `${c}/${id}`;
  const state = { partner: { id: 'b', name: 'Bo' } as { id: string; name: string } | null, now: 1_800_000_000_000, n: 0, marked: new Set<string>(), kept: new Set<string>(), theirs: new Set<string>(), me: { id: 'a', name: 'Ari' } };
  const db = {
    get: (c: string, id: string) => docs.get(key(c, id)) ?? null,
    list: (c: string) => [...docs].filter(([k]) => k.startsWith(`${c}/`)).map(([, d]) => d),
    load: async () => [],
    set: async (c: string, id: string, data: Record<string, unknown>, o?: { private?: boolean }) => {
      if (state.theirs.has(key(c, id))) throw new Error(`forbidden: ${id} is my partner's private document`);
      log.push(`set ${c}`);
      docs.set(key(c, id), { id, data: JSON.parse(JSON.stringify(data)), private: o?.private === true });
    },
    add: async (c: string, data: Record<string, unknown>) => { await db.set(c, `i${state.n++}`, data); },
    merge: async (c: string, id: string, patch: Record<string, unknown>) => {
      log.push(`merge ${c}`);
      const old = docs.get(key(c, id));
      docs.set(key(c, id), { id, data: { ...old?.data, ...patch }, private: old?.private ?? false });
    },
    del: async (c: string, id: string) => { log.push(`del ${c}`); docs.delete(key(c, id)); },
    batch: async (ops: { coll: string; id: string }[]) => { for (const op of ops) docs.delete(key(op.coll, op.id)); },
  };
  return { log, docs, state, db, sent: [] as Record<string, unknown>[], cleared: [] as string[], moments: [] as [string, Record<string, unknown>][], sealed: [] as [string, Record<string, unknown>][] };
});

vi.mock('@/core/sdk', () => ({
  db: h.db, newId: () => `id${h.state.n++}`, now: () => h.state.now, session: { get: () => ({ me: h.state.me, partner: h.state.partner }) },
}));
vi.mock('@/core/nav', async (original) => ({ ...(await original<typeof import('@/core/nav')>()), link: (f: string, sub: string) => `/f/${f}${sub === '/' ? '' : sub}` }));
vi.mock('@/core/services', () => ({
  day: { today: () => '2027-01-15', key: () => '2027-01-15' },
  notify: { partner: async (o: Record<string, unknown>) => { h.log.push('notify'); h.sent.push(o); }, clear: async (k: string) => { h.cleared.push(k); } },
}));
vi.mock('@/kits/us-common-kit', async () => ({
  nextKeyDate: (await vi.importActual<typeof import('@/kits/us-common-kit')>('@/kits/us-common-kit')).nextKeyDate,
  moment: (kind: string, o: Record<string, unknown>) => { h.log.push(`moment ${kind}`); h.moments.push([kind, o]); if (o.key) h.state.marked.add(`${kind}:${String(o.key)}`); },
  keep: async (k: { source: { id: string } }) => { h.log.push('keep'); h.state.kept.add(k.source.id); return { ok: true, id: 'k' }; },
  unkeep: async (r: { id: string }) => { h.log.push('unkeep'); h.state.kept.delete(r.id); },
  isKept: (r: { id: string }) => h.state.kept.has(r.id),
}));
vi.mock('@/kits/us-seal-kit', async () => ({
  canOpen: (await vi.importActual<typeof import('@/kits/us-seal-kit')>('@/kits/us-seal-kit')).canOpen,
  sealEnvelope: async (c: string, e: Record<string, unknown>) => { h.log.push('seal'); h.sealed.push([c, e]); return 'note1'; },
  tellSenderNow: async () => { h.log.push('tell'); },
  unsendEnvelope: async () => { h.log.push('unsend'); return 'removed-unopened'; },
}));

import { DRAFTS, HOUR, LABELS, MARKS, NOTES, type Bottle, type BottleDraft } from './model';
import * as store from './store';

const ctx = { now: h.state.now, today: '2027-01-15', myTz: 'UTC', keyDates: [] };
const SECRET = 'the words inside';
const draft = (over: Partial<BottleDraft> = {}): BottleDraft => ({ v: 1, text: `${SECRET}\n\n`, paper: 'sand', touchedAt: 0, rule: { rk: 'now' }, ...over });
let n = 0;
const letter = (over: Partial<Bottle> = {}): Bottle => ({
  id: `L${n++}`, from: 'b', to: 'a', label: 'Secret tag', rule: { type: 'reader-choice', label: 'x y' }, strength: 'courtesy', createdAt: 0, openedAt: 5,
  tellSender: false, mine: false, state: 'opened', meta: { k: 'note', rk: 'when' }, body: { v: 1, text: SECRET, paper: 'sand' }, ...over,
});

beforeEach(() => {
  h.docs.clear();
  for (const list of [h.log, h.sent, h.cleared, h.moments, h.sealed]) list.length = 0;
  h.state.partner = { id: 'b', name: 'Bo' };
  h.state.marked.clear();
  h.state.kept.clear();
  h.state.theirs.clear();
  h.state.me = { id: 'a', name: 'Ari' };
});
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('drafts', () => {
  it('are always created private', async () => {
    const id = await store.createDraft({ paper: 'napkin' });
    expect(h.docs.get(`${DRAFTS}/${id}`)).toMatchObject({ private: true, data: { v: 1, text: '', paper: 'napkin' } });
  });
  it('are never created by a patch', async () => {
    expect(await store.writeDraft('gone', { text: 'hello' })).toBe(false);
    expect(h.docs.size).toBe(0);
  });
  it('drop what an earlier rule left behind', () => {
    expect(store.rulePatch({ rk: 'when', cond: 'it rains' }).rule).toMatchObject({ rk: 'when', cond: 'it rains', day: null, surprise: null });
  });
});

describe('sealNote', () => {
  it('writes nothing when the draft does not pass', async () => {
    expect(await store.sealNote('d', draft({ text: ' ' }), ctx)).toEqual({ ok: false, problem: 'empty' });
    expect(await store.sealNote('d', draft({ rule: null }), ctx)).toEqual({ ok: false, problem: 'no-rule' });
    expect(h.log).toEqual([]);
  });
  it('seals, drops the draft, counts, then tells', async () => {
    expect(await store.sealNote('d', draft({ sticker: 'kelp-heart' }), ctx)).toEqual({ ok: true, id: 'note1' });
    await flush();
    expect(h.log).toEqual(['seal', `del ${DRAFTS}`, 'moment bottle.sent', 'notify']);
    expect(h.sealed[0]).toEqual([NOTES, {
      label: 'A note in a bottle', rule: { type: 'at', when: ctx.now }, body: { v: 1, text: SECRET, paper: 'sand' }, meta: { k: 'note', rk: 'now', st: 'kelp-heart' }, hideUntilOpenable: false,
    }]);
    expect(h.sent[0]).toMatchObject({ kind: 'gift', title: 'Ari left you a bottle', body: "It's ready to open.", link: '/f/us-bottles/note/note1', key: 'us-bottles:new:note1' });
  });
  it('keeps a surprise to itself', async () => {
    await store.sealNote('d', draft({ rule: { rk: 'at', day: '2027-03-01', time: '09:00', zone: 'mine', surprise: true } }), ctx);
    await flush();
    expect(h.sealed[0][1]).toMatchObject({ hideUntilOpenable: true, meta: { su: true } });
    expect(h.sent).toEqual([]);
  });
  it('makes one notice of a stash session', async () => {
    for (const cond of ['it rains', 'it pours']) await store.sealNote('d', draft({ rule: { rk: 'when', cond } }), ctx);
    await flush();
    expect(h.sent.map((s) => [s.key, s.link])).toEqual([['us-bottles:when:a:2027-01-15', '/f/us-bottles']]);
    expect(h.docs.get(`${MARKS}/n.when.2027-01-15.a`)?.private).toBe(true);
  });
  it('lets both of us start a stash on the same day', async () => {
    const cork = async (): Promise<void> => { await store.sealNote('d', draft({ rule: { rk: 'when', cond: 'it rains' } }), ctx); await flush(); };
    await cork();
    // Now on the other phone: my mark is private, so it cannot see it, only be refused for using its id.
    h.state.theirs = new Set([...h.docs.keys()].filter((k) => k.startsWith(MARKS)));
    h.docs.clear();
    h.state.me = { id: 'b', name: 'Bo' };
    h.state.partner = { id: 'a', name: 'Ari' };
    await cork();
    expect(h.sent.map((s) => s.key)).toEqual(['us-bottles:when:a:2027-01-15', 'us-bottles:when:b:2027-01-15']);
  });
  it('says a reply came back, and never shows a word of it', async () => {
    await store.sealNote('d', draft({ label: 'Secret tag', re: { id: 'x', label: 'Secret tag' }, rule: { rk: 'when', cond: 'secret moment' } }), ctx);
    await flush();
    expect(h.sent[0]).toMatchObject({ title: 'Ari sent a bottle back', body: "It's for a moment you choose.", key: 'us-bottles:new:note1' });
    expect(JSON.stringify(h.sent)).not.toMatch(/secret|the words/i);
  });
});

describe('opening', () => {
  it('leaves no trace when it is private', async () => {
    const e = letter();
    await store.onOpened(e, false);
    expect(h.log).toEqual([]);
    expect(h.cleared).toEqual([`us-bottles:new:${e.id}`, `us-bottles:ready:${e.id}`]);
  });
  it('counts and tells once when told', async () => {
    const e = letter({ tellSender: true });
    await store.onOpened(e, true);
    await store.announceOpened(e);
    expect(h.moments).toEqual([['bottle.opened', { about: expect.objectContaining({ id: e.id }) }]]);
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0]).toMatchObject({ title: 'Ari opened one of your bottles', body: 'It found its moment.' });
  });
  it('sends no notice for a timed bottle', async () => {
    await store.onOpened(letter({ rule: { type: 'at', when: 1 } }), true);
    expect(h.moments).toHaveLength(1);
    expect(h.sent).toEqual([]);
  });
  it('tells later, in order', async () => {
    await store.tellLater(letter());
    expect(h.log).toEqual(['tell', `set ${MARKS}`, 'moment bottle.opened', 'notify']);
  });
});

describe('take back', () => {
  it('saves the draft before the bottle goes', async () => {
    const e = letter({ mine: true, state: 'sealed' });
    const { draftId, afterOpen } = await store.takeBack(e, { myTz: 'UTC', keyDates: [] });
    expect(h.log).toEqual([`set ${DRAFTS}`, 'unsend']);
    expect(afterOpen).toBe(false);
    expect(h.docs.get(`${DRAFTS}/${draftId}`)).toMatchObject({ private: true, data: { text: SECRET, rule: { rk: 'when', cond: 'x y' } } });
  });
});

describe('ready notices', () => {
  const due = (): Bottle => letter({ mine: true, state: 'sealed', rule: { type: 'at', when: h.state.now - HOUR }, meta: { k: 'note', rk: 'at' } });
  it('go out once, even after the reader has cleared them', async () => {
    const e = due();
    await Promise.all([store.runReadyNotices([e], 'UTC'), store.runReadyNotices([e], 'UTC')]);
    await store.runReadyNotices([e], 'UTC');
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0]).toMatchObject({ title: 'A bottle is ready to open', body: 'From Ari.' });
  });
  it('wait for a partner', async () => {
    h.state.partner = null;
    const e = due();
    await store.runReadyNotices([e], 'UTC');
    h.state.partner = { id: 'b', name: 'Bo' };
    await store.runReadyNotices([e], 'UTC');
    expect(h.sent).toHaveLength(1);
  });
  it('announce a surprise as a new bottle', async () => {
    await store.runReadyNotices([{ ...due(), meta: { k: 'note', rk: 'at', su: true } }], 'UTC');
    expect(h.sent[0]).toMatchObject({ title: 'Ari left you a bottle', body: "It's ready to open." });
  });
});

describe('the tin', () => {
  it('removes privately and puts everything back', async () => {
    const e = letter({ tellSender: true });
    await store.keepLetter(e);
    const undo = await store.removeLetter(e);
    expect(h.docs.get(`${MARKS}/${e.id}`)).toMatchObject({ private: true, data: { removedAt: h.state.now } });
    expect(h.state.kept.has(e.id)).toBe(false);
    await undo();
    expect(h.docs.get(`${MARKS}/${e.id}`)?.data.removedAt).toBeNull();
    expect(h.state.kept.has(e.id)).toBe(true);
  });
});

it('tidies an idea before adding it', async () => {
  expect(await store.addIdea({ text: 'x' })).toBe(false);
  await store.addIdea({ text: 'Open when The kettle sings.', starter: ' ', wish: true });
  expect([...h.docs].filter(([k]) => k.startsWith(LABELS))[0][1].data).toMatchObject({ text: 'the kettle sings', wish: true, by: 'a' });
});

it('forgets old notices but never that an opening was counted', async () => {
  const old = { v: 1, notedAt: h.state.now - 45 * 24 * HOUR };
  for (const id of ['n.ready.x.a', 'n.when.2026-11-01.a', 'n.opened.x.a']) await h.db.set(MARKS, id, old, { private: true });
  await store.tidyNotices();
  expect(h.db.list(MARKS).map((d) => d.id)).toEqual(['n.opened.x.a']);
});
