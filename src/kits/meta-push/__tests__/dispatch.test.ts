// The whole pipeline on a manual clock: B is the recipient, in Lisbon, with the default quiet hours.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COLL, UNUSABLE_KEYS, isFreshForeground } from '../server';
import { HOUR, NOON, ORIGIN, subRow, world } from './serverWorld';

const at = (day: number, h: number, m = 0) => Date.UTC(2026, 11, day, h, m);
type World = ReturnType<typeof world>;
let w: World;
const start = async (now = NOON): Promise<World> => {
  w = world(now);
  await w.subs.put(subRow());
  await w.push.onSubscriptionsChanged('b');
  return w;
};
beforeEach(() => start());

describe('one bottle', () => {
  it('rings about two and a half seconds after it lands, with the badge', async () => {
    w.send('n1', { title: 'Alex left a note', body: 'See you at six' });
    expect(w.alarmAt()).toBe(NOON + 2_500);
    await w.pass(2_499);
    expect(w.sent).toHaveLength(0);
    await w.pass(1);
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0]!.payload).toEqual({ web_push: 8030, notification: { title: 'Alex left a note', body: 'See you at six', navigate: `${ORIGIN}/?n=n1`, tag: 'n1', lang: 'en' }, app_badge: 1 });
    expect(w.sent[0]!.opts).toMatchObject({ ttl: 86_400, urgency: 'high' });
    expect(w.verdicts()).toEqual(['note.new push-now ok 201']);
    expect(w.alarmAt()).toBeNull();
  });
  it('a burst of writes to one bottle is one push; a read mark or a late extra is not news', async () => {
    for (let i = 0; i < 5; i++) {
      w.send('n1', { title: `Note ${i}` });
      await w.pass(300);
    }
    await w.pass(HOUR);
    expect(w.titles()).toEqual(['Note 4']);
    w.write(COLL.extras, 'n1', w.docs.get(COLL.extras)!.get('n1'));
    w.write(COLL.inbox, 'n1', { ...(w.docs.get(COLL.inbox)!.get('n1') as object), readAt: w.clock.now });
    await w.pass(HOUR);
    expect(w.sent).toHaveLength(1);
    w.send('n1', { title: 'Something new' });
    await w.pass(HOUR);
    expect(w.titles()).toEqual(['Note 4', 'Something new']);
  });
  it('settled, deleted or read while it settles: nothing', async () => {
    w.send('n1');
    w.send('n2');
    w.send('n3');
    w.resolve('n1');
    w.write(COLL.inbox, 'n2', null);
    w.write(COLL.inbox, 'n3', { ...(w.docs.get(COLL.inbox)!.get('n3') as object), readAt: NOON });
    await w.pass(HOUR);
    expect(w.sent).toHaveLength(0);
    expect(w.verdicts()).toEqual([]);
  });
  it('never about my own action, and never about something a week old', async () => {
    w.send('n1', { from: 'b', cls: 'app' });
    w.send('n2', { at: NOON - 8 * 24 * HOUR });
    await w.pass(HOUR);
    expect(w.sent).toHaveLength(0);
  });
  it('works for a turn that was sent straight through the core service', async () => {
    w.write(COLL.inbox, 't1', { v: 1, to: 'b', from: 'a', feature: 'table-chess', kind: 'turn', title: 'Your turn', body: null, link: '/f/table-chess/m/1', key: null, at: NOON, readAt: null });
    await w.pass(3_000);
    expect(w.titles()).toEqual(['Your turn']);
    expect(w.store.member('b')).toMatchObject({ turn: 1, system: 1 });
  });
  it('a sealed one says nothing about itself, and a discreet member hears nothing about any', async () => {
    w.send('n1', { kind: 'gift.arrived', sealed: true, title: 'A bottle washed up' });
    await w.pass(3_000);
    w.prefs('b', { discreet: true });
    w.send('n2', { title: 'Alex wrote', body: 'secret' });
    await w.pass(3_000);
    expect(w.titles()).toEqual(['A sealed bottle 2', 'A sealed bottle 2']);
    expect(w.sent.every((s) => s.payload.notification.body === undefined)).toBe(true);
  });
});

