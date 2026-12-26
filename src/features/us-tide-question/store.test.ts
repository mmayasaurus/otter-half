// The writes, against a tiny in-memory "server" with compare-and-set. Rules are tested in logic/updates tests;
// here: what is written, in which order it is safe, and which services hear about it.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Model from './model';
import type { TideAnswer, TideDay, TideDraft } from './model';

const h = vi.hoisted(() => {
  class ConflictError extends Error {}
  class OfflineError extends Error {}
  class SealError extends Error { constructor(readonly code: string) { super(code); } }
  const docs = new Map<string, { data: Record<string, unknown>; rev: number; opts?: unknown }>();
  const world = { offline: false, clock: Date.UTC(2026, 11, 20, 9), today: '2026-12-20' };
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  const patch = (into: Record<string, unknown>, p: Record<string, unknown>): Record<string, unknown> => {
    const out = { ...into };
    for (const [k, v] of Object.entries(p)) {
      if (v === null) delete out[k];
      else if (v !== undefined) out[k] = isObj(v) ? patch(isObj(out[k]) ? out[k] : {}, v) : v;
    }
    return out;
  };
  const get = (coll: string, id: string) => docs.get(`${coll}/${id}`);
  const put = (coll: string, id: string, data: Record<string, unknown>, opts?: unknown) =>
    void docs.set(`${coll}/${id}`, { data: structuredClone(data), rev: (get(coll, id)?.rev ?? 0) + 1, opts });
  const db = {
    load: async () => undefined,
    isLoading: () => false,
    get: (coll: string, id: string) => { const d = get(coll, id); return d && { id, ...d }; },
    list: (coll: string) => [...docs].filter(([k]) => k.startsWith(`${coll}/`)).map(([k, d]) => ({ id: k.slice(coll.length + 1), ...d })),
    set: async (coll: string, id: string, data: Record<string, unknown>, opts?: { ifRev?: number }) => {
      if (opts?.ifRev !== undefined) {
        if (world.offline) throw new OfflineError();
        if ((get(coll, id)?.rev ?? 0) !== opts.ifRev) throw new ConflictError();
      }
      put(coll, id, data, opts);
    },
    merge: async (coll: string, id: string, p: Record<string, unknown>) => put(coll, id, patch(get(coll, id)?.data ?? {}, p), get(coll, id)?.opts),
    update: async (coll: string, id: string, fn: (cur: unknown) => Record<string, unknown> | undefined) => {
      if (world.offline) throw new OfflineError();
      const next = fn(get(coll, id)?.data);
      if (next !== undefined) put(coll, id, next);                   // undefined changes nothing, as in the real SDK
    },
  };
  return {
    ConflictError, OfflineError, SealError, docs, world, db,
    partner: vi.fn(async (_o: { title: string; body?: string; key?: string }) => null), clear: vi.fn(async (_k: string) => undefined),
    moment: vi.fn((_kind: string, _o: { key?: string; quiet?: boolean; text?: string }) => undefined),
    keep: vi.fn(async (_o: { sides: Record<string, string> }) => ({ ok: true })), unkeep: vi.fn(async () => undefined), sendWave: vi.fn(async () => 'sent'),
    markSeen: vi.fn(), saveForLater: vi.fn(async () => undefined), removeTalkLater: vi.fn(async (_id: string) => undefined),
  };
});

vi.mock('@/core/sdk', () => ({ db: h.db, now: () => h.world.clock, ConflictError: h.ConflictError, OfflineError: h.OfflineError }));
vi.mock('@/core/services', () => ({ day: { today: () => h.world.today }, notify: { partner: h.partner, clear: h.clear } }));
vi.mock('@/core/nav', () => ({ link: (f: string, sub: string) => `/f/${f}${sub}` }));
vi.mock('@/kits/us-common-kit', () => ({ moment: h.moment, keep: h.keep, unkeep: h.unkeep, sendWave: h.sendWave }));
vi.mock('@/kits/us-prompt-kit', async () => {
  const { fixture } = await import('./fixtures');
  return {
    getPrompt: (id: string) => { try { return fixture(id); } catch { return undefined; } }, markSeen: h.markSeen,
    renderText: (t: string, n: { me: string; partner: string }) => t.replace('{me}', n.me).replace('{partner}', n.partner),
  };
});
vi.mock('@/kits/us-seal-kit', () => ({ SealError: h.SealError, saveForLater: h.saveForLater, removeTalkLater: h.removeTalkLater }));

