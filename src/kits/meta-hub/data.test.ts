import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lintCopy } from '@/core/copy';
import { getPref, setPref } from '@/core/prefs';
import { FEATURES, make } from './__fixtures__/manifests';
import { beforeNextCas, db, reset, world } from './__fixtures__/sdk';
import {
  ANSWERS_PREF, INVITES, ME, OPENED, PINS, REINVITE_MS, TALLY,
  answerInvite, flushAnswers, inviteNotice, isShown, noteOurShelf, noteSeen, pinView, recentIds, recordOpen, sendInvite, writePins,
} from './data';

vi.mock('@/core/sdk', () => import('./__fixtures__/sdk'));
vi.mock('@/core/consent', () => ({ useMutualSwitch: () => ({ active: false }) }));
vi.mock('@/core/days', () => {
  const localDay = (_member?: string, at = Date.now()) => new Date(at - 4 * 3_600_000).toISOString().slice(0, 10);
  return { localDay, addDays: (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10) };
});
const ports = vi.hoisted(() => ({ sent: [] as any[], resolved: [] as string[], whose: [] as string[] }));
vi.mock('./ports', () => ({
  sendInviteNotice: async (n: unknown) => void ports.sent.push(n),
  resolveInviteNotice: async (id: string, whose = 'me') => void (ports.resolved.push(id), ports.whose.push(whose)),
}));

const NOON = Date.UTC(2026, 11, 25, 12);
const DAY = 86_400_000;
const [lists, , , dip] = FEATURES;
const all = new Set(Array.from({ length: 9 }, (_, i) => `f${i}`));
const view = (visible: Set<string> = all) => pinView(db.list(PINS) as any, world.me, world.me === 'a' ? 'b' : 'a', visible);
const as = (who: 'a' | 'b') => void (world.me = who);
const invite = () => db.get(INVITES, `a.${dip.id}`)?.data as any;

beforeEach(() => {
  reset(NOON);
  setPref(ANSWERS_PREF, {});
  ports.sent.length = 0;
  ports.resolved.length = 0;
  ports.whose.length = 0;
});

describe('pins', () => {
  const pin = async (...ids: string[]) => {
    for (const id of ids) {
      world.now += 1;
      await writePins(id, []);
    }
  };

  it('keeps the newest six and names the rest for tidying', async () => {
    await pin('f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6');
    expect(view().ids).toEqual(['f6', 'f5', 'f4', 'f3', 'f2', 'f1']);
    expect(view().extra).toEqual(['f0']);
    world.now += 1;
    await writePins('f7', ['f1', ...view().extra]);
    expect(view().ids).toEqual(['f7', 'f6', 'f5', 'f4', 'f3', 'f2']);
    expect(db.list(PINS)).toHaveLength(6);
  });

  it('finds our shelf, ordered by when the two pins met', async () => {
    await pin('f0', 'f1', 'f2');
    as('b');
    await pin('f1', 'f0', 'f5');
    expect(view().ours).toEqual(['f0', 'f1']);
    as('a');
    expect(view()).toMatchObject({ ours: ['f0', 'f1'], partner: ['f5', 'f0', 'f1'] });
    expect(view(new Set(['f1', 'f5']))).toMatchObject({ ids: ['f1'], ours: ['f1'], partner: ['f5', 'f1'] });
  });

  it('remembers only the largest our shelf', async () => {
    for (const n of [2, 1, 3, 0]) await noteOurShelf(n);
    expect(db.get(TALLY, 'raft')?.data).toEqual({ ourShelf: 3 });
  });
});

