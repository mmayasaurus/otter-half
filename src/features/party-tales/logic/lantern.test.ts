import { describe, expect, it } from 'vitest';
import { seeded } from '@/kits/party-play-kit';
import { isFresh, lanternStep, lanternView, meetAt, readMsg } from './lantern';
import type { Lamp } from './lantern';

const lamp = (p: number, ready = false, skip?: number): Lamp => ({ on: true, p, ready, ...(skip === undefined ? {} : { skip }) });

describe('lanternStep', () => {
  it('turns when both have tapped, and only then', () => {
    expect(lanternStep(lamp(3, true), lamp(3, true))).toBe(4);
    expect(lanternStep(lamp(3, true), lamp(3))).toBe(3);
    expect(lanternStep(lamp(3), lamp(3, true))).toBe(3);
    expect(lanternStep(lamp(3), lamp(4))).toBe(3);
  });
  it('catches up when their turn arrived first, and waits when they are behind', () => {
    expect(lanternStep(lamp(3, true), lamp(4))).toBe(4);
    expect(lanternStep(lamp(4, true), lamp(3, true))).toBe(4);
  });
  it('skips as far as both know', () => {
    expect(lanternStep(lamp(3, true, 7), lamp(3, true, 5))).toBe(5);
    expect(lanternStep(lamp(3, true, 7), lamp(3, true))).toBe(4);
    expect(lanternStep(lamp(3, true, 7), lamp(5))).toBe(5);
    expect(lanternStep(lamp(3, true), lamp(4))).toBe(4);
  });
  it('starts from the earlier page', () => expect(meetAt(lamp(6), lamp(2))).toBe(2));
});

describe('what is shown', () => {
  it('goes by both lamps, then by who is here', () => {
    expect(lanternView(true, true, true)).toBe('lit');
    expect(lanternView(true, false, true)).toBe('waiting');
    expect(lanternView(false, true, true)).toBe('asked');
    expect(lanternView(false, false, true)).toBe('invited');
    expect(lanternView(false, false, false)).toBe('none');
  });
  it('forgets a phone after twelve seconds', () => {
    expect(isFresh({ lamp: lamp(0), at: 1000 }, 12_999)).toBe(true);
    expect(isFresh({ lamp: lamp(0), at: 1000 }, 13_000)).toBe(false);
    expect(isFresh(null, 0)).toBe(false);
  });
  it('reads only well-formed messages', () => {
    expect(readMsg({ t: 'l', sid: 's', on: true, p: 2, ready: false, skip: 5, junk: 1 })).toEqual({ t: 'l', sid: 's', on: true, p: 2, ready: false, skip: 5 });
    expect(readMsg({ t: 'q', sid: 's' })).toEqual({ t: 'q', sid: 's' });
    for (const bad of [null, 'l', { t: 'l' }, { t: 'l', sid: 's', on: true, p: -1, ready: true }, { t: 'l', sid: 's', on: 1, p: 1, ready: true }, { t: 'x', sid: 's' }]) expect(readMsg(bad)).toBeNull();
  });
});

// Two phones over a bad line: messages are dropped, repeated and handed over out of order. Every message is the sender's
// whole state, resent on a heartbeat, as in useLantern.
describe('two phones on a bad line', () => {
  const PAGES = 12;
  const play = (seed: string, loss: number) => {
    const r = seeded(seed);
    const phones = [lamp(0), lamp(0)] as [Lamp, Lamp];
    const heard = [lamp(0), lamp(0)] as [Lamp, Lamp];
    /** Which pages each phone has tapped on. */
    const taps = [new Set<number>(), new Set<number>()] as [Set<number>, Set<number>];
    let line: { to: 0 | 1; lamp: Lamp }[] = [];
    const send = (from: 0 | 1): void => {
      if (r.next() >= loss) line.push({ to: from === 0 ? 1 : 0, lamp: { ...phones[from] } });
      if (r.next() < 0.2) line.push({ to: from === 0 ? 1 : 0, lamp: { ...phones[from] } });
    };
    const settle = (i: 0 | 1): void => {
      const to = Math.min(PAGES, lanternStep(phones[i], heard[i]));
      if (to === phones[i].p) return;
      for (let p = phones[i].p; p < to; p++) for (const t of taps) expect(t.has(p), `${seed}: page ${p} turned without both`).toBe(true);
      phones[i] = lamp(to);
      send(i);
    };
    const deliver = (n: number): void => {
      for (; n > 0 && line.length; n--) {
        const [m] = line.splice(r.int(0, Math.min(2, line.length - 1)), 1);
        if (!m) return;
        heard[m.to] = m.lamp;
        settle(m.to);
      }
    };
    let rounds = 0;
    for (; rounds < 3000 && phones.some((p) => p.p < PAGES); rounds++) {
      const i = r.int(0, 1) as 0 | 1;
      if (!phones[i].ready && r.next() < 0.5) {
        phones[i] = { ...phones[i], ready: true };
        taps[i].add(phones[i].p);
        settle(i);
        send(i);
      }
      if (r.next() < 0.3) send(r.int(0, 1) as 0 | 1); // the heartbeat
      if (r.next() < 0.7) deliver(r.int(1, 2));
      if (line.length > 8) line = line.slice(-8);
    }
    return { phones, rounds };
  };
  it.each([0, 0.2, 0.5])('ends on the same page with %d of the messages lost', (loss) => {
    for (let i = 0; i < 60; i++) {
      const { phones } = play(`pair-${i}`, loss);
      expect(phones.map((p) => p.p)).toEqual([PAGES, PAGES]);
    }
  });
});
