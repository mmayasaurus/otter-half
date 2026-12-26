// Two touch engines joined by an in-memory channel, with a fake clock, documents and notices (spec 11.4).
import { beforeEach, describe, expect, it } from 'vitest';
import { HOME } from '../config';
import { createTouchEngine, touchReducer, unplayedTouches } from '../logic';
import type { TouchEngine, TouchNoticeOut } from '../logic';
import type { TouchDayDoc, TouchId, TouchMsg } from '../types';

class Clock {
  t = 1_800_000_000_000;
  timers: { at: number; fn(): void }[] = [];
  set(fn: () => void, ms: number): () => void {
    const timer = { at: this.t + ms, fn };
    this.timers.push(timer);
    return () => {
      this.timers = this.timers.filter((x) => x !== timer);
    };
  }
  run(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      const next = this.timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      this.timers = this.timers.filter((x) => x !== next);
      this.t = Math.max(this.t, next.at);
      next.fn();
    }
    this.t = end;
  }
}

interface Phone {
  engine: TouchEngine;
  id: string;
  online: boolean;
  visible: boolean;
  veiled: boolean;
  day: { current: string };
  doc: Partial<TouchDayDoc> & { bottled: number; live: number };
  notices: TouchNoticeOut[];
  heard: { touch: TouchId; id: string }[];
  landed: string[];
  exchanges: string[];
  sent: { touch: TouchId; answer: boolean }[];
  played: Set<string>;
}

const DAY = '2026-12-24';
let clock: Clock;
let n: number;
let delay: number;
let a: Phone;
let b: Phone;

function phone(id: string, other: () => Phone | null): Phone {
  const p = {
    id, online: true, visible: true, veiled: false, day: { current: DAY }, doc: { bottled: 0, live: 0 }, notices: [], heard: [],
    landed: [], exchanges: [], sent: [], played: new Set<string>(),
  } as unknown as Phone;
  p.engine = createTouchEngine({
    now: () => clock.t,
    newId: () => `id${String((n += 1)).padStart(4, '0')}`,
    me: () => ({ id, name: id === 'a' ? 'Ana' : 'Bo' }),
    partner: () => (other() ? { id: other()!.id } : null),
    day: () => p.day.current,
    online: () => p.online,
    partnerHere: () => Boolean(other()?.online && !other()?.veiled),
    canReceive: () => p.visible && !p.veiled,
    send: (msg: TouchMsg) => {
      const to = other();
      if (!to || !p.online || !to.online) return;
      if (delay > 0) clock.set(() => to.engine.receive(msg, id), delay);
      else to.engine.receive(msg, id);
    },
    readDay: () => ({ bottled: p.doc.bottled, seq: p.doc.seq ?? [] }),
    writeBottle: (_day, patch) => Object.assign(p.doc, patch, { bottled: p.doc.bottled + 1 }),
    writeLive: () => void (p.doc.live += 1),
    notice: (x) => void p.notices.push(x),
    onSent: (touch, _day, answer) => void p.sent.push({ touch, answer }),
    onExchange: (day) => void p.exchanges.push(day),
    onOutgoing: () => {},
    onLanded: (_touch, tid) => void p.landed.push(tid),
    onIncoming: (touch, tid) => void p.heard.push({ touch, id: tid }),
    played: p.played,
    setTimer: (fn, ms) => clock.set(fn, ms),
  });
  return p;
}

beforeEach(() => {
  clock = new Clock();
  n = 0;
  delay = 0;
  a = phone('a', () => b);
  b = phone('b', () => a);
});