const store = await import('./store');
const { fixture } = await import('./fixtures');
const { DAYS, DRAFTS, draftIdOf, newDay }: typeof Model = await import('./model');

const DAY = '2026-12-20';
const person = (id: string, name: string) => ({ id, name, color: '#2a9d8f', otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt: 1 }) as unknown as Parameters<typeof store.sealAnswer>[0]['me'];
const A = person('mem-a', 'Robin');
const B = person('mem-b', 'Sam');
const pairOf = (over: Partial<Record<keyof ReturnType<typeof basePair>, unknown>> = {}) => ({ ...basePair(), ...over }) as unknown as Parameters<typeof store.sealAnswer>[0]['pair'];
function basePair() {
  return {
    seal: vi.fn(async (_b: TideAnswer, _o?: { teaser?: string }) => undefined), editBeforeReveal: vi.fn(async () => undefined), unsend: vi.fn(async () => undefined),
    sendMineNow: vi.fn(async () => undefined), removeMine: vi.fn(async () => undefined), markSeen: vi.fn(), saveDraft: vi.fn(), clearDraft: vi.fn(),
  };
}
const dayDoc = (): TideDay => h.db.get(DAYS, DAY)?.data as unknown as TideDay;
const draftDoc = (who = 'mem-a') => h.db.get(DRAFTS, draftIdOf(DAY, who));
const ctxFor = (me: typeof A, partner: typeof A | null, pair = pairOf(), promptId = 'fx-004') =>
  ({ day: { ...newDay(DAY, fixture(promptId)), ...dayDoc() }, me, partner, prompt: fixture(promptId), pair });
const text = (s: string) => ({ form: 'text' as const, text: s });

beforeEach(() => {
  h.docs.clear();
  h.world.offline = false;
  h.world.today = DAY;
  h.world.clock += 7 * 24 * 3_600_000;               // announcements are remembered per pairing instant
  vi.clearAllMocks();
});
const deal = (id = 'fx-004') => store.ensureDay(DAY, () => fixture(id));

describe('ensureDay', () => {
  it('deals once: the second phone gets the first phone’s question', async () => {
    expect(await deal('fx-004')).toBe('done');
    expect(await deal('fx-001')).toBe('noop');
    expect(dayDoc().promptId).toBe('fx-004');
  });
  it('keeps the other phone’s question when both write at the same moment', async () => {
    const racing = store.ensureDay(DAY, () => {
      void h.db.set(DAYS, DAY, newDay(DAY, fixture('fx-002')) as unknown as Record<string, unknown>);
      return fixture('fx-004');
    });
    expect(await racing).toBe('noop');
    expect(dayDoc().promptId).toBe('fx-002');
  });
  it('writes nothing offline or when nothing fits', async () => {
    expect(await store.ensureDay(DAY, () => null)).toBe('empty');
    h.world.offline = true;
    expect(await deal()).toBe('offline');
    expect(h.docs.size).toBe(0);
  });
  it('fills a day that an offline answer created', async () => {
    await h.db.merge(DAYS, DAY, { answered: { 'mem-b': { p: 'fx-006', at: 5, on: DAY } } });
    expect(await deal('fx-001')).toBe('done');
    expect(dayDoc()).toMatchObject({ promptId: 'fx-006', promptText: fixture('fx-006').text });
  });
});

describe('swapDay', () => {
  it('collapses simultaneous swaps into one, and a refused swap never deletes the day', async () => {
    await deal();
    expect(await store.swapDay(DAY, 'fx-004', fixture('fx-001'))).toBe('done');
    expect(await store.swapDay(DAY, 'fx-004', fixture('fx-002'))).toBe('noop');
    expect(dayDoc()).toMatchObject({ promptId: 'fx-001', passed: ['fx-004'] });
    expect(h.markSeen).toHaveBeenCalledTimes(1);
  });
  it('is refused once someone has answered', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), text('Us'));
    expect(await store.swapDay(DAY, 'fx-004', fixture('fx-001'))).toBe('noop');
    expect(dayDoc().promptId).toBe('fx-004');
  });
});

describe('drafts', () => {
  it('are always written private, and a new answer form replaces the old value whole', async () => {
    await store.writeDraft(DAY, 'mem-a', { promptId: 'fx-004', value: text('half a th') });
    await store.writeDraft(DAY, 'mem-a', { promptId: 'fx-002', value: { form: 'pick-one', pick: 2 } });
    expect(draftDoc()?.opts).toMatchObject({ private: true });
    expect((draftDoc()?.data as unknown as TideDraft).value).toEqual({ form: 'pick-one', pick: 2 });
  });
});