describe('private records', () => {
  it('records opens privately and counts them', async () => {
    await recordOpen('us-lists');
    world.now += 5000;
    await recordOpen('us-lists');
    const doc = db.get(OPENED, 'a.us-lists');
    expect(doc?.private).toBe(true);
    expect(doc?.data).toEqual({ featureId: 'us-lists', first: NOON, last: NOON + 5000, n: 2 });
  });

  it('lists recents newest first, and forgets on request', async () => {
    for (const id of ['f1', 'f2', 'f3']) {
      world.now += 10;
      await recordOpen(id);
    }
    const docs = db.list(OPENED) as any;
    expect(recentIds(docs, 0, all)).toEqual(['f3', 'f2', 'f1']);
    expect(recentIds(docs, NOON + 20, all)).toEqual(['f3']);
    expect(recentIds(docs, 0, new Set(['f1']))).toEqual(['f1']);
  });

  it('marks nothing new on day 0, and later arrivals with their time', async () => {
    await noteSeen(['x', 'y']);
    expect(db.get(ME, 'a')).toMatchObject({ private: true, data: { seen: { x: 0, y: 0 } } });
    world.now += DAY;
    await noteSeen(['x', 'y', 'z']);
    expect(db.get(ME, 'a')?.data.seen).toEqual({ x: 0, y: 0, z: NOON + DAY });
    const { rev } = db.get(ME, 'a')!;
    await noteSeen(['x', 'z']);
    expect(db.get(ME, 'a')?.rev).toBe(rev);
  });

  it('a second phone with an empty cache keeps what the server knows', async () => {
    beforeNextCas(() => void db.set(ME, 'a', { seen: { x: 0 }, straightIn: true }, { private: true }));
    await noteSeen(['x', 'z']);
    expect(db.get(ME, 'a')?.data).toEqual({ straightIn: true, seen: { x: 0, z: NOON } });
  });

  it('waits for signal before deciding it is the first run, and copes with settings saved first', async () => {
    world.online = false;
    await noteSeen(['x']);
    expect(db.get(ME, 'a')).toBeUndefined();
    world.online = true;
    await db.merge(ME, 'a', { straightIn: true }, { private: true });
    await noteSeen(['x']);
    expect(db.get(ME, 'a')?.data).toEqual({ straightIn: true, seen: { x: 0 } });
  });
});

describe('sending an invite', () => {
  it('writes the document and one notice that opens the sheet', async () => {
    expect(await sendInvite(dip, 'now')).toBe(true);
    expect(invite()).toMatchObject({ from: 'a', to: 'b', featureId: dip.id, when: 'now', state: 'open', n: 1, at: NOON });
    expect(ports.sent).toHaveLength(1);
    expect(ports.sent[0].link).toContain(`?sheet=${dip.id}&invite=a.${dip.id}`);
    expect(ports.sent[0].title.length).toBeLessThanOrEqual(60);
  });

  it('rests ten minutes per thing, and replaces an earlier answer', async () => {
    await sendInvite(dip, 'now');
    await db.merge(INVITES, `a.${dip.id}`, { state: 'later', answeredAt: NOON });
    world.now += REINVITE_MS - 1;
    expect(await sendInvite(dip, 'tonight')).toBe(false);
    world.now += 1;
    expect(await sendInvite(dip, 'tonight')).toBe(true);
    expect(invite()).toMatchObject({ n: 2, state: 'open', when: 'tonight' });
    expect(invite().answeredAt).toBeUndefined();
  });

  it('stops at five a day, however they are spread, and starts again tomorrow', async () => {
    const send = async (f = dip) => {
      world.now += REINVITE_MS;
      return sendInvite(f, 'whenever');
    };
    for (let i = 0; i < 3; i++) expect(await send()).toBe(true);
    for (let i = 0; i < 2; i++) expect(await send(make(`word-${i}`))).toBe(true);
    expect(await send()).toBe(false);
    expect(await send(lists)).toBe(false);
    world.now += DAY;
    expect(await send()).toBe(true);
    expect(invite().today).toBe(1);
  });

  it('needs a partner', async () => {
    world.solo = true;
    expect(await sendInvite(dip, 'now')).toBe(false);
    expect(db.list(INVITES)).toEqual([]);
  });

  // Bottle Post lints the finished words with both names known and refuses a line that breaks the voice.
  it('every line still speaks well once the names are in', () => {
    const issues = (['now', 'tonight', 'whenever'] as const).flatMap((when) =>
      Array.from({ length: 24 }, (_, n) => inviteNotice({ title: 'Kelp Ladder' }, { id: 'a.word-x', n, when }, 'Avery'))
        .flatMap(({ title, body }) => lintCopy({ title, body }, { nudge: true, names: ['Avery', 'Blake'] })));
    expect(issues).toEqual([]);
  });

  it('falls back to a short title when names are long', () => {
    const title = 'The Extraordinarily Long One';
    for (let n = 0; n < 40; n++) for (const when of ['now', 'tonight', 'whenever'] as const) {
      const notice = inviteNotice({ title }, { id: 'i', n, when }, 'Bartholomew-Maximilian of the Far Reef');
      expect(Array.from(notice.title).length).toBeLessThanOrEqual(60);
      expect(`${notice.title} ${notice.body}`).toContain(title);
      expect(`${notice.title}${notice.body}`).not.toMatch(/[{}\n]/);
    }
  });
});

