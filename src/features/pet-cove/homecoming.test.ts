import { describe, expect, it } from 'vitest';
import { HOMECOMING_FOR_MS, homecoming, settledVoyage } from './homecoming';
import type { HomecomingInput } from './homecoming';

const NOW = 1_800_000_000_000;
const BACK = NOW - 60_000;
const note = { key: 'pet-voyages:back:v1:me', link: '/f/pet-voyages/v/v1', at: BACK + 5 };
const base: HomecomingInput = {
  meId: 'me', nowMs: NOW, where: { state: 'voyage', until: BACK, label: 'Mussel Steps' }, paddleLabel: 'a first paddle',
  inbox: [], feed: [], seenUntil: undefined,
};

describe('homecoming', () => {
  it('is news as soon as the boat is due, before pet-voyages has run at all', () => {
    expect(homecoming(base)).toEqual({ link: null, until: BACK });
    expect(homecoming({ ...base, nowMs: BACK - 1 })).toBeNull();
    expect(homecoming({ ...base, nowMs: BACK })).not.toBeNull();
  });
  it('leads straight to the voyage once my note is there', () => {
    expect(homecoming({ ...base, inbox: [note] })).toEqual({ link: note.link, until: BACK });
  });
  it('stays while the note stays, even after a look and after a night in the kelp', () => {
    expect(homecoming({ ...base, inbox: [note], seenUntil: BACK })?.link).toBe(note.link);
    expect(homecoming({ ...base, inbox: [note], where: { state: 'home', until: null, label: null } })).toEqual({ link: note.link, until: null });
  });
  it('is over once I have looked, or once the satchel is open and my note is gone', () => {
    expect(homecoming({ ...base, seenUntil: BACK })).toBeNull();
    const opened = { ...base, feed: [{ feature: 'pet-voyages', at: BACK + 9 }] };
    expect(homecoming(opened)).toBeNull();
    expect(settledVoyage(opened)).toBe(BACK);
    expect(settledVoyage({ ...opened, seenUntil: BACK })).toBeNull();
  });
  it('is still news to me when only my partner has unpacked', () => {
    expect(homecoming({ ...base, inbox: [note], feed: [{ feature: 'pet-voyages', at: BACK + 9 }] })).not.toBeNull();
  });
  it('is not fooled by the last voyage, by other lines in the feed or by notes for somebody else', () => {
    expect(homecoming({ ...base, seenUntil: BACK - 9_000_000, feed: [{ feature: 'pet-voyages', at: BACK - 1 }, { feature: 'pet-cove', at: NOW }] })).not.toBeNull();
    expect(homecoming({ ...base, where: undefined, inbox: [{ ...note, key: 'pet-voyages:back:v1:you' }] })).toBeNull();
  });
  it('says nothing while out again, about a First Paddle, before both lists have loaded, or after a week', () => {
    expect(homecoming({ ...base, inbox: [note], where: { state: 'voyage', until: NOW + 1, label: 'x' } })).toBeNull();
    expect(homecoming({ ...base, where: { state: 'voyage', until: BACK, label: 'a first paddle' } })).toBeNull();
    expect(homecoming({ ...base, inbox: undefined })).toBeNull();
    expect(settledVoyage({ ...base, feed: undefined })).toBeNull();
    expect(homecoming({ ...base, nowMs: BACK + HOMECOMING_FOR_MS + 1 })).toBeNull();
  });
});