describe('sealAnswer', () => {
  it('first answer: seals, marks, clears the draft, tells the partner with the hint', async () => {
    await deal();
    await store.writeDraft(DAY, 'mem-a', { promptId: 'fx-004', value: text('Us'), teaser: 'pancakes' });
    const pair = pairOf();
    await store.sealAnswer(ctxFor(A, B, pair), text('  Us  '), { teaser: 'pancakes' });
    expect(pair.seal).toHaveBeenCalledWith(expect.objectContaining({ value: text('Us'), promptId: 'fx-004' }), { teaser: 'pancakes' });
    expect(pair.sendMineNow).not.toHaveBeenCalled();
    expect(dayDoc().answered['mem-a']).toEqual({ p: 'fx-004', at: h.world.clock, on: DAY });
    expect(draftDoc()?.data).not.toHaveProperty('value');
    expect(h.partner).toHaveBeenCalledWith(expect.objectContaining({ body: 'One-word hint: "pancakes"', key: `us-tide-question:in:${DAY}:mem-a`, link: `/f/us-tide-question/day/${DAY}`, kind: 'gift' }));
    expect(JSON.stringify(dayDoc())).not.toContain('Us"');
  });
  it('second answer: says both are in and clears the note my partner sent me', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), text('Us'));
    await store.sealAnswer(ctxFor(B, A), text('Them'));
    expect(h.partner).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Both answers are in', key: `us-tide-question:ready:${DAY}` }));
    expect(h.clear).toHaveBeenCalledWith(`us-tide-question:in:${DAY}:mem-a`);
  });
  it('thanks each member once per question, without a key, and quietly on Swim', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), text('Us'));
    expect(h.moment).toHaveBeenCalledWith('question.answered', expect.objectContaining({ quiet: false }));
    expect(h.moment.mock.calls[0][1]).not.toHaveProperty('key');
    await store.takeBack(ctxFor(A, B), undefined, false);
    await store.sealAnswer(ctxFor(A, B), text('Us again'));
    expect(h.moment).toHaveBeenCalledTimes(1);
    h.docs.clear();
    await deal('fx-010');
    await store.sealAnswer(ctxFor(A, B, pairOf(), 'fx-010'), text('Deep'));
    expect(h.moment).toHaveBeenLastCalledWith('question.answered', expect.objectContaining({ quiet: true }));
  });
  it('never puts a Swim hint into a notification', async () => {
    await deal('fx-010');
    await store.sealAnswer(ctxFor(A, B, pairOf(), 'fx-010'), text('Deep'), { teaser: 'heavy' });
    expect(JSON.stringify(h.partner.mock.calls)).not.toContain('heavy');
  });
  it('save for in person is a whole answer and joins the talk-later list', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), null);
    expect(dayDoc().answered['mem-a']).toMatchObject({ inPerson: true });
    expect(h.saveForLater).toHaveBeenCalledWith(expect.objectContaining({ id: DAY }), fixture('fx-004').text, 'in-person');
  });
  it('an answer written again is sent at once and marked as such', async () => {
    await deal();
    const pair = pairOf();
    await store.sealAnswer(ctxFor(A, B, pair), text('Take two'), { again: true });
    expect(pair.sendMineNow).toHaveBeenCalledTimes(1);
    expect(dayDoc().answered['mem-a']).toMatchObject({ early: true, redo: true });
  });
  it('works unpaired without telling anyone', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, null), text('Solo'));
    expect(h.partner).not.toHaveBeenCalled();
    expect(dayDoc().answered['mem-a']).toBeTruthy();
  });
  it('writes no mark when sealing fails', async () => {
    await deal();
    const pair = pairOf({ seal: vi.fn(async () => { throw new h.SealError('removed'); }) });
    await expect(store.sealAnswer(ctxFor(A, B, pair), text('x'))).rejects.toThrow('removed');
    expect(dayDoc().answered).toEqual({});
  });
});