describe('answering an invite', () => {
  beforeEach(async () => {
    await sendInvite(dip, 'now');
    as('b');
  });
  const answers = () => getPref<object>(ANSWERS_PREF, {});

  it('joins, clears the notice and counts it for the Raft', async () => {
    await answerInvite(invite(), 'joined');
    expect(invite()).toMatchObject({ state: 'joined', answeredAt: NOON });
    expect(ports.resolved).toEqual([dip.id]);
    expect(ports.whose).toEqual(['me']);
    expect(answers()).toEqual({});
    expect(db.get(TALLY, 'raft')?.data).toEqual({ invitesJoined: 1 });
  });

  it('joining lands on a fresher invite; "not now" does not', async () => {
    const old = invite();
    const resend = () => void db.merge(INVITES, old.id, { at: NOON + 9, n: 2 });
    beforeNextCas(resend);
    await answerInvite(old, 'later');
    expect(invite()).toMatchObject({ state: 'open', n: 2 });
    beforeNextCas(() => void db.merge(INVITES, old.id, { at: NOON + 20, n: 3 }));
    await answerInvite(old, 'joined');
    expect(invite()).toMatchObject({ state: 'joined', n: 3 });
  });

  it('keeps an offline answer, hides the banner at once and sends it later', async () => {
    world.online = false;
    const shown = invite();
    await answerInvite(shown, 'joined');
    expect(invite().state).toBe('open');
    expect(isShown(shown, 'b', answers() as any, '2026-12-25')).toBe(false);
    world.online = true;
    await flushAnswers();
    expect(invite().state).toBe('joined');
    expect(answers()).toEqual({});
  });

  it('drops an offline answer when a newer invite has replaced the old one', async () => {
    world.online = false;
    await answerInvite(invite(), 'joined');
    await db.merge(INVITES, `a.${dip.id}`, { at: NOON + 5, n: 2 });
    world.online = true;
    await flushAnswers();
    expect(invite().state).toBe('open');
    expect(answers()).toEqual({});
  });

  it('keeps an answer the server refused, and sends the others all the same', async () => {
    as('a');
    await sendInvite(lists, 'now');
    as('b');
    world.refuses = true;
    await answerInvite(invite(), 'later');
    await answerInvite(db.get(INVITES, `a.${lists.id}`)!.data as any, 'joined');
    expect(invite().state).toBe('open');
    expect(Object.keys(answers())).toHaveLength(2);
    world.refuses = false;
    await flushAnswers();
    expect(invite().state).toBe('later');
    expect(db.get(INVITES, `a.${lists.id}`)?.data.state).toBe('joined');
    expect(answers()).toEqual({});
  });

  it('crossed invites: joining settles my own, and the bottle it sent; "not now" settles neither', async () => {
    await sendInvite(dip, 'tonight');
    const mine = () => db.get(INVITES, `b.${dip.id}`)?.data.state;
    const theirs = invite();
    await answerInvite(theirs, 'later');
    expect(mine()).toBe('open');
    expect(ports.whose).toEqual(['me']);
    await db.merge(INVITES, theirs.id, { at: NOON + 5, state: 'open' });
    await answerInvite(invite(), 'joined');
    expect(mine()).toBe('joined');
    expect(ports.whose).toEqual(['me', 'both']);
  });

  it('is shown today and tomorrow, then quietly not at all', () => {
    const i = invite();
    expect(isShown(i, 'b', {}, '2026-12-25')).toBe(true);
    expect(isShown(i, 'b', {}, '2026-12-26')).toBe(true);
    expect(isShown(i, 'b', {}, '2026-12-27')).toBe(false);
    expect(isShown(i, 'a', {}, '2026-12-25')).toBe(false);
    expect(isShown({ ...i, state: 'later' }, 'b', {}, '2026-12-25')).toBe(false);
  });
});