describe('presence', () => {
  it('present with proof: the toast was enough', async () => {
    w.present.add('b');
    w.send('n1');
    w.write(COLL.acks, 'b', { v: 1, got: { n1: NOON } });
    await w.pass(HOUR);
    expect(w.sent).toHaveLength(0);
    expect(w.verdicts()).toEqual(['note.new toast present']);
  });
  it('present without proof: the phone is asleep, so it rings after the wait', async () => {
    w.present.add('b');
    w.send('n1');
    w.write(COLL.acks, 'b', { v: 1, got: { n1: NOON - 5 } }); // proof of an older send does not count
    await w.pass(14_499);
    expect(w.sent).toHaveLength(0);
    await w.pass(1);
    expect(w.titles()).toEqual(['Bottle n1']);
  });
  it('present, and the same bottle is sent again and again: an awake phone is never rung', async () => {
    w.present.add('b');
    // The phone answers in batches: at 1.5 s for the first two sends, and for the third a second and a half after it.
    w.send('n1', { title: 'one' });
    await w.pass(1_500);
    w.write(COLL.acks, 'b', { v: 1, got: { n1: NOON } });
    await w.pass(300);
    w.send('n1', { title: 'two' });
    await w.until(NOON + 13_500);
    w.send('n1', { title: 'three' });
    await w.pass(1_500); // past the first deadline of 14.5 s, before the answer
    w.write(COLL.acks, 'b', { v: 1, got: { n1: NOON + 13_500 } });
    await w.pass(HOUR);
    expect(w.sent).toHaveLength(0);
    expect(w.verdicts()).toEqual(['note.new toast present']);
  });
  it('a dead phone with a live socket rings within a minute, however often the bottle is sent again', async () => {
    w.present.add('b');
    for (let i = 0; i < 12; i++) {
      w.send('n1', { title: `Note ${i}` });
      await w.pass(5_000);
    }
    expect(w.sent.length).toBeGreaterThan(0);
    expect(w.sent[0]!.at - NOON).toBeLessThanOrEqual(46_000); // the cap, and the second the alarm may rest
  });
  it('a foreground flag goes stale after 45 seconds', () => {
    expect(isFreshForeground({ fg: true, fgAt: NOON - 45_000 }, NOON)).toBe(true);
    expect(isFreshForeground({ fg: true, fgAt: NOON - 45_001 }, NOON)).toBe(false);
    expect(isFreshForeground({ fg: false, fgAt: NOON }, NOON)).toBe(false);
    expect(isFreshForeground({}, NOON)).toBe(false);
  });
  it('opening the app empties what was held', async () => {
    await start(at(23, 23));
    w.send('n1');
    w.send('n2');
    await w.until(at(24, 7));
    w.push.onForeground('b', true);
    await w.until(at(24, 12));
    expect(w.sent).toHaveLength(0);
  });
});

describe('quiet times', () => {
  it('three in the night, one settled before morning: one morning tide of two', async () => {
    await start(at(23, 23, 15));
    w.send('n1');
    w.send('n2', { cls: 'turn' });
    w.send('n3');
    await w.until(at(24, 5));
    w.resolve('n3');
    await w.until(at(24, 7, 59));
    expect(w.sent).toHaveLength(0);
    await w.until(at(24, 12));
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0]).toMatchObject({ at: at(24, 8), payload: { notification: { title: 'The morning tide left 2 bottles', body: '1 from Alexandra, 1 ready to play.', navigate: `${ORIGIN}/inbox` }, app_badge: 2 } });
    expect(w.store.member('b')).toMatchObject({ turn: 1, system: 1 });
  });
  it('a single one left is pushed as itself', async () => {
    await start(at(23, 23, 15));
    w.send('n1');
    await w.until(at(24, 12));
    expect(w.titles()).toEqual(['Bottle n1']);
  });
  it('a quiet tide that ends at noon, and one that ends at night', async () => {
    w.prefs('b', { quietUntil: NOON + HOUR });
    w.send('n1');
    w.send('n2');
    await w.pass(2 * HOUR);
    expect(w.titles()).toEqual(['2 bottles washed up in the quiet']);

    await start(at(23, 21));
    w.prefs('b', { quietUntil: at(23, 23) });
    w.send('n1');
    w.send('n2');
    await w.until(at(24, 7));
    expect(w.sent).toHaveLength(0);
    await w.until(at(24, 9));
    expect(w.titles()).toEqual(['The morning tide left 2 bottles']);
  });
  it('nothing is held for more than a day and a half', async () => {
    w.prefs('b', { quietUntil: NOON + 40 * HOUR });
    w.send('n1');
    await w.pass(60 * HOUR);
    expect(w.sent).toHaveLength(0);
  });
});