describe('two phones', () => {
  it('a page that was blocked for seconds still reads the answer that came in meanwhile', () => {
    b.visible = false;
    void a.engine.send('coo');
    const id = a.engine.getStatus().id!;
    clock.t += 5000;
    clock.run(0); // the overdue timer goes first, the message right after it
    a.engine.receive({ t: 'ack', id, from: 'b' }, 'b');
    clock.run(5000);
    expect(a.landed).toEqual([id]);
    expect(a.doc.bottled).toBe(0);
  });
  it('(a) present: acked and landed, with no bottle and no notice', async () => {
    delay = 100;
    const sent = a.engine.send('coo');
    expect(a.engine.getStatus()).toMatchObject({ phase: 'sending', touch: 'coo' });
    clock.run(200);
    await sent;
    expect(a.engine.getStatus().phase).toBe('landed');
    expect(b.heard).toEqual([{ touch: 'coo', id: 'id0001' }]);
    expect(a.landed).toEqual(['id0001']);
    expect(a.doc).toMatchObject({ bottled: 0, live: 1 });
    expect(a.notices).toEqual([]);
    clock.run(HOME.PHASE_IDLE_MS);
    expect(a.engine.getStatus().phase).toBe('idle');
  });

  it('(b) away: one bottle and one notice with the day tag', async () => {
    b.online = false;
    await a.engine.send('chirp');
    expect(a.engine.getStatus().phase).toBe('bottled');
    expect(a.doc).toMatchObject({ bottled: 1, live: 0, from: 'a', day: DAY, seq: [{ i: 'id0001', t: 'c' }] });
    expect(a.notices).toHaveLength(1);
    expect(a.notices[0]).toMatchObject({ kind: 'touch.chirp', tag: `meta-home.touch:a:${DAY}`, link: '/?touches=1' });
    expect(a.notices[0].titleMany).toContain('{n}');
  });

  it('(c) present but silent: bottled after 1.5 seconds', async () => {
    b.visible = false;
    const sent = a.engine.send('whistle');
    clock.run(HOME.ACK_TIMEOUT_MS - 1);
    expect(a.engine.getStatus().phase).toBe('sending');
    clock.run(1);
    await sent;
    expect(a.engine.getStatus().phase).toBe('bottled');
    expect(b.heard).toEqual([]);
    expect(a.doc.bottled).toBe(1);
  });

  it('(d) a late ack changes nothing and the bottle is not heard twice', async () => {
    delay = 1000;
    const sent = a.engine.send('coo');
    clock.run(3000);
    await sent;
    expect(a.doc).toMatchObject({ bottled: 1, live: 0 });
    expect(a.landed).toEqual([]);
    expect(b.heard).toHaveLength(1);
    const replay = unplayedTouches([{ day: DAY, seq: a.doc.seq ?? [] }], null, b.played);
    expect(replay.play).toEqual([]);
  });

  it('a repeated message is acked again but heard once', () => {
    const msg: TouchMsg = { t: 'touch', id: 'x1', touch: 'coo', from: 'a', at: clock.t };
    b.engine.receive(msg, 'a');
    b.engine.receive(msg, 'a');
    expect(b.heard).toHaveLength(1);
  });

  it('(e) offline: queued, the bottle is written', async () => {
    a.online = false;
    await a.engine.send('chuckle');
    expect(a.engine.getStatus().phase).toBe('queued');
    expect(a.doc.bottled).toBe(1);
    expect(a.notices).toHaveLength(1);
  });

  it('(f) a veiled receiver sends no ack', async () => {
    b.veiled = true;
    b.engine.receive({ t: 'touch', id: 'x', touch: 'coo', from: 'a', at: clock.t }, 'a');
    expect(b.heard).toEqual([]);
    await a.engine.send('coo'); // and the sender does not even try
    expect(a.engine.getStatus().phase).toBe('bottled');
  });

  it('ignores strangers, stale touches and nonsense', () => {
    b.engine.receive({ t: 'touch', id: 'x', touch: 'coo', from: 'a', at: clock.t }, 'zed');
    b.engine.receive({ t: 'touch', id: 'y', touch: 'coo', from: 'a', at: clock.t - HOME.STALE_TOUCH_MS - 1 }, 'a');
    b.engine.receive({ t: 'touch', id: 'z', touch: 'poke' as TouchId, from: 'a', at: clock.t }, 'a');
    expect(b.heard).toEqual([]);
  });

  it('(g) the seventh touch in a minute rests the buttons for 20 seconds', async () => {
    b.online = false;
    for (let i = 0; i < 6; i += 1) {
      await a.engine.send('chirp');
      clock.run(1000);
    }
    expect(a.doc.bottled).toBe(6);
    await a.engine.send('chirp');
    expect(a.engine.getStatus().phase).toBe('resting');
    expect(a.doc.bottled).toBe(6);
    clock.run(HOME.BURST_REST_MS - 1);
    await a.engine.send('chirp');
    expect(a.doc.bottled).toBe(6);
    clock.run(1);
    expect(a.engine.getStatus().phase).toBe('idle');
    await a.engine.send('chirp');
    expect(a.doc.bottled).toBe(7);
  });

  it('ignores a second tap inside 700 ms', async () => {
    b.online = false;
    await a.engine.send('chirp');
    clock.run(699);
    await a.engine.send('coo');
    expect(a.doc.bottled).toBe(1);
    clock.run(1);
    await a.engine.send('coo');
    expect(a.doc.bottled).toBe(2);
  });

  it('(h) the thirteenth bottle of a day sends no notice', async () => {
    b.online = false;
    for (let i = 0; i < 13; i += 1) {
      await a.engine.send('chirp');
      clock.run(11_000);
    }
    expect(a.doc.bottled).toBe(13);
    expect(a.notices).toHaveLength(12);
    await a.engine.send('coo');
    expect(a.engine.getStatus()).toMatchObject({ phase: 'bottled', stocked: true });
  });

  it('(i) solo: practice, nothing written or sent', async () => {
    const solo = phone('a', () => null);
    await solo.engine.send('coo');
    expect(solo.engine.getStatus().phase).toBe('practice');
    expect(solo.doc).toEqual({ bottled: 0, live: 0 });
    expect(solo.notices).toEqual([]);
    expect(solo.sent).toEqual([]);
  });

  it('posts one exchange a day, when mine lands soon after theirs', async () => {
    await b.engine.send('chirp');
    expect(b.exchanges).toEqual([]);
    clock.run(1000);
    await a.engine.send('coo');
    clock.run(1000);
    await a.engine.send('coo');
    expect(a.exchanges).toEqual([DAY]);
    expect(a.sent.map((s) => s.answer)).toEqual([true, true]);
    a.day.current = '2026-12-25';
    clock.run(HOME.EXCHANGE_WINDOW_MS + 1);
    await a.engine.send('coo');
    expect(a.exchanges).toEqual([DAY]);
    expect(a.sent[2].answer).toBe(false);
  });
});

describe('touchReducer', () => {
  const sending = touchReducer({ phase: 'idle' }, { type: 'SEND', id: '1', touch: 'coo', at: 1, route: 'sending' });
  it('ignores acks, timeouts and idles that belong to another touch', () => {
    expect(touchReducer(sending, { type: 'ACK', id: '2', at: 2 })).toBe(sending);
    expect(touchReducer(sending, { type: 'TIMEOUT', id: '2', at: 2, online: true })).toBe(sending);
    expect(touchReducer(sending, { type: 'IDLE', id: '1' })).toBe(sending);
  });
  it('times out to queued when the signal went meanwhile', () => {
    expect(touchReducer(sending, { type: 'TIMEOUT', id: '1', at: 2, online: false }).phase).toBe('queued');
  });
});
