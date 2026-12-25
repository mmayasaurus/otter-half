import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('./testkit')).sdk);

import { settings } from './settings';
import { fake } from './testkit';

beforeEach(() => fake.reset());

describe('space settings', () => {
  it('are shared by both partners', async () => {
    expect(settings.getSpace('us-lists.sort', 'manual')).toBe('manual');
    await settings.setSpace('us-lists.sort', 'az');
    fake.signIn('B');
    expect(settings.getSpace('us-lists.sort', 'manual')).toBe('az');
    expect(fake.all('core.settings')[0].private).toBe(false);
  });

  it('hold any JSON value under any key', async () => {
    await settings.setSpace('table-chess: house rules!', { timer: 300, hints: false, tags: ['a'] });
    expect(settings.getSpace('table-chess: house rules!', null)).toEqual({ timer: 300, hints: false, tags: ['a'] });
    await settings.setSpace('flag', false);
    expect(settings.getSpace('flag', true)).toBe(false);
    await settings.setSpace('count', 0);
    expect(settings.getSpace('count', 5)).toBe(0);
  });
});

describe('my settings', () => {
  it('are private to me', async () => {
    await settings.setMine('pace', 'light');
    expect(settings.getMine('pace', 'regular')).toBe('light');
    expect(fake.all('core.mysettings')[0].private).toBe(true);
    fake.signIn('B');
    expect(settings.getMine('pace', 'regular')).toBe('regular');
    await settings.setMine('pace', 'lots');
    expect(fake.all('core.mysettings')).toHaveLength(2);
    fake.signIn('A');
    expect(settings.getMine('pace', 'regular')).toBe('light');
  });
});

describe('mutual opt-in', () => {
  it('is active only when both have switched it on', async () => {
    expect(settings.getOptIn('party-spicy')).toEqual({ mine: false, theirs: false, active: false });
    await settings.setOptIn('party-spicy', true);
    expect(settings.getOptIn('party-spicy')).toEqual({ mine: true, theirs: false, active: false });
    fake.signIn('B');
    expect(settings.getOptIn('party-spicy')).toEqual({ mine: false, theirs: true, active: false });
    await settings.setOptIn('party-spicy', true);
    expect(settings.getOptIn('party-spicy')).toEqual({ mine: true, theirs: true, active: true });
  });

  it('switches off as soon as either one changes their mind', async () => {
    await settings.setOptIn('party-spicy', true);
    fake.signIn('B');
    await settings.setOptIn('party-spicy', true);
    await settings.setOptIn('party-spicy', false);
    expect(settings.getOptIn('party-spicy').active).toBe(false);
    fake.signIn('A');
    expect(settings.getOptIn('party-spicy')).toEqual({ mine: true, theirs: false, active: false });
  });

  it('keeps separate switches apart and needs a partner', async () => {
    await settings.setOptIn('one', true);
    expect(settings.getOptIn('two').mine).toBe(false);
    fake.signIn('solo');
    expect(settings.getOptIn('one')).toEqual({ mine: true, theirs: false, active: false });
  });
});