describe('budgets', () => {
  it('turns: one now, the rest as one bundle three hours later', async () => {
    for (const id of ['t1', 't2', 't3']) {
      w.send(id, { cls: 'turn' });
      await w.pass(60_000);
    }
    expect(w.titles()).toEqual(['Bottle t1']);
    await w.pass(4 * HOUR);
    expect(w.titles()).toEqual(['Bottle t1', '2 things are ready on the Raft']);
    expect(w.sent[1]!.at - w.sent[0]!.at).toBe(3 * HOUR);
    expect(w.verdicts()).toEqual(['match.turn push-now ok 201', 'match.turn hold-until bundle', 'match.turn hold-until bundle', 'bundle.turn push-now ok 201']);
  });
  it('touches: two a day, and the day turns at four in the morning', async () => {
    w.prefs('b', { quietHours: { on: false, start: '21:30', end: '08:00' } });
    const chirp = async (id: string) => {
      w.send(id, { kind: 'touch.chirp', actionable: false });
      await w.pass(5_000);
    };
    for (const id of ['c1', 'c2', 'c3']) await chirp(id);
    expect(w.sent).toHaveLength(2);
    await w.until(at(24, 3, 58));
    await chirp('c4');
    expect(w.sent).toHaveLength(2);
    await w.until(at(24, 4, 1));
    await chirp('c5');
    expect(w.sent).toHaveLength(3);
    expect(w.store.member('b')).toMatchObject({ day: '2026-12-24', touch: 1 });
  });
});

describe('a bottle sent again while its first send still waits', () => {
  it('held as a turn, then sent as a note: rings now and not a second time', async () => {
    w.send('t1', { cls: 'turn' });
    await w.pass(60_000);
    w.send('t2', { cls: 'turn' });
    await w.pass(60_000);
    w.send('t2', { title: 'All done' });
    await w.pass(6 * HOUR);
    expect(w.titles()).toEqual(['Bottle t1', 'All done']);
  });
  it('sent again just before its release: the new send is decided, the old hold is not', async () => {
    w.send('t1', { cls: 'turn' });
    await w.pass(60_000);
    w.send('t2', { cls: 'turn' });
    await w.until(NOON + 2_500 + 3 * HOUR - 1_000);
    w.send('t2', { cls: 'turn', title: 'Newer' });
    await w.pass(8 * HOUR);
    expect(w.titles()).toEqual(['Bottle t1', 'Newer']);
  });
  it('sent again before a retry: the older words never replace the newer ones', async () => {
    w.answers.push({ status: 500 });
    w.send('n1', { title: 'Older' });
    await w.pass(10_000);
    w.send('n1', { title: 'Newer' });
    await w.pass(HOUR);
    expect(w.titles()).toEqual(['Older', 'Newer']);
  });
  it('sent again while the push service asks for patience: rings once afterwards, with the newer words', async () => {
    w.answers.push({ status: 429, retryAfterMs: 120_000 });
    w.send('n1', { title: 'Older' });
    await w.pass(10_000);
    w.send('n1', { title: 'Newer' });
    await w.pass(HOUR);
    expect(w.titles()).toEqual(['Older', 'Newer']);
    expect(w.sent[1]!.at - w.sent[0]!.at).toBe(120_000);
  });
});