describe('take back, send ahead, wave', () => {
  it('take back returns the words to the private draft and removes the mark and the note', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), text('Us'));
    const body: TideAnswer = { v: 1, promptId: 'fx-004', form: 'text', value: text('Us'), label: '' };
    expect(await store.takeBack(ctxFor(A, B), body, false)).toBe('done');
    expect(dayDoc().answered).toEqual({});
    expect((draftDoc()?.data as unknown as TideDraft).value).toEqual(text('Us'));
    expect(h.clear).toHaveBeenCalledWith(`us-tide-question:in:${DAY}:mem-a`);
  });
  it('taking back "in person" takes its reminder along, but not when the pair has already opened', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), null);
    const late = pairOf({ unsend: vi.fn(async () => { throw new h.SealError('already-open'); }) });
    await store.takeBack(ctxFor(A, B, late), undefined, false, ['talk-1']);
    expect(h.removeTalkLater).not.toHaveBeenCalled();
    await store.takeBack(ctxFor(A, B), undefined, false, ['talk-1']);
    expect(h.removeTalkLater).toHaveBeenCalledWith('talk-1');
  });
  it('a sent answer is taken back by removing it; a refusal changes nothing', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), text('Us'));
    const late = pairOf({ unsend: vi.fn(async () => { throw new h.SealError('already-open'); }) });
    expect(await store.takeBack(ctxFor(A, B, late), undefined, false)).toBe('open');
    expect(dayDoc().answered['mem-a']).toBeTruthy();
    const sent = pairOf();
    expect(await store.takeBack(ctxFor(A, B, sent), undefined, true)).toBe('done');
    expect(sent.removeMine).toHaveBeenCalled();
  });
  it('send mine now marks the answer early and swaps the note', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), text('Us'));
    expect(await store.sendNow(ctxFor(A, B))).toBe('done');
    expect(dayDoc().answered['mem-a']).toMatchObject({ early: true, p: 'fx-004' });
    expect(h.partner).toHaveBeenLastCalledWith(expect.objectContaining({ key: `us-tide-question:ahead:${DAY}:mem-a` }));
  });
  it('remembers a wave only when it went out', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), text('Us'));
    h.sendWave.mockResolvedValueOnce('too-soon');
    await store.wave(ctxFor(A, B));
    expect(dayDoc().answered['mem-a']).not.toHaveProperty('waved');
    await store.wave(ctxFor(A, B));
    expect(dayDoc().answered['mem-a']).toMatchObject({ waved: true });
  });
});

describe('pairing', () => {
  const both = async (id = 'fx-004') => {
    await deal(id);
    await store.sealAnswer(ctxFor(A, B, pairOf(), id), text('Us'));
    await store.sealAnswer(ctxFor(B, A, pairOf(), id), text('Them'));
    h.moment.mockClear();
  };
  it('is set once and announced once', async () => {
    await both();
    expect(await store.pairDay(DAY, A, B)).toBe('done');
    const at = dayDoc().pairedAt;
    expect(await store.pairDay(DAY, A, B)).toBe('noop');
    await store.announcePair(DAY);
    expect(dayDoc().pairedAt).toBe(at);
    expect(h.moment.mock.calls.map(([k]) => k)).toEqual(['question.together', 'question.pair']);
  });
  it('says "both are in" once: at sealing when I knew, at pairing when neither did', async () => {
    const readies = () => h.partner.mock.calls.filter(([o]) => o.key === `us-tide-question:ready:${DAY}`).length;
    await both();
    await store.pairDay(DAY, A, B);
    expect(readies()).toBe(1);
    h.docs.clear();
    h.partner.mockClear();
    h.clear.mockClear();
    await deal();
    const [forA, forB] = [ctxFor(A, B), ctxFor(B, A)];                // each sealed before the other's mark arrived
    await store.sealAnswer(forA, text('Us'));
    await store.sealAnswer(forB, text('Them'));
    expect(readies()).toBe(0);
    await store.pairDay(DAY, A, B);
    expect(readies()).toBe(1);
    for (const who of ['mem-a', 'mem-b']) for (const kind of ['in', 'ahead']) expect(h.clear).toHaveBeenCalledWith(`us-tide-question:${kind}:${DAY}:${who}`);
  });
  it('opening clears every notice about the day', async () => {
    await both();
    h.clear.mockClear();
    await store.markOpened(DAY, A, B);
    expect(h.clear.mock.calls.map(([k]) => k).sort()).toEqual([`us-tide-question:ahead:${DAY}:mem-b`, `us-tide-question:in:${DAY}:mem-b`, `us-tide-question:ready:${DAY}`]);
  });
  it('a Swim pair counts and pays nothing', async () => {
    await both('fx-010');
    await store.pairDay(DAY, A, B);
    expect(dayDoc().pearlDay).toBeNull();
    expect(h.moment.mock.calls.map(([k]) => k)).toEqual(['question.together']);
  });
  it('notes the tenth pair as a milestone', async () => {
    for (let i = 1; i <= 9; i++) {
      const id = `2026-11-0${i}`;
      await h.db.set(DAYS, id, { ...newDay(id, fixture('fx-001')), pairedAt: i } as unknown as Record<string, unknown>);
    }
    await both();
    await store.pairDay(DAY, A, B);
    expect(dayDoc().milestone).toBe(10);
    expect(h.moment).toHaveBeenLastCalledWith('milestone.reached', expect.objectContaining({ text: '10 questions answered together' }));
  });
  it('waits for the connection', async () => {
    await both();
    h.world.offline = true;
    expect(await store.pairDay(DAY, A, B)).toBe('offline');
    expect(dayDoc().pairedAt).toBeUndefined();
  });
});

