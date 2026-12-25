import { describe, expect, it } from 'vitest';
import { canDip, dipState, isPairState, isSoloState, type DipFacts } from './dipState';

const base: DipFacts = { age: 0, mineIn: false, theirsIn: false, theirsVisible: false, seen: 'none', playable: true };
const f = (patch: Partial<DipFacts>): DipFacts => ({ ...base, ...patch });

describe('dipState — the table of spec 4.2, in priority order', () => {
  it('rule 1: both results readable → pair-ready, or pair-seen once I opened it', () => {
    expect(dipState(f({ mineIn: true, theirsIn: true, theirsVisible: true }))).toBe('pair-ready');
    expect(dipState(f({ mineIn: true, theirsIn: true, theirsVisible: true, seen: 'pair' }))).toBe('pair-seen');
  });
  it('rule 1 holds at any age, even a negative one, and even when the game is gone', () => {
    for (const age of [-1, 0, 1, 2, 9, 40]) {
      expect(dipState(f({ age, mineIn: true, theirsIn: true, theirsVisible: true, playable: false }))).toBe('pair-ready');
    }
  });
  it('rule 1: a late pair reveal — I saw my solo reveal, then the partner caught up', () => {
    expect(dipState(f({ age: 1, mineIn: true, theirsIn: true, theirsVisible: true, seen: 'solo' }))).toBe('pair-ready');
    expect(dipState(f({ age: 3, mineIn: true, theirsIn: true, theirsVisible: true, seen: 'solo' }))).toBe('pair-ready');
  });
  it('rule 2: a label that has not started for me is not-yet, whatever the partner did', () => {
    expect(dipState(f({ age: -1 }))).toBe('not-yet');
    expect(dipState(f({ age: -1, theirsIn: true }))).toBe('not-yet');
    expect(dipState(f({ age: -2, mineIn: true }))).toBe('not-yet');
    expect(dipState(f({ age: -1, playable: false }))).toBe('not-yet');
  });
  it('rule 3: I dipped today → sealed', () => {
    expect(dipState(f({ mineIn: true }))).toBe('sealed');
    expect(dipState(f({ mineIn: true, seen: 'solo' }))).toBe('sealed');
  });
  it('rule 3: the seal lag — the partner has written but the server has not opened the pair yet', () => {
    expect(dipState(f({ mineIn: true, theirsIn: true, theirsVisible: false }))).toBe('sealed');
  });
  it('rule 4: I dipped and my day ended → solo-ready, then solo-seen', () => {
    expect(dipState(f({ age: 1, mineIn: true }))).toBe('solo-ready');
    expect(dipState(f({ age: 1, mineIn: true, seen: 'solo' }))).toBe('solo-seen');
    expect(dipState(f({ age: 5, mineIn: true }))).toBe('solo-ready');
    expect(dipState(f({ age: 30, mineIn: true, seen: 'pair' }))).toBe('solo-seen');
  });
  it('rule 4 also covers a sealed partner result after my day ended', () => {
    expect(dipState(f({ age: 1, mineIn: true, theirsIn: true, theirsVisible: false }))).toBe('solo-ready');
  });
  it('rule 4 beats rule 6: days I already dipped reveal even when the game is gone', () => {
    expect(dipState(f({ age: 1, mineIn: true, playable: false }))).toBe('solo-ready');
    expect(dipState(f({ age: 0, mineIn: true, playable: false }))).toBe('sealed');
  });
  it('rule 5: an undipped day two or more days old is closed', () => {
    expect(dipState(f({ age: 2 }))).toBe('closed');
    expect(dipState(f({ age: 2, theirsIn: true }))).toBe('closed');
    expect(dipState(f({ age: 200, playable: false }))).toBe('closed');
  });
  it('rule 6: the game is not on this phone and I have not dipped → unavailable', () => {
    expect(dipState(f({ playable: false }))).toBe('unavailable');
    expect(dipState(f({ playable: false, theirsIn: true }))).toBe('unavailable');
    expect(dipState(f({ age: 1, playable: false }))).toBe('unavailable');
  });
  it('rule 7: yesterday, not dipped → catch-up', () => {
    expect(dipState(f({ age: 1 }))).toBe('catch-up');
    expect(dipState(f({ age: 1, theirsIn: true }))).toBe('catch-up');
    expect(dipState(f({ age: 1, theirsIn: true, theirsVisible: true }))).toBe('catch-up');
  });
  it('rule 8: today, not dipped → open, or open-partner-in', () => {
    expect(dipState(f({}))).toBe('open');
    expect(dipState(f({ theirsIn: true }))).toBe('open-partner-in');
  });
  it('a day I never dipped never produces a reveal for me', () => {
    for (const age of [0, 1, 2, 7]) {
      for (const theirsIn of [false, true]) {
        for (const theirsVisible of [false, true]) {
          const s = dipState(f({ age, theirsIn, theirsVisible }));
          expect(isPairState(s) || isSoloState(s), `${age}/${theirsIn}/${theirsVisible}`).toBe(false);
        }
      }
    }
  });
});

describe('state groups', () => {
  it('classifies states', () => {
    expect(isPairState('pair-ready')).toBe(true);
    expect(isPairState('pair-seen')).toBe(true);
    expect(isPairState('sealed')).toBe(false);
    expect(isSoloState('solo-ready')).toBe(true);
    expect(isSoloState('solo-seen')).toBe(true);
    expect(isSoloState('pair-seen')).toBe(false);
    expect(canDip('open')).toBe(true);
    expect(canDip('open-partner-in')).toBe(true);
    expect(canDip('catch-up')).toBe(true);
    expect(canDip('sealed')).toBe(false);
    expect(canDip('unavailable')).toBe(false);
    expect(canDip('closed')).toBe(false);
  });
});