describe('the push services', () => {
  it('both phones of a member ring; it counts once', async () => {
    await w.subs.put(subRow({ id: 's2', device_id: 'd2', endpoint: 'https://fcm.googleapis.com/two' }));
    w.answers.push({ status: 500 }, { status: 201 });
    w.send('t1', { cls: 'turn' });
    await w.pass(3_000);
    expect(new Set(w.sent.map((s) => s.sub))).toEqual(new Set(['s1', 's2']));
    await w.pass(2 * 60_000);
    expect(w.sent).toHaveLength(3);
    expect(w.store.member('b')).toMatchObject({ turn: 1, system: 1 });
  });
  it.each([404, 410])('%i: the row goes, and the next bottle has nowhere to ring', async (status) => {
    w.answers.push({ status });
    w.send('n1');
    await w.pass(3_000);
    expect(await w.subs.of('raft', 'b')).toEqual([]);
    w.send('n2');
    await w.pass(3_000);
    expect(w.verdicts()).toEqual([`note.new push-now ok ${status}`, 'note.new inbox-only no-push']);
  });
  it('413: without the body, then with a short title', async () => {
    w.answers.push({ status: 413 }, { status: 413 });
    w.send('n1', { title: 't'.repeat(60), body: 'some words' });
    await w.pass(3_000);
    expect(w.sent.map((s) => [s.payload.notification.title.length, s.payload.notification.body])).toEqual([[60, 'some words'], [60, undefined], [41, undefined]]);
    expect(w.verdicts()).toEqual(['note.new push-now ok 201']);
  });
  it('429: waits as long as it is told, then tries once more', async () => {
    w.answers.push({ status: 429, retryAfterMs: 120_000 }, { status: 429, retryAfterMs: 120_000 });
    w.send('t1', { cls: 'turn' });
    await w.pass(3_000);
    expect(await w.subs.byId('s1')).toMatchObject({ backoff_until: NOON + 2_500 + 120_000 });
    expect(w.store.member('b').turn).toBe(0);
    await w.pass(119_499);
    expect(w.sent).toHaveLength(1);
    await w.pass(HOUR);
    expect(w.sent).toHaveLength(2);
  });
  it('500: once more after a minute, counted when it lands', async () => {
    w.answers.push({ status: 500 });
    w.send('t1', { cls: 'turn' });
    await w.pass(3_000);
    expect(w.store.member('b')).toMatchObject({ turn: 0, lastTurnPushAt: null });
    await w.pass(HOUR);
    expect(w.sent.map((s) => s.at - NOON)).toEqual([2_500, 62_500]);
    expect(w.store.member('b')).toMatchObject({ turn: 1, system: 1 });
    expect(w.sent[1]!.opts.ttl).toBe(43_140);
  });
  it('a retry is dropped once the bottle is settled', async () => {
    w.answers.push({ status: 500 });
    w.send('n1');
    await w.pass(3_000);
    w.resolve('n1');
    await w.pass(HOUR);
    expect(w.sent).toHaveLength(1);
  });
  it('a retry that would ring at night waits for the morning', async () => {
    await start(at(23, 21, 20));
    w.answers.push({ status: 429, retryAfterMs: HOUR });
    w.send('n1');
    await w.until(at(24, 7));
    expect(w.sent).toHaveLength(1);
    await w.until(at(24, 9));
    expect(w.sent.map((s) => s.at)).toEqual([at(23, 21, 20) + 2_500, at(24, 8)]);
  });
  it('a refused token is not retried; eight in a row delete the row', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (let i = 0; i < 8; i++) {
      w.answers.push({ status: 403 });
      w.send(`n${i}`);
      await w.pass(5 * 60_000);
    }
    expect(w.sent).toHaveLength(8);
    expect(await w.subs.of('raft', 'b')).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(8);
    warn.mockRestore();
  });
  it.each([0, 500, 503])('%i for twenty minutes says nothing about the phone: the row stays', async (status) => {
    for (let i = 0; i < 10; i++) {
      w.answers.push({ status }, { status });
      w.send(`n${i}`);
      await w.pass(2 * 60_000);
    }
    expect(await w.subs.of('raft', 'b')).toMatchObject([{ id: 's1', fail_count: 0 }]);
    w.answers.length = 0;
    w.send('after');
    await w.pass(3_000);
    expect(w.titles().at(-1)).toBe('Bottle after');
  });
  it('a phone whose keys do not work is counted; the other phone still rings', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await w.subs.put(subRow({ id: 's2', device_id: 'd2', endpoint: 'https://fcm.googleapis.com/two' }));
    w.answers.push({ status: UNUSABLE_KEYS }, { status: 201 });
    w.send('n1');
    await w.pass(HOUR);
    expect(w.sent.map((s) => s.sub).sort()).toEqual(['s1', 's2']);
    expect((await w.subs.of('raft', 'b')).map((r) => r.fail_count).sort()).toEqual([0, 1]);
    warn.mockRestore();
  });
  it('a note while the only phone is told to wait rings when the wait is over', async () => {
    w.answers.push({ status: 429, retryAfterMs: 10 * 60_000 });
    w.send('n1');
    await w.pass(5_000);
    w.send('n2');
    await w.pass(5_000);
    w.send('n3');
    await w.pass(5_000);
    w.resolve('n3');
    await w.pass(9 * 60_000);
    expect(w.sent).toHaveLength(1);
    expect(w.verdicts()).toContain('note.new hold-until back-off');
    await w.pass(HOUR);
    expect(w.titles().sort()).toEqual(['Bottle n1', 'Bottle n1', 'Bottle n2']);
  });
  it('opening the app empties what waits for a push service', async () => {
    w.answers.push({ status: 429, retryAfterMs: 10 * 60_000 });
    w.send('n1');
    await w.pass(5_000);
    w.send('n2');
    await w.pass(5_000);
    w.push.onForeground('b', true);
    await w.pass(HOUR);
    expect(w.sent).toHaveLength(1);
  });
  it('a morning tide tried again only speaks of what is still unopened', async () => {
    const morning = async (settle: string[]) => {
      await start(at(23, 23));
      for (const id of ['n1', 'n2', 'n3']) w.send(id);
      await w.until(at(24, 7, 59));
      w.answers.push({ status: 500 });
      await w.until(at(24, 8, 0) + 30_000);
      expect(w.titles()).toEqual(['The morning tide left 3 bottles']);
      settle.forEach((id) => w.resolve(id));
      await w.until(at(24, 9));
      return w.titles().slice(1);
    };
    expect(await morning([])).toEqual(['The morning tide left 3 bottles']);
    expect(await morning(['n1'])).toEqual(['The morning tide left 2 bottles']);
    expect(await morning(['n1', 'n2'])).toEqual(['Bottle n3']);
    expect(await morning(['n1', 'n2', 'n3'])).toEqual([]);
  });
  it('no VAPID settings: everything stays in the inbox, nothing throws', async () => {
    w.vapid.on = false;
    w.send('n1');
    await w.pass(HOUR);
    expect(w.sent).toHaveLength(0);
    expect(w.verdicts()).toEqual(['note.new inbox-only no-push']);
  });
});