describe('after the reveal', () => {
  const body = (s: string): TideAnswer => ({ v: 1, promptId: 'fx-004', form: 'text', value: text(s), label: '' });
  const bodies = { mine: body('Us'), theirs: body('Them') };
  it('the first star keeps the pair, the last one lets it go', async () => {
    await deal();
    await store.setStar(dayDoc(), A, B, bodies, true);
    expect(h.keep).toHaveBeenCalledWith(expect.objectContaining({ depth: 1, by: 'both', sides: { 'mem-a': 'Us', 'mem-b': 'Them' } }));
    await store.setStar(dayDoc(), B, A, bodies, true);
    await store.setStar(dayDoc(), A, B, bodies, false);
    expect(h.unkeep).not.toHaveBeenCalled();
    await store.setStar(dayDoc(), B, A, bodies, false);
    expect(h.unkeep).toHaveBeenCalledTimes(1);
  });
  it('writes names out in the scrapbook, each side as its author meant it', async () => {
    await deal();
    const boat: TideAnswer = { v: 1, promptId: 'fx-004', form: 'pick-one', value: { form: 'pick-one', pick: 3 }, label: 'After {partner}' };
    await store.setStar(dayDoc(), A, B, { mine: boat, theirs: boat }, true);
    expect(h.keep).toHaveBeenCalledWith(expect.objectContaining({ sides: { 'mem-a': 'After Sam', 'mem-b': 'After Robin' } }));
  });
  it('Swim and in-person pairs are starred here but never sent to the scrapbook', async () => {
    await deal('fx-010');
    await store.setStar(dayDoc(), A, B, bodies, true);
    expect(dayDoc().starred['mem-a']).toBe(true);
    h.docs.clear();
    await deal();
    await store.setStar(dayDoc(), A, B, { ...bodies, theirs: { ...body(''), form: 'in-person', value: null } }, true);
    expect(h.keep).not.toHaveBeenCalled();
  });
  it('taking an answer back keeps the pairing and removes the keepsake', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), text('Us'));
    await store.sealAnswer(ctxFor(B, A), text('Them'));
    await store.pairDay(DAY, A, B);
    await store.setStar(dayDoc(), A, B, bodies, true);
    const pair = pairOf();
    expect(await store.removeAnswer(ctxFor(A, B, pair))).toBe('done');
    expect(pair.removeMine).toHaveBeenCalled();
    expect(dayDoc().pairedAt).toBeTruthy();
    expect(dayDoc().answered).not.toHaveProperty('mem-a');
    expect(dayDoc().answered).toHaveProperty('mem-b');
    expect(dayDoc().starred).toEqual({});
    expect(h.unkeep).toHaveBeenCalled();
  });
  it('clears a star my partner set a moment ago, in the same write as the answer', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), text('Mine'));
    await store.sealAnswer(ctxFor(B, A), text('Theirs'));
    await store.pairDay(DAY, A, B);
    const before = ctxFor(A, B, pairOf());
    await store.setStar(dayDoc(), B, A, { mine: body('Theirs'), theirs: body('Mine') }, true);
    const writes = vi.spyOn(h.db, 'merge');
    await store.removeAnswer(before);
    expect(writes).toHaveBeenCalledTimes(1);
    writes.mockRestore();
    expect(dayDoc().starred).toEqual({});
    expect(h.unkeep).toHaveBeenCalled();
  });
  it('sets a displaced answer aside privately', async () => {
    await deal();
    await store.sealAnswer(ctxFor(A, B), text('Old words'));
    const pair = pairOf();
    await store.setAside(DAY, A, pair, body('Old words'), 'Old question');
    expect(pair.unsend).toHaveBeenCalled();
    expect(dayDoc().answered).toEqual({});
    expect(draftDoc()?.opts).toMatchObject({ private: true });
    expect((draftDoc()?.data as unknown as TideDraft).setAside).toMatchObject({ text: 'Old words', promptText: 'Old question' });
  });
});
