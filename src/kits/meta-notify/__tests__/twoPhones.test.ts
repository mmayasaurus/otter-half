// The kit end to end on the fake platform: two phones, one Raft (spec checklist 2 to 18 and 20).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COLL, CORE_INBOX, DEVICE_PREF } from '../config';
import { createKit } from '../kit';
import { FeedInputError, NotifyCopyError, NotifyInputError } from '../logic/validate';
import { createFakeRaft } from '../platform.fake';
import { ADA, BO, DAY, HOUR, MIN, news, NOON, note, pair, post, turn } from './fixtures';
import type { Pair } from './fixtures';

let live: Pair | null = null;
const open = async (opts: Parameters<typeof pair>[0] = {}): Promise<Pair> => (live = await pair(opts));
afterEach(() => {
  live?.stop();
  live = null;
  vi.restoreAllMocks();
});
const waiting = (k: Pair['a']) => k.inbox.snapshot().waiting;
const today = (k: Pair['a'], raft: Pair['raft']) => k.feed.range(raft.now() - DAY, raft.now() + 1);

describe('checklist 20, the whole evening', () => {
  it('a to f', async () => {
    const { raft, a, b, pa, pb } = await open();
    // (a) an actionable turn: toast, chip, stamp
    const id = await a.notify.send(turn());
    await raft.settle();
    expect(b.toasts.current()).toMatchObject({ title: 'Your move in Word Dive', noticeId: id });
    expect(waiting(b)).toHaveLength(1);
    expect(a.inbox.delivery(id)).toBe('on-raft');
    await raft.advance(2_000);
    expect(a.inbox.delivery(id)).toBe('on-their-device');
    await raft.advance(10_000);

    // (b) the app is in the background and offline there: three more collapse
    pb.setVisible(false);
    pb.setOnline(false);
    for (let i = 0; i < 3; i++) await a.notify.send(turn());
    await raft.advance(6_000);
    expect(a.inbox.delivery(id)).toBe('on-raft');

    // (c) a quiet hour, then back
    await b.inbox.setQuietTide(1);
    pb.setOnline(true);
    pb.setVisible(true);
    await raft.advance(3_000);
    expect(b.toasts.current()).toBeNull();
    expect(waiting(b)).toHaveLength(1);
    expect(waiting(b)[0]).toMatchObject({ id, count: 4, displayTitle: '4 moves in Word Dive' });
    expect(raft.documents(CORE_INBOX)).toHaveLength(1);
    expect(a.inbox.delivery(id)).toBe('on-their-device');
    await b.inbox.setQuietTide(null);
    await raft.advance(MIN);

    // (d) Bo takes the turn
    await b.notify.resolve('m1');
    await b.notify.send(turn());
    await raft.settle();
    expect(waiting(b)).toHaveLength(0);
    expect(a.toasts.current()?.title).toBe('Your move in Word Dive');

    // (e) both report the same finished match; Ada reacts
    await Promise.all([a, b].map((k) => k.feed.post(post({ dedupeKey: 'dive', sourceId: 'm1' }))));
    const [mine, theirs] = [await today(a, raft), await today(b, raft)];
    expect(mine).toHaveLength(1);
    expect(theirs).toEqual(mine);
    expect(mine[0]).toMatchObject({ count: 1, displayLine: 'We finished a round of Word Dive.' });
    await a.feed.react(mine[0]!.id, 'heart');
    expect((await today(b, raft))[0]!.reactions).toEqual({ [ADA.id]: 'heart' });
    const told = b.inbox.snapshot().items.filter((n) => n.kind === 'wake.react');
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({ displayTitle: 'Ada left a reaction on the Wake', link: `/wake?at=${mine[0]!.id}` });

    // (f) a note from a boat
    pa.setOnline(false);
    const late = await a.notify.send(note());
    expect(a.inbox.delivery(late)).toBe('sending');
    expect(b.inbox.find(late)).toBeUndefined();
    pa.setOnline(true);
    await raft.advance(2_000);
    expect(b.inbox.find(late)?.title).toBe('Ada tucked a note in a bottle');
    expect(a.inbox.delivery(late)).toBe('on-their-device');
  });
});

describe('a glance covers what was there, not what is about to land', () => {
  it('a bottle sent the moment I leave the inbox still toasts and is new', async () => {
    const { raft, a, b } = await open();
    await a.notify.send(note({ tag: 'old' }));
    await raft.advance(10_000);
    await b.inbox.markAllRead();
    expect(b.inbox.snapshot().unread).toBe(0);
    raft.setNow(raft.now() - 400); // Ada's clock reads a little behind Bo's
    await a.notify.send(turn());
    await raft.settle();
    expect(b.toasts.current()?.title).toBe('Your move in Word Dive');
    expect(b.inbox.snapshot().unread).toBe(1);
  });
  it('a bottle from a phone whose clock runs an hour ahead does not swallow the next ones', async () => {
    const { raft, a, b } = await open();
    const today = raft.now();
    raft.setNow(today + 3_600_000);
    await a.notify.send(note({ tag: 'early' }));
    raft.setNow(today);
    await raft.settle();
    await b.inbox.markAllRead();
    await raft.advance(10_000);
    await a.notify.send(turn());
    await raft.settle();
    expect(b.inbox.snapshot().unread).toBe(1);
  });
  it('a note written at sea is new when it lands, though I looked round in between', async () => {
    const { raft, a, b } = await open();
    raft.a.setOnline(false);
    await a.notify.send(note({ tag: 'sea' }));
    await raft.advance(60_000);
    await b.inbox.markAllRead();
    raft.a.setOnline(true);
    await raft.settle();
    expect(b.inbox.snapshot().unread).toBe(1);
  });
  it('news that lands while the cork goes in stays for the next bottle', async () => {
    const { raft, a, b } = await open();
    await a.notify.send(news());
    await raft.advance(10_000);
    await b.inbox.cork();
    expect(b.inbox.snapshot().bottle).toEqual([]);
    raft.setNow(raft.now() - 400);
    await a.notify.send(news({ tag: 'later', title: 'The lanterns are lit in the Cove' }));
    await raft.settle();
    expect(b.inbox.snapshot().bottle.map((n) => n.tag)).toEqual(['later']);
  });
});