describe('the database is away', () => {
  const failing = (w: World) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const of = w.subs.of;
    const calls: number[] = [];
    w.subs.of = async () => {
      calls.push(w.clock.now);
      throw new Error('database is away');
    };
    return { calls, back: () => { w.subs.of = of; }, done: () => warn.mockRestore() };
  };
  it('one bottle that breaks does not stop the next, and rings a minute later itself', async () => {
    const { back, done } = failing(w);
    w.send('n1');
    await w.pass(1_000);
    w.send('n2');
    await w.pass(1_500);
    back();
    await w.pass(1_000);
    expect(w.titles()).toEqual(['Bottle n2']);
    await w.pass(60_000);
    expect(w.titles()).toEqual(['Bottle n2', 'Bottle n1']);
    done();
  });
  it('the alarm rests between tries, longer each time, and nothing is lost', async () => {
    const { calls, back, done } = failing(w);
    w.send('n1');
    await w.pass(HOUR);
    const gaps = calls.slice(1).map((t, i) => (t - calls[i]!) / 60_000);
    expect(gaps).toEqual([1, 2, 4, 8, 15, 15]);
    expect(w.sent).toHaveLength(0);
    back();
    await w.pass(20 * 60_000);
    expect(w.titles()).toEqual(['Bottle n1']);
    expect(w.alarmAt()).toBeNull();
    done();
  });
  it('held bottles wait as well, and still come as one', async () => {
    await start(at(23, 23));
    w.send('n1');
    w.send('n2');
    await w.until(at(24, 7));
    const { calls, back, done } = failing(w);
    await w.until(at(24, 8, 10));
    expect(calls.length).toBeLessThanOrEqual(4);
    back();
    await w.until(at(24, 9));
    expect(w.titles()).toEqual(['The morning tide left 2 bottles']);
    done();
  });
  it('the daily bottle gives its slot up after half an hour and comes back the next day', async () => {
    w.prefs('b', { classes: { partner: true, turn: true, app: true }, digestTime: '18:30' });
    w.send('news', { from: 'b', cls: 'app', kind: 'tide.news' });
    const { calls, back, done } = failing(w);
    await w.until(at(23, 21));
    expect(calls).toHaveLength(6);
    expect(w.push.nextAlarmAt()).toBe(at(24, 18, 30));
    back();
    await w.until(at(24, 19));
    expect(w.titles()).toEqual(['A bottle from the Cove']);
    done();
  });
});

