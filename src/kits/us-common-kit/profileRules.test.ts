import { describe, expect, it } from 'vitest';
import { PROFILE_DEFAULTS, cleanPatch, earliestSince, guessFromLocale, planQuiet, planSeed, readProfile, zoneDrift } from './profileRules';

describe('readProfile', () => {
  it('answers the defaults for nothing and for rubbish', () => {
    expect(readProfile(undefined)).toEqual(PROFILE_DEFAULTS);
    expect(readProfile({ weekStartsOn: 5, jarDay: 9, currency: '', apartMode: 'yes', togetherSince: '2023-02-30' } as never)).toEqual(PROFILE_DEFAULTS);
  });
  it('keeps what is stored', () => {
    const stored = { togetherSince: '2023-02-28', apartMode: true, places: { m1: { tz: 'Europe/Lisbon' } }, weekStartsOn: 0, jarDay: 5, currency: 'EUR' } as const;
    expect(readProfile(stored)).toEqual(stored);
  });
});

describe('guessFromLocale', () => {
  it('reads the currency from the region and the week from the locale', () => {
    expect(guessFromLocale('en-US')).toEqual({ weekStartsOn: 0, jarDay: 0, currency: 'USD' });
    expect(guessFromLocale('pt-PT')).toMatchObject({ currency: 'EUR' });
    expect(guessFromLocale('de-DE')).toEqual({ weekStartsOn: 1, jarDay: 0, currency: 'EUR' });
    expect(guessFromLocale('ja')).toMatchObject({ currency: 'JPY' });
  });
  it('falls back to the defaults', () => {
    const { weekStartsOn, jarDay, currency } = PROFILE_DEFAULTS;
    expect(guessFromLocale(undefined)).toEqual({ weekStartsOn, jarDay, currency });
    expect(guessFromLocale('!!')).toEqual({ weekStartsOn, jarDay, currency });
  });
});

describe('cleanPatch', () => {
  it('passes good values and removals through', () => {
    expect(cleanPatch({ togetherSince: null, apartMode: true, jarDay: 3, places: { m1: { label: '  Lisbon ', tz: 'Europe/Lisbon', followDevice: true } } }))
      .toEqual({ togetherSince: null, apartMode: true, jarDay: 3, places: { m1: { label: 'Lisbon', tz: 'Europe/Lisbon', followDevice: true } } });
  });
  it('drops bad days, weekdays and zones, cuts labels to 40, and an empty label removes it', () => {
    for (const slip of ['0002-06-10', '0202-06-10', '1899-12-31']) expect(cleanPatch({ togetherSince: slip })).toEqual({});
    expect(earliestSince('2026-12-25')).toBe('1946-12-25');
    expect(cleanPatch({ togetherSince: '2023-02-30', jarDay: 8 as never, places: { m1: { tz: 'Mars/Base' } } })).toEqual({});
    expect(cleanPatch({ places: { m1: { label: 'x'.repeat(60) } } })).toEqual({ places: { m1: { label: 'x'.repeat(40) } } });
    expect(cleanPatch({ places: { m1: { label: ' ' } } })).toEqual({ places: { m1: { label: null } } });
  });
});

describe('planSeed', () => {
  const device = { tz: 'Europe/Lisbon', locale: 'pt-PT' };
  it('fills a brand-new profile and my place', () => {
    expect(planSeed(null, 'm1', device)).toMatchObject({ jarDay: 0, currency: 'EUR', places: { m1: { tz: 'Europe/Lisbon' } } });
  });
  const full = { weekStartsOn: 1, jarDay: 0, currency: 'EUR', places: { m1: { tz: 'Europe/Lisbon' } } } as const;
  it('has nothing to do afterwards, and only adds the place for the second member', () => {
    expect(planSeed(full, 'm1', device)).toBeNull();
    expect(planSeed(full, 'm2', device)).toEqual({ places: { m2: { tz: 'Europe/Lisbon' } } });
  });
  it('follows the phone only when told to', () => {
    const away = { ...device, tz: 'Pacific/Auckland' };
    expect(planSeed(full, 'm1', away)).toBeNull();
    expect(planSeed({ ...full, places: { m1: { tz: 'Europe/Lisbon', followDevice: true } } }, 'm1', away)).toEqual({ places: { m1: { tz: 'Pacific/Auckland' } } });
  });
});

describe('planQuiet', () => {
  const quiet = { from: '22:00', to: '07:00' };
  const at = (mine: object) => ({ places: { m1: { tz: 'UTC', ...mine } } });
  it('writes only what a reader would get wrong', () => {
    expect(planQuiet(at({}), 'm1', { from: '21:30', to: '08:00' })).toBeNull();
    expect(planQuiet(at({}), 'm1', quiet)).toEqual({ places: { m1: { quiet } } });
    expect(planQuiet(at({ quiet }), 'm1', quiet)).toBeNull();
    expect(planQuiet(at({ quiet }), 'm1', { from: '21:30', to: '08:00' })).not.toBeNull();
  });
  it('waits for my place', () => {
    expect(planQuiet(null, 'm1', quiet)).toBeNull();
  });
});

describe('zoneDrift', () => {
  it('asks once per zone, never while following', () => {
    const mine = { tz: 'Europe/Lisbon' };
    expect(zoneDrift(mine, 'Pacific/Auckland', null)).toBe('Pacific/Auckland');
    expect(zoneDrift(mine, 'Pacific/Auckland', 'Pacific/Auckland')).toBeNull();
    expect(zoneDrift(mine, 'Europe/Lisbon', null)).toBeNull();
    expect(zoneDrift({ ...mine, followDevice: true }, 'Pacific/Auckland', null)).toBeNull();
    expect(zoneDrift(undefined, 'Pacific/Auckland', null)).toBeNull();
  });
});
