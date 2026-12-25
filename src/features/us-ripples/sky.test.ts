import { describe, expect, it } from 'vitest';
import { HOUR, SKY_NOTIFY_COOLDOWN_MS } from './constants';
import {
  asksForQuiet, awayActive, awayLine, backOptions, canNotifySky, hoursUntilReset, isQuietSend, pickedBackAt, skyExpiry, tellDefault,
  tidy, validBackAt,
} from './sky';

const TZ = 'UTC';
const at = (iso: string): number => Date.parse(`${iso}Z`);
const NOON = at('2027-01-15T12:00:00');

describe('Open Water', () => {
  it('ends exactly at the return time, or lasts as long as the sky', () => {
    expect(awayActive(null, NOON)).toBe(false);
    expect(awayActive({}, NOON)).toBe(false);
    expect(awayActive({ away: { label: 'x' } }, NOON)).toBe(true);
    expect(awayActive({ away: { label: 'x', backAt: NOON + 1 } }, NOON)).toBe(true);
    expect(awayActive({ away: { label: 'x', backAt: NOON } }, NOON)).toBe(false);
  });
  it('says it proudly', () => {
    expect(awayLine({ label: 'Deep in my hobby' }, 18 * 60)).toBe('On Open Water: deep in my hobby · back around 18:00');
    expect(awayLine({ label: 'Deep in my hobby' }, null)).toBe('On Open Water: deep in my hobby');
    expect(awayLine({ label: ' ' }, null)).toBe('On Open Water: own time');
  });
});

describe('quiet sends', () => {
  const space = { help: 'space' as const };
  const away = { away: { label: 'x' } };
  it('knows when the partner asks for quiet', () => {
    expect(asksForQuiet(space, NOON)).toBe(true);
    expect(asksForQuiet(away, NOON)).toBe(true);
    expect(asksForQuiet({ help: 'hug' }, NOON)).toBe(false);
    expect(asksForQuiet(null, NOON)).toBe(false);
  });
  it.each([
    ['hug always gets through', { kind: 'hug' as const }, space, false],
    ['thinking is quiet when space is asked for', { kind: 'thinking' as const }, space, true],
    ['thinking is quiet on Open Water', { kind: 'thinking' as const }, away, true],
    ['thinking is not quiet otherwise', { kind: 'thinking' as const }, null, false],
    ['the space reply is always quiet', { kind: 'care' as const, care: 'space' as const }, null, true],
    ['another care reply follows the sky', { kind: 'care' as const, care: 'hug' as const }, { help: 'hug' as const }, false],
    ['a care reply on Open Water is quiet', { kind: 'care' as const, care: 'hug' as const }, away, true],
  ])('%s', (_name, ripple, sky, quiet) => {
    expect(isQuietSend(ripple, sky, NOON)).toBe(quiet);
  });
});

describe('expiry and return times', () => {
  it("clears at the setter's next 04:00", () => {
    expect(skyExpiry(NOON, TZ)).toBe(at('2027-01-16T04:00:00'));
    expect(skyExpiry(at('2027-01-15T03:59:00'), TZ)).toBe(at('2027-01-15T04:00:00'));
    expect(skyExpiry(at('2027-01-15T04:00:00'), TZ)).toBe(at('2027-01-16T04:00:00'));
    expect(hoursUntilReset(NOON, TZ)).toBe(16);
    expect(hoursUntilReset(at('2027-01-15T03:50:00'), TZ)).toBe(1);
  });
  it('offers only times that are ahead and before the sky clears', () => {
    expect(backOptions(NOON, TZ).map((o) => o.id)).toEqual(['none', 'h1', 'h2', 'h4', 'evening', 'late', 'pick']);
    expect(backOptions(at('2027-01-15T21:00:00'), TZ).map((o) => o.id)).toEqual(['none', 'h1', 'h2', 'h4', 'late', 'pick']);
    expect(backOptions(at('2027-01-15T02:30:00'), TZ).map((o) => o.id)).toEqual(['none', 'h1', 'pick']);
  });
  it('accepts a picked time only inside the window', () => {
    expect(pickedBackAt(NOON, TZ, 18 * 60)).toBe(at('2027-01-15T18:00:00'));
    expect(pickedBackAt(NOON, TZ, 60)).toBe(at('2027-01-16T01:00:00'));
    expect(pickedBackAt(NOON, TZ, 11 * 60)).toBeNull();
    expect(validBackAt(undefined, NOON, TZ)).toBe(true);
    expect(validBackAt(NOON, NOON, TZ)).toBe(false);
    expect(validBackAt(NOON + HOUR, NOON, TZ)).toBe(true);
    expect(validBackAt(NOON + 17 * HOUR, NOON, TZ)).toBe(false);
  });
});

describe('telling the partner', () => {
  it('is on by default exactly when a help tag is chosen, and throttled', () => {
    expect(tellDefault('snack')).toBe(true);
    expect(tellDefault(undefined)).toBe(false);
    expect(canNotifySky(0, NOON)).toBe(true);
    expect(canNotifySky(NOON - SKY_NOTIFY_COOLDOWN_MS, NOON)).toBe(false);
    expect(canNotifySky(NOON - SKY_NOTIFY_COOLDOWN_MS - 1, NOON)).toBe(true);
  });
  it('tidies free text', () => {
    expect(tidy('  a  b ', 10)).toBe('a b');
    expect(tidy('   ', 10)).toBeUndefined();
    expect(tidy(null, 10)).toBeUndefined();
    expect(tidy('abcdef', 3)).toBe('abc');
  });
});