describe('the daily bottle', () => {
  const news = (id: string, over: object = {}) => w.send(id, { from: 'b', cls: 'app', kind: 'tide.news', title: `News ${id}`, ...over });
  const on = () => w.prefs('b', { classes: { partner: true, turn: true, app: true }, digestTime: '18:30' });

  it('comes once, at the chosen time', async () => {
    on();
    expect(w.push.nextAlarmAt()).toBe(at(23, 18, 30));
    news('1');
    news('2');
    await w.until(at(23, 23));
    expect(w.sent).toMatchObject([{ at: at(23, 18, 30), payload: { notification: { title: 'A bottle from the Cove', body: '2 bits of news inside.' }, app_badge: 0 } }]);
    expect(w.push.nextAlarmAt()).toBe(at(24, 18, 30));
    expect(w.store.member('b')).toMatchObject({ system: 1, turn: 0 });
  });
  it('is not planned until a time is chosen, and stops with the switch', async () => {
    news('1');
    await w.until(at(24, 23));
    expect(w.sent).toHaveLength(0);
    on();
    w.prefs('b', { digestTime: '18:30' });
    expect(w.push.nextAlarmAt()).toBeNull();
  });
  it.each([
    ['present', () => w.present.add('b')],
    ['away', () => w.write(COLL.away, 'b', { from: '2026-12-20', until: '2026-12-26', untilMs: at(26, 12) })],
    ['tucked', () => w.write(COLL.days, '2026-12-23', { tucked: { b: true } })],
    ['no-push', () => w.subs.drop('s1')],
    ['plan', () => w.write(COLL.state, 'b', { v: 1, seenThrough: 0, marks: {}, bottleCorkedAt: at(23, 17) })],
  ])('%s: silent, and the slot moves on', async (gate, arrange) => {
    on();
    news('1');
    await arrange();
    await w.until(at(23, 20));
    expect(w.sent).toHaveLength(0);
    expect(w.verdicts()).toEqual([`digest inbox-only ${gate}`]);
    expect(w.push.nextAlarmAt()).toBe(at(24, 18, 30));
  });
  it('eases off when nobody opens it, says goodbye once, and starts again when they are back', async () => {
    on();
    w.push.onForeground('b', true);
    for (let day = 0; day < 20; day++) {
      news(`d${day}`);
      await w.until(at(23, 23) + day * 24 * HOUR);
    }
    const titles = w.titles();
    expect(titles.filter((t) => t === 'The Cove is here whenever you like.')).toHaveLength(1);
    expect(titles.at(-1)).toBe('The Cove is here whenever you like.');
    expect(titles.length).toBeLessThanOrEqual(6);
    w.push.onForeground('b', true);
    news('fresh');
    await w.pass(24 * HOUR);
    expect(w.sent).toHaveLength(titles.length + 1);
  });
  it('tried again: at a late hour I chose myself, but not once quiet hours have begun; with today\'s words, or not at all', async () => {
    const late = async (digestTime: string, answer: { status: number; retryAfterMs?: number }, meanwhile = () => undefined as void) => {
      await start();
      w.prefs('b', { classes: { partner: true, turn: true, app: true }, digestTime });
      news('1');
      news('2');
      w.answers.push(answer);
      await w.until(at(23, Number(digestTime.slice(0, 2)), Number(digestTime.slice(3)) + 0.5));
      expect(w.sent).toHaveLength(1);
      meanwhile();
      await w.until(at(24, 7));
      return w.sent.slice(1).map((s) => s.payload.notification.body);
    };
    expect(await late('22:30', { status: 500 })).toEqual(['2 bits of news inside.']);
    expect(await late('21:00', { status: 429, retryAfterMs: HOUR })).toEqual([]);
    expect(await late('18:30', { status: 500 }, () => w.resolve('2'))).toEqual(['News 1']);
    expect(await late('18:30', { status: 500 }, () => { w.resolve('1'); w.resolve('2'); })).toEqual([]);
  });
  it('follows the phone to a new time zone', async () => {
    on();
    await w.subs.put(subRow({ tz: 'America/New_York', updated_at: NOON + 1 }));
    await w.push.onSubscriptionsChanged('b');
    expect(w.push.nextAlarmAt()).toBe(at(23, 23, 30));
  });
});

describe('the log and leaving', () => {
  it('keeps forty rows, without a word of content', async () => {
    for (let i = 0; i < 45; i++) {
      w.send(`n${i}`, { title: 'Alex wrote', body: 'secret' });
      await w.pass(3_000);
    }
    expect(w.push.recent('b')).toHaveLength(40);
    expect(JSON.stringify(w.push.recent('b'))).not.toMatch(/secret|wrote|\/f\//);
    expect(w.push.recent('a')).toEqual([]);
  });
  it('a member who leaves takes everything along', async () => {
    await start(at(23, 23));
    w.send('n1');
    await w.pass(5_000);
    await w.push.onMemberGone('b');
    await w.until(at(24, 12));
    expect(w.sent).toHaveLength(0);
    expect(await w.subs.of('raft', 'b')).toEqual([]);
    expect(w.push.nextAlarmAt()).toBeNull();
  });
});