describe('sending and resolving', () => {
  it('five of the same tag are one document with the newest words', async () => {
    const { raft, a, b } = await open();
    await Promise.all([1, 2, 3, 4, 5].map((i) => a.notify.send(turn({ titleMany: undefined, title: `Your move, round ${i}`, body: `Round ${i}` }))));
    expect(raft.documents(CORE_INBOX)).toHaveLength(1);
    expect(raft.documents(COLL.notices)).toHaveLength(1);
    expect(waiting(b)).toEqual([expect.objectContaining({ count: 5, displayTitle: 'Your move, round 5', body: 'Round 5' })]);
  });
  it('untagged ones collapse within two minutes only', async () => {
    const { raft, a, b } = await open();
    await a.notify.send(note());
    await raft.advance(119_000);
    await a.notify.send(note());
    expect(b.inbox.snapshot().items.map((n) => n.count)).toEqual([2]);
    await raft.advance(121_000);
    await a.notify.send(note());
    expect(b.inbox.snapshot().items.map((n) => n.count)).toEqual([1, 2]);
  });
  it('a resolve reaches my other device, takes the toast down, and the tag starts again at 1', async () => {
    const { raft, a, b, pb } = await open();
    const tablet = createKit(raft.secondDevice(pb), { strict: () => true });
    tablet.toasts.attach();
    const stop = tablet.runtime.start();
    await raft.advance(2_000);
    await a.notify.send(turn());
    await a.notify.send(turn());
    await raft.settle();
    expect(tablet.toasts.current()).not.toBeNull();
    await b.notify.resolve('m1');
    await raft.settle();
    expect(waiting(tablet)).toHaveLength(0);
    expect(tablet.toasts.current()).toBeNull();
    await a.notify.send(turn());
    expect(waiting(b)[0]?.count).toBe(1);
    stop();
  });
  it('a resolve that came first wins over a notice that was already on its way', async () => {
    const { raft, a, b, pa } = await open();
    pa.setOnline(false);
    await a.notify.send(turn());
    await raft.advance(1_000);
    await b.notify.resolve('m1');
    pa.setOnline(true);
    await raft.advance(1_000);
    expect(b.toasts.current()).toBeNull();
    expect(waiting(b)).toHaveLength(0);
    expect(b.inbox.snapshot().items[0]?.resolvedAt).toBeDefined();
    await a.notify.send(turn());
    expect(waiting(b)).toHaveLength(1);
  });
  it('resolve for the partner, for both, and undo of "set adrift"', async () => {
    const { a, b } = await open();
    const id = await a.notify.send(turn());
    await a.notify.resolve('m1', { for: 'partner' });
    expect(waiting(b)).toHaveLength(0);
    await b.inbox.unresolve(id);
    expect(waiting(b)).toHaveLength(1);
    await b.notify.resolve(id);
    expect(waiting(b)).toHaveLength(0);
  });
  it('news for both is one line each, however many phones notice it', async () => {
    const { raft, a, b } = await open();
    await a.notify.send(news());
    await b.notify.send(news());
    expect(raft.documents(CORE_INBOX)).toHaveLength(2);
    expect(a.inbox.snapshot().bottle).toEqual([expect.objectContaining({ count: 1 })]);
    expect(b.toasts.current()).toBeNull();
    expect(b.inbox.snapshot().unread).toBe(0);
  });
  it('refuses wrong calls and guilt here, and softens guilt in production', async () => {
    const { a } = await open();
    await expect(a.notify.send(turn({ to: 'stranger' }))).rejects.toThrow(NotifyInputError);
    await expect(a.notify.send(turn({ to: ADA.id, cls: 'partner' }))).rejects.toThrow(NotifyInputError);
    await expect(a.notify.send(turn({ title: 'Your otter misses you' }))).rejects.toThrow(NotifyCopyError);
    await expect(a.notify.send(turn())).resolves.not.toBe('');
    live!.stop();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const prod = await open({ strict: false });
    await prod.a.notify.send(turn({ title: 'Your otter misses you' }));
    expect(waiting(prod.b)[0]?.displayTitle).toBe("Something's ready on the Raft");
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it('a solo float: partner things go nowhere, my own things work', async () => {
    const raft = createFakeRaft({ members: [ADA], startAt: NOON });
    const kit = createKit(raft.a, { strict: () => true });
    expect(await kit.notify.send(note())).toBe('');
    await kit.notify.send(news());
    expect(kit.inbox.snapshot().bottle).toHaveLength(1);
    await kit.feed.post(post({ actors: [ADA.id] }));
    const [moment] = await kit.feed.range(NOON - 1, NOON + 1);
    await kit.feed.react(moment!.id, 'wow');
    expect((await kit.feed.range(NOON - 1, NOON + 1))[0]?.reactions).toEqual({ [ADA.id]: 'wow' });
  });
});

describe('one store of record', () => {
  it('a section 11 item shows in the kit, and waits or resolves like any other', async () => {
    const { raft, b, pa } = await open();
    await pa.sendItem('partner', { feature: 'us-lists', title: 'Two things on the list', link: '/f/us-lists', kind: 'nudge', key: 'list' });
    await raft.settle();
    const [n] = b.inbox.snapshot().items;
    expect(n).toMatchObject({ displayTitle: 'Two things on the list', count: 1 });
    expect(b.toasts.current()?.title).toBe('Two things on the list');
    await b.notify.resolve(n!.id);
    expect(b.inbox.snapshot().items[0]?.resolvedAt).toBeDefined();
  });
  it('a section 11 moment can be reacted to', async () => {
    const { raft, a, b, pa } = await open();
    await pa.postActivity({ feature: 'us-lists', text: 'ticked the last thing off a list' });
    const [m] = await today(b, raft);
    expect(m!.displayLine).toBe('Ada ticked the last thing off a list.');
    await b.feed.react(m!.id, 'proud');
    expect((await today(a, raft))[0]!.reactions).toEqual({ [BO.id]: 'proud' });
  });
});

describe('privacy', () => {
  it('nothing the partner can read tells a quiet tide, a look, a tuck or a cork from an ordinary evening', async () => {
    const evening = async (quiet: boolean): Promise<string> => {
      const { raft, a, b, stop } = await pair();
      if (quiet) await b.inbox.setQuietTide(4);
      const id = await a.notify.send(turn());
      await raft.advance(10_000);
      expect(b.toasts.waiting()).toEqual([]);
      expect(a.inbox.delivery(id)).toBe('on-their-device');
      if (quiet) {
        await b.inbox.read([b.inbox.find(id)!]);
        await b.inbox.setPrefs({ discreet: true, classes: { partner: false, turn: false, app: false } });
      }
      stop();
      return raft.sharedJson();
    };
    expect(await evening(true)).toBe(await evening(false));
  });
  it('marks, prefs and corks live in private documents; delivery marks hold no clock reading', async () => {
    const { raft, a, b } = await open();
    const id = await a.notify.send(note());
    const sentAt = b.inbox.find(id)!.at;
    await raft.advance(5 * MIN);
    await b.inbox.hide(id);
    await b.inbox.setPrefs({ discreet: true });
    for (const coll of [COLL.state, COLL.prefs]) {
      expect(raft.documents(coll).length).toBeGreaterThan(0);
      for (const doc of raft.documents(coll)) expect(doc.owner).toBe(doc.id);
    }
    expect(raft.documents(COLL.acks).find((d) => d.id === BO.id)?.data).toEqual({ v: 1, got: { [id]: sentAt }, tz: 'UTC' });
    expect(a.notify).not.toHaveProperty('schedule');
  });
  it('a sealed gift is sealed on the toast, whoever looks', async () => {
    const { raft, a, b } = await open();
    await a.notify.send(note({ kind: 'gift.arrived', title: 'Ada left you a striped scarf', body: 'It is warm', actionable: true }));
    await raft.settle();
    const toast = b.toasts.current()!;
    expect(toast.sealed).toBe(true);
    expect(JSON.stringify(toast)).not.toMatch(/scarf|warm|Ada/);
    expect(b.platform.me()?.id).toBe(BO.id);
    await b.inbox.setPrefs({ discreet: true });
    await raft.advance(10_000);
    await a.notify.send(note());
    await raft.settle();
    expect(b.toasts.current()?.sealed).toBe(true);
    expect((b.platform as Pair['pb']).cues).toEqual(['sealed', 'sealed']);
  });
});

describe('my settings are mine, whoever was there first', () => {
  const quiet = { classes: { partner: false, turn: true, app: false } };
  const theirs = (raft: Pair['raft'], data: object) => raft.a.set(COLL.prefs, BO.id, { v: 1, updatedAt: 9e15, ...data }, { private: true });

  it('a private document of the partner under my id does not stop me from saving', async () => {
    const { raft, b, pb } = await open();
    await theirs(raft, {});
    await b.inbox.setPrefs(quiet);
    await b.inbox.setPrefs({ discreet: true });
    await raft.settle();
    expect(b.inbox.prefs()).toMatchObject({ ...quiet, discreet: true });
    expect(pb.refused).toEqual([]); // the app would show each of these as "that did not save"
    const mine = raft.documents(COLL.prefs).filter((d) => d.owner === BO.id);
    expect(mine).toHaveLength(1);
    expect(mine[0]!.id).toMatch(new RegExp(`^${BO.id}\\.`));
  });
  it('a shared one is not taken for mine, nor filled with what I chose', async () => {
    const { raft, b } = await open();
    await raft.a.set(COLL.prefs, BO.id, { v: 1, updatedAt: 9e15, ...quiet, discreet: true });
    await raft.settle();
    expect(b.inbox.prefs()).toMatchObject({ classes: { partner: true }, discreet: false });
    await b.inbox.setPrefs({ digestTime: '07:15' });
    expect(b.inbox.prefs()).toMatchObject({ digestTime: '07:15', classes: { partner: true } });
    expect(raft.sharedJson()).not.toContain('07:15');
  });
  it('saved at sea, it is still there after landing', async () => {
    const { raft, b, pb } = await open();
    await theirs(raft, {});
    pb.setOnline(false);
    await b.inbox.setPrefs(quiet);
    expect(b.inbox.prefs()).toMatchObject(quiet);
    pb.setOnline(true);
    await raft.settle();
    expect(b.inbox.prefs()).toMatchObject(quiet);
    expect(pb.refused).toEqual([]);
  });
  it('settings from before keep their document, and two quick changes make one', async () => {
    const { raft, a, b } = await open();
    await raft.a.merge(COLL.prefs, ADA.id, { v: 1, updatedAt: 1, ...quiet }, { private: true });
    await a.inbox.setPrefs({ discreet: true });
    expect(a.inbox.prefs()).toMatchObject({ ...quiet, discreet: true });
    await Promise.all([b.inbox.setPrefs(quiet), b.inbox.setPrefs({ discreet: true })]);
    expect(b.inbox.prefs()).toMatchObject({ ...quiet, discreet: true });
    expect(raft.documents(COLL.prefs).map((d) => d.id).sort()).toEqual([ADA.id, BO.id]);
  });
});

describe('a group of modules that is switched off', () => {
  it('brings no toast; everything else does, and the bottle still lands', async () => {
    const { raft, a, b } = await open();
    await b.inbox.setPrefs({ muted: { 'rpg-': ['turn'] } });
    await b.inbox.setPrefs({ muted: { 'party-': ['partner'] } }); // another group is left as it is
    expect(b.inbox.prefs().muted).toEqual({ 'rpg-': ['turn'], 'party-': ['partner'] });
    const id = await a.notify.send(turn({ moduleId: 'rpg-battle', tag: 'r1' }));
    await raft.settle();
    expect(b.toasts.current()).toBeNull();
    expect(b.inbox.find(id)).toBeDefined();
    await a.notify.send(turn());
    await raft.settle();
    expect(b.toasts.current()?.title).toBe('Your move in Word Dive');
    expect(raft.sharedJson()).not.toContain('muted');
  });
  it('a toast that waits is dropped when its group is switched off meanwhile', async () => {
    const { raft, a, b } = await open();
    const release = b.notify.holdToasts('test');
    await a.notify.send(turn({ moduleId: 'rpg-battle' }));
    await raft.settle();
    await b.inbox.setPrefs({ muted: { 'rpg-': ['turn'] } });
    release();
    await raft.settle();
    expect(b.toasts.current()).toBeNull();
  });
});

describe('words the couple typed', () => {
  it('the name of the Raft and quoted words never sink a line; what we write around them is still checked', async () => {
    const { raft, a, b } = await open({ raftName: 'Mr and Mrs Otter' });
    await a.feed.post(post({ line: 'We tied the Raft. Aboard Mr and Mrs Otter: Ada and Bo.', lineMany: undefined }));
    await a.feed.post(post({ line: 'We finished LAST CHANCE PACKING', lineMany: undefined, quoted: ['LAST CHANCE PACKING'] }));
    expect((await today(b, raft)).map((m) => m.displayLine).sort()).toEqual([
      'We finished LAST CHANCE PACKING.', 'We tied the Raft. Aboard Mr and Mrs Otter: Ada and Bo.',
    ]);
    expect(raft.sharedJson()).not.toContain('quoted');
    await expect(a.feed.post(post({ line: 'We finished LAST CHANCE PACKING', lineMany: undefined }))).rejects.toThrow(FeedInputError);
    await expect(a.feed.post(post({ line: 'Last chance: LOVE BOAT', lineMany: undefined, quoted: ['LOVE BOAT'] }))).rejects.toThrow(/countdown/);
    await expect(a.feed.post(post({ quoted: ['a1', 'a2', 'a3', 'a4', 'a5'] }))).rejects.toThrow(/quoted/);

    await a.notify.send(note({ title: 'Ada ticked the last of OUR HOUSE', quoted: ['OUR HOUSE'] }));
    await expect(a.notify.send(note({ title: 'Ada ticked the last of OUR HOUSE' }))).rejects.toThrow(NotifyCopyError);
    expect(raft.sharedJson()).not.toContain('quoted');
  });
});

describe('the bottle, quiet tide and the daily toast', () => {
  it('cork empties it; a retired line leaves by itself', async () => {
    const { raft, a, b } = await open();
    await a.notify.send(news());
    await a.notify.send(news({ tag: 'voyage', title: 'Back from the Tall Green' }));
    expect(b.inbox.snapshot().bottle).toHaveLength(2);
    await b.notify.resolve('voyage');
    expect(b.inbox.snapshot().bottle).toHaveLength(1);
    await raft.advance(1_000);
    await b.inbox.cork();
    expect(b.inbox.snapshot().bottle).toHaveLength(0);
    expect(b.inbox.snapshot().items).toHaveLength(2);
  });
  it('after a quiet tide there is one line for all of it', async () => {
    const { raft, a, b } = await open();
    await b.inbox.setQuietTide(1);
    await a.notify.send(turn());
    await a.notify.send(note());
    await raft.advance(HOUR - 1_000);
    expect(b.toasts.current()).toBeNull();
    await raft.advance(1_500);
    expect(b.toasts.current()).toMatchObject({ title: 'While the tide was quiet, 2 bottles washed up', link: '/inbox' });
    await raft.advance(MIN);
    expect(b.toasts.current()).toBeNull();
    expect(b.inbox.state().quietFrom).toBeUndefined();
  });
  it('the chosen time brings one toast a day, and only with something in the bottle', async () => {
    const { raft, a, b } = await open();
    await b.inbox.setPrefs({ digestTime: '18:30', classes: { partner: true, turn: true, app: true } });
    await raft.advance(6.5 * HOUR + 2_000);
    expect(b.toasts.current()).toBeNull();
    await a.notify.send(news());
    await raft.advance(DAY - 10_000);
    expect(b.toasts.current()).toBeNull();
    await raft.advance(9_000);
    expect(b.toasts.current()?.title).toBe("Today's bottle washed up");
  });
});

describe('toasts and routing', () => {
  it('holds, then lets fresh ones through', async () => {
    const { raft, a, b } = await open();
    const release = b.notify.holdToasts('breathing');
    await a.notify.send(turn());
    await raft.advance(MIN);
    expect(b.toasts.current()).toBeNull();
    release();
    expect(b.toasts.current()?.title).toBe('Your move in Word Dive');
  });
  it('chimes at most once in three seconds, with a light buzz of its own', async () => {
    const { raft, a, pb } = await open();
    await a.notify.send(turn());
    await raft.advance(1_000);
    await a.notify.send(turn());
    await raft.settle();
    expect(pb.cues).toEqual(['toast']);
  });
  it('reads a bottle for the screen I am on', async () => {
    const { raft, a, b, pb } = await open();
    pb.go('/f/word-dive/m1');
    b.runtime.onLocation();
    const id = await a.notify.send(turn());
    await raft.settle();
    expect(b.toasts.current()).toBeNull();
    expect(b.inbox.find(id)?.readAt).toBeDefined();
    expect(waiting(b)).toHaveLength(1);
    expect(b.inbox.snapshot().unread).toBe(0);
  });

  const launch = async (age: number, opts: { push?: boolean; path?: (id: string) => string } = {}) => {
    const raft = createFakeRaft({ members: [ADA, BO], startAt: NOON });
    const a = createKit(raft.a, { strict: () => true });
    const id = await a.notify.send(note());
    await raft.advance(age);
    if (opts.path) raft.b.go(opts.path(id));
    raft.b.visited.length = 0;
    const b = createKit(raft.b, { strict: () => true });
    b.runtime.setPushActive(() => opts.push === true);
    b.toasts.attach();
    const stop = b.runtime.start();
    await raft.advance(1_000);
    return { raft, id, a, b, stop, went: raft.b.visited };
  };
  it('?n= lands on the link at any age', async () => {
    const { b, id, went, stop } = await launch(10 * DAY, { path: (n) => `/?n=${n}` });
    expect(went).toEqual(['/', '/f/us-notes']);
    expect(b.inbox.find(id)?.readAt).toBeDefined();
    stop();
  });
  it('?n= of a bottle that never comes ends in Bottle Post', async () => {
    const { raft, went, stop } = await launch(0, { path: () => '/?n=nowhere' });
    await raft.advance(3_000);
    expect(went).toEqual(['/', '/inbox']);
    stop();
  });
  it('a 30 s old bottle moves a cold start only with push on; otherwise it is one toast; 90 s is neither', async () => {
    const push = await launch(30_000, { push: true });
    expect(push.went).toEqual(['/f/us-notes']);
    push.stop();
    const plain = await launch(30_000);
    expect([plain.went, plain.b.toasts.current()?.title]).toEqual([[], 'Ada tucked a note in a bottle']);
    plain.stop();
    const old = await launch(90_000, { push: true });
    expect([old.went, old.b.toasts.current()]).toEqual([[], null]);
    old.stop();
  });
  it('coming back after a while brings one toast for what landed, a short look away changes nothing', async () => {
    const { raft, a, b, pb } = await open();
    pb.setVisible(false);
    await a.notify.send(note());
    await a.notify.send(turn());
    await raft.advance(20_000);
    expect(b.toasts.current()).toBeNull();
    pb.setVisible(true);
    await raft.advance(1_000);
    expect(b.toasts.current()).not.toBeNull();
    expect(b.toasts.waiting()).toHaveLength(0);
    await raft.advance(10_000);
    pb.setVisible(false);
    await a.notify.send(turn({ tag: 'm2' }));
    await raft.advance(2_000);
    pb.setVisible(true);
    await raft.advance(1_000);
    expect(b.toasts.current()?.title).toBe('Your move in Word Dive');
  });
});

describe('the Wake', () => {
  it('two rounds are one line; other days and keys are their own', async () => {
    const { raft, a, b } = await open();
    await a.feed.post(post({ dedupeKey: 'dive', sourceId: 'm1' }));
    await raft.advance(MIN);
    await b.feed.post(post({ dedupeKey: 'dive', sourceId: 'm2' }));
    expect((await today(a, raft)).map((i) => i.displayLine)).toEqual(['We finished 2 rounds of Word Dive.']);
    await raft.advance(DAY);
    await a.feed.post(post({ dedupeKey: 'dive', sourceId: 'm3' }));
    expect(await a.feed.range(NOON - DAY, raft.now() + 1)).toHaveLength(2);
  });
  it('both phones agree on the Raft day, in different zones', async () => {
    const { raft, a, b } = await open({ startAt: Date.UTC(2026, 5, 10, 5), tz: { [ADA.id]: 'UTC', [BO.id]: 'America/Los_Angeles' } });
    expect(b.inbox.raftDay(raft.now())).toBe(a.inbox.raftDay(raft.now()));
    await a.feed.post(post({ dedupeKey: 'dive', sourceId: 'm1' }));
    await b.feed.post(post({ dedupeKey: 'dive', sourceId: 'm2' }));
    expect((await today(a, raft)).map((i) => i.count)).toEqual([2]);
  });
  it('six small moments a module; merges and milestones still land', async () => {
    const { raft, a } = await open();
    for (let i = 0; i < 8; i++) await a.feed.post(post({ dedupeKey: `k${i}` }));
    expect(await today(a, raft)).toHaveLength(6);
    await a.feed.post(post({ dedupeKey: 'k1' }));
    await a.feed.post(post({ line: 'We reached Bond level 7', lineMany: undefined, weight: 3 }));
    const items = await today(a, raft);
    expect(items).toHaveLength(7);
    expect(items.find((i) => i.dedupeKey === 'k1')?.count).toBe(2);
  });
  it('gates and silences', async () => {
    const { raft, a, stop } = await open();
    await a.feed.post(post({ moduleId: 'us-raft-check' }));
    await a.feed.post(post({ kind: 'repair.done' }));
    await a.feed.post(post({ share: { topic: 'mood', summaryLine: '{actors} checked in' } }));
    expect(raft.sharedJson()).not.toContain('core.activity');
    a.wake.setShareResolver(() => 'summary');
    await a.feed.post(post({ share: { topic: 'mood', summaryLine: '{actors} checked in' } }));
    expect((await today(a, raft))[0]).toMatchObject({ displayLine: 'We checked in.', gated: true });
    await expect(a.feed.post(post({ line: '' }))).rejects.toThrow(FeedInputError);
    stop();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const prod = await open({ strict: false });
    await prod.a.feed.post(post({ line: '' }));
    expect(await today(prod.a, prod.raft)).toHaveLength(0);
  });
  it('a level lowered during the day takes the fuller words and the link with it', async () => {
    const { raft, a, b } = await open();
    const goal = post({ actors: [ADA.id], dedupeKey: 'goal', link: '/f/pet-goals/1', share: { topic: 'goals', summaryLine: '{actors} looked after themselves' } });
    a.wake.setShareResolver(() => 'full');
    await a.feed.post({ ...goal, sourceId: '1' });
    expect((await today(b, raft))[0]).toMatchObject({ displayLine: 'Ada finished a round of Word Dive.', link: '/f/pet-goals/1', gated: true });
    a.wake.setShareResolver(() => 'summary');
    await a.feed.post({ ...goal, sourceId: '2' });
    const [item] = await today(b, raft);
    expect(item).toMatchObject({ displayLine: 'Ada looked after themselves.', count: 2, gated: true });
    expect(item!.link).toBeUndefined();
    await a.feed.post(post({ dedupeKey: 'open' }));
    expect((await today(b, raft)).find((i) => i.dedupeKey === 'open')).not.toHaveProperty('gated');
  });
  it('reactions: one each, off again, one bottle for many, totals for the Raft', async () => {
    const { raft, a, b } = await open();
    await a.feed.post(post({ dedupeKey: 'x', weight: 2 }));
    await a.feed.post(post({ dedupeKey: 'y' }));
    const [y, x] = (await today(b, raft)).sort((p, q) => (p.dedupeKey! < q.dedupeKey! ? 1 : -1));
    await b.feed.react(x!.id, 'heart');
    await b.feed.react(x!.id, 'hug');
    await b.feed.react(y!.id, 'wow');
    await b.feed.react(y!.id, null);
    await b.feed.react('no-such-moment', 'wow');
    expect((await today(a, raft)).map((i) => i.reactions)).toEqual(expect.arrayContaining([{ [BO.id]: 'hug' }, {}]));
    const told = a.inbox.snapshot().items;
    expect(told.map((n) => n.displayTitle)).toEqual(['Bo left 2 reactions on the Wake']);
    expect(a.wake.totals()).toEqual({ moments: 1, reactions: 2 });
  });
});

describe('the daily tidy', () => {
  it('lets a season-old moment settle, item and document, once a day', async () => {
    const { raft, a, b, stop } = await open();
    await a.feed.post(post({ dedupeKey: 'old' }));
    await a.feed.post(post({ line: 'We reached Bond level 7', lineMany: undefined, weight: 3 }));
    await a.notify.send(note());
    stop();
    raft.setNow(NOON + 100 * DAY);
    await b.runtime.tidy();
    expect((await a.feed.range(NOON - DAY, raft.now())).map((i) => i.weight)).toEqual([3]);
    expect(raft.documents(COLL.moments)).toHaveLength(1);
    expect(raft.documents(CORE_INBOX)).toHaveLength(0);
    expect(raft.documents(COLL.notices)).toHaveLength(0);
    expect(b.platform.getPref(DEVICE_PREF.lastPruneDay, '')).toBe('2026-09-18');
  });
});

describe('a toast that had to wait answers to the settings of the moment it shows', () => {
  const three = async (a: Pair['a']): Promise<void> => {
    for (const tag of ['n1', 'n2', 'n3']) await a.notify.send(note({ tag }));
  };
  it('a quiet tide clears the one on screen and all that wait, and a hold lets nothing slip through', async () => {
    const { raft, a, b, pb } = await open();
    await three(a);
    await raft.settle();
    expect(b.toasts.current()).not.toBeNull();
    expect(b.toasts.waiting()).toHaveLength(2);
    await b.inbox.setQuietTide(1);
    await raft.settle();
    expect(b.toasts.current()).toBeNull();
    await raft.advance(20_000);
    expect(b.toasts.current()).toBeNull();
    expect(pb.cues).toHaveLength(1);
    expect(b.inbox.snapshot().unread).toBe(3);

    await b.inbox.setQuietTide(null);
    await raft.advance(MIN);
    const release = b.notify.holdToasts('breathing');
    await a.notify.send(turn());
    await raft.advance(1_000);
    await b.inbox.setQuietTide(1);
    release();
    await raft.advance(1_000);
    expect(b.toasts.current()).toBeNull();
    b.notify.toast({ title: 'Saved' }); // an answer to my own tap still shows
    expect(b.toasts.current()?.title).toBe('Saved');
  });
  it('a class switched off, queued and held', async () => {
    const { raft, a, b } = await open();
    await three(a);
    await a.notify.send(turn());
    await raft.settle();
    await b.inbox.setPrefs({ classes: { partner: false, turn: true, app: false } });
    await raft.advance(1_000);
    expect(b.toasts.current()?.title).toBe('Your move in Word Dive');
    await raft.advance(10_000);
    expect(b.toasts.current()).toBeNull();
    const release = b.notify.holdToasts('reveal');
    await a.notify.send(turn({ tag: 'm2' }));
    await raft.settle();
    await b.inbox.setPrefs({ classes: { partner: false, turn: false, app: false } });
    release();
    expect(b.toasts.current()).toBeNull();
  });
  it('"Keep it discreet" seals the one on screen, the next and a held one', async () => {
    const { raft, a, b } = await open();
    const plain = /Ada|note/;
    await three(a);
    await raft.settle();
    expect(b.toasts.current()?.title).toMatch(plain);
    await b.inbox.setPrefs({ discreet: true });
    await raft.settle();
    expect(b.toasts.current()).toMatchObject({ sealed: true });
    expect(JSON.stringify([b.toasts.current(), b.toasts.waiting()])).not.toMatch(/Ada|tucked/);
    await b.inbox.setPrefs({ discreet: false });
    await raft.advance(MIN);
    const release = b.notify.holdToasts('reveal');
    await a.notify.send(note({ tag: 'n4' }));
    await raft.settle();
    await b.inbox.setPrefs({ discreet: true });
    release();
    expect(b.toasts.current()).toMatchObject({ sealed: true });
    expect(b.toasts.current()?.from).toBeUndefined();
  });
  it('a summary counts what is still new, and goes when nothing is', async () => {
    const { raft, a, b } = await open();
    const crowd = async (run: string): Promise<() => void> => {
      const release = b.notify.holdToasts('reveal');
      for (let i = 0; i < 5; i++) await a.notify.send(note({ tag: `${run}${i}` }));
      await raft.settle();
      return release;
    };
    let release = await crowd('a');
    await b.inbox.markRead(b.inbox.snapshot().items[0]!.id);
    release();
    expect(b.toasts.current()?.title).toBe('4 bottles washed up');
    await b.inbox.markAllRead();
    await raft.settle();
    expect(b.toasts.current()).toBeNull();
    await raft.advance(1_000);
    release = await crowd('b');
    await b.inbox.markAllRead();
    release();
    await raft.advance(1_000);
    expect(b.toasts.current()).toBeNull();
  });
});

describe('setting adrift and tucking away', () => {
  it('several in a row share one Undo that shows at once and brings them all back', async () => {
    const { raft, a, b } = await open();
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) ids.push(await a.notify.send(turn({ tag: `m${i}` })));
    await raft.advance(1_000);
    for (const id of ids) {
      await b.inbox.adrift(id);
      b.undoToast('adrift', () => void b.inbox.unresolve(id));
    }
    expect(waiting(b)).toHaveLength(0);
    expect(b.toasts.current()?.title).toBe('4 set adrift');
    const { action, key } = b.toasts.current()!;
    b.toasts.dismiss(key);
    action!.run();
    await raft.settle();
    expect(waiting(b)).toHaveLength(4);
    b.undoToast('tucked', () => undefined);
    expect(b.toasts.current()?.title).toBe('Tucked away');
    b.undoToast('adrift', () => undefined);
    expect(b.toasts.current()?.title).toBe('2 bottles put aside');
  });
  it('a bottle brought back is not on the service\'s read list; one left adrift is, half a minute later', async () => {
    const { raft, a, b, pa } = await open();
    const readAt = (id: string) => raft.documents(CORE_INBOX).find((d) => d.id === id)?.data.readAt;
    const id = await a.notify.send(turn());
    await b.inbox.adrift(id);
    await b.inbox.unresolve(id);
    await raft.advance(MIN);
    expect(readAt(id)).toBeNull();
    // Sent straight through the services, a gift waits until it is read: Undo has to bring that back too.
    await pa.sendItem('partner', { feature: 'us-gifts', title: 'Something small', link: '/f/us-gifts', kind: 'gift', key: 'g' });
    const gift = waiting(b).find((n) => n.kind === 'gift.core')!;
    await b.inbox.adrift(gift.id);
    await b.inbox.unresolve(gift.id);
    expect(waiting(b)).toHaveLength(2);
    await b.inbox.adrift(id);
    expect(readAt(id)).toBeNull();
    await raft.advance(MIN);
    expect(readAt(id)).not.toBeNull();
  });
});

describe('being on a bottle\'s own screen reads it', () => {
  it('on a cold start and on the way back, however old it is', async () => {
    const raft = createFakeRaft({ members: [ADA, BO], startAt: NOON });
    const a = createKit(raft.a, { strict: () => true });
    await a.notify.send(note());
    await raft.advance(5 * MIN);
    raft.b.go('/f/us-notes');
    const b = createKit(raft.b, { strict: () => true });
    const stop = b.runtime.start();
    await raft.advance(1_000);
    expect(b.inbox.snapshot().unread).toBe(0);
    raft.b.setVisible(false);
    await a.notify.send(note({ tag: 'later' }));
    await raft.advance(5 * MIN);
    expect(b.inbox.snapshot().unread).toBe(1);
    raft.b.setVisible(true);
    await raft.advance(1_000);
    expect(b.inbox.snapshot().unread).toBe(0);
    stop();
  });
  it('a tapped notification finds its bottle also when that is the third of a pile, and when the inbox is slow to load', async () => {
    const raft = createFakeRaft({ members: [ADA, BO], startAt: NOON });
    const a = createKit(raft.a, { strict: () => true });
    let id = '';
    for (let i = 0; i < 3; i++) id = await a.notify.send(note());
    await raft.settle();
    const merged = createKit(raft.b, { strict: () => true });
    expect(merged.inbox.find(id)).toMatchObject({ count: 3 });

    raft.b.go(`/?n=${id}`);
    let loaded = false;
    const list = raft.b.list.bind(raft.b);
    const slow = {
      ...raft.b,
      list: ((coll: string) => (loaded ? list(coll) : [])) as typeof raft.b.list,
      load: () => new Promise<void>((resolve) => {
        raft.b.later(() => {
          loaded = true;
          resolve();
        }, 3_500);
      }),
    };
    const b = createKit(slow, { strict: () => true });
    const stop = b.runtime.start();
    await raft.advance(5_000);
    expect(raft.b.path()).toBe('/f/us-notes');
    stop();
  });
  it('an unknown ?n= still ends in Bottle Post when the toast host is mounted twice, and blocks nothing after', async () => {
    const raft = createFakeRaft({ members: [ADA, BO], startAt: NOON, path: '/?n=nowhere' });
    const a = createKit(raft.a, { strict: () => true });
    const b = createKit(raft.b, { strict: () => true });
    b.runtime.start()();
    const stop = b.runtime.start();
    await raft.advance(4_000);
    expect(raft.b.path()).toBe('/inbox');
    await a.notify.send(note());
    await raft.settle();
    raft.b.go('/f/us-notes');
    b.runtime.onLocation();
    await raft.settle();
    expect(b.inbox.snapshot().unread).toBe(0);
    stop();
  });
});

describe('written at sea', () => {
  it('a bottle older than the last one I looked at is new when it lands, stays new after a restart, and settles after a look', async () => {
    const { raft, a, b, pa, pb } = await open();
    pa.setOnline(false);
    const early = await a.notify.send(note({ tag: 'early' }));
    await raft.advance(5 * MIN);
    await b.notify.send({ ...turn(), to: BO.id, tag: 'own' });
    await raft.advance(MIN);
    await b.inbox.glance();
    expect(b.inbox.snapshot().unread).toBe(0);
    pa.setOnline(true);
    await raft.advance(5_000);
    expect(b.inbox.snapshot().unread).toBe(1);
    expect(b.inbox.find(early)?.readAt).toBeUndefined();
    live!.stop();
    const again = createKit(pb, { strict: () => true });
    const stop = again.runtime.start();
    await raft.advance(5_000);
    expect(again.inbox.snapshot().unread).toBe(1);
    await again.inbox.glance();
    await raft.advance(5_000);
    expect(again.inbox.snapshot().unread).toBe(0);
    expect(again.inbox.state().marks[early]?.u).toBeUndefined();
    stop();
  });
  it('and toasts when it is less than a minute old', async () => {
    const { raft, a, b, pa } = await open();
    pa.setOnline(false);
    await a.notify.send(note());
    await raft.advance(10_000);
    await b.notify.send({ ...turn(), to: BO.id, tag: 'own' });
    await raft.advance(10_000);
    await b.inbox.glance();
    pa.setOnline(true);
    await raft.advance(1_000);
    expect(b.toasts.current()?.title).toBe('Ada tucked a note in a bottle');
  });
});

describe('today\'s bottle after a look round', () => {
  it('keeps its lines until they are opened or corked; "Mark everything as seen" corks', async () => {
    const { raft, a, b } = await open();
    for (let i = 0; i < 7; i++) await a.notify.send(news({ tag: `n${i}` }));
    await raft.advance(1_000);
    await b.inbox.glance();
    const { bottle } = b.inbox.snapshot();
    expect(bottle).toHaveLength(7);
    b.runtime.open(bottle[0]!);
    await raft.advance(1_000);
    expect(b.inbox.snapshot().bottle).toHaveLength(6);
    await b.inbox.markAllRead();
    expect(b.inbox.snapshot().bottle).toHaveLength(0);
    expect(b.inbox.snapshot().items).toHaveLength(7);
  });
});

describe('the Raft totals', () => {
  it('on and off again is one reaction and one line for the partner', async () => {
    const { raft, a, b } = await open();
    await a.feed.post(post({ dedupeKey: 'x' }));
    const [m] = await today(a, raft);
    for (let i = 0; i < 5; i++) {
      await a.feed.react(m!.id, 'heart');
      await a.feed.react(m!.id, null);
    }
    await Promise.all([a.feed.react(m!.id, 'heart'), a.feed.react(m!.id, null), a.feed.react(m!.id, 'hug')]);
    expect((await today(b, raft))[0]!.reactions).toEqual({ [ADA.id]: 'hug' });
    expect(b.inbox.snapshot().items.map((n) => n.displayTitle)).toEqual(['Ada left a reaction on the Wake']);
    expect(b.wake.totals().reactions).toBe(1);
    await b.feed.react(m!.id, 'wow');
    expect(a.wake.totals().reactions).toBe(2);
  });
  it('a moment both phones report at sea counts once; a small one that grows into a highlight counts too', async () => {
    const { raft, a, b, pa, pb } = await open();
    const big = post({ dedupeKey: 'maze', sourceId: 's1', weight: 2 });
    pa.setOnline(false);
    pb.setOnline(false);
    await a.feed.post(big);
    await b.feed.post(big);
    pa.setOnline(true);
    pb.setOnline(true);
    await raft.settle();
    expect(await today(a, raft)).toHaveLength(1);
    expect(a.wake.totals().moments).toBe(1);
    await a.feed.post(post({ dedupeKey: 'dive', sourceId: 's2' }));
    expect(a.wake.totals().moments).toBe(1);
    await b.feed.post(post({ dedupeKey: 'dive', sourceId: 's3', weight: 2 }));
    expect(b.wake.totals().moments).toBe(2);
  });
  it('adds the counters of earlier builds', async () => {
    const { a, b, pa } = await open();
    await pa.merge(COLL.totals, 'raft', { moments: 3, reactions: 4 });
    await a.feed.post(post({ weight: 3 }));
    expect(b.wake.totals()).toEqual({ moments: 4, reactions: 4 });
  });
});
