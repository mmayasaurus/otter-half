import { describe, expect, it } from 'vitest';
import { formatTime } from '@/core/ui';
import { pairScene, whenPhrase } from './pair-view-logic';
import type { PairState } from './types';

const NOW = new Date(2026, 5, 10, 12, 0).getTime();
const HOUR = 3_600_000;
type S = PairState<{ text: string }>;
const mine = (o: Partial<NonNullable<S['mine']>> = {}): NonNullable<S['mine']> =>
  ({ body: { text: 'mine' }, sealedAt: NOW - HOUR, pending: false, openToPartner: false, locked: false, ...o });
const theirs = (o: Partial<NonNullable<S['theirs']>> = {}): NonNullable<S['theirs']> => ({ exists: true, sealedAt: NOW - HOUR, ...o });
const scene = (s: Partial<S> & Pick<S, 'status'>, quiet = false) => pairScene({ ready: true, ...s }, { name: 'Sam', now: NOW, quiet });

describe('pairScene', () => {
  it('nobody: two dim clams, nothing to do', () => {
    expect(scene({ status: 'empty' })).toMatchObject({ mine: 'dim', theirs: 'dim', spoken: 'Nothing is sealed yet.', canChange: false, canSendNow: false });
  });
  it('mine only: change, send now, and the lapse hint', () => {
    const s = scene({ status: 'mine-only', mine: mine({ lapsesAt: NOW + 2 * HOUR }) });
    expect(s).toMatchObject({ mine: 'sealed', theirs: 'dim', canChange: true, canSendNow: true, canRemove: false });
    expect(s.spoken).toBe('Yours is sealed. Sam has not added theirs yet.');
    expect(s.hint).toContain(`today at ${formatTime(NOW + 2 * HOUR)}`);
  });
  it('mine sent ahead or lapsed: ajar, locked, readable by me, removable', () => {
    for (const via of ['released', 'lapsed'] as const) {
      expect(scene({ status: 'mine-only', mine: mine({ openToPartner: via, locked: true }) }))
        .toMatchObject({ mine: 'ajar', canChange: false, canSendNow: false, canRemove: true, showMyBody: true });
    }
  });
  it('theirs only: glows, never shows a body before it is open', () => {
    const s = scene({ status: 'theirs-only', theirs: theirs({ teaser: 'soup' }), waiting: 'partner' });
    expect(s).toMatchObject({ theirs: 'sealed', glowTheirs: true, showTheirBody: false });
    expect(s.open).toBeUndefined();
    expect(s.spoken).toBe('Sam has sealed theirs. Add yours and both open.');
  });
  it('a letter: one tap to read, then it stays open', () => {
    const letter = theirs({ body: { text: 'hi' }, via: 'released' });
    expect(scene({ status: 'theirs-only', theirs: letter })).toMatchObject({ open: 'letter', theirs: 'ajar', showTheirBody: false });
    const after = scene({ status: 'theirs-only', theirs: letter, seenAt: NOW });
    expect(after).toMatchObject({ theirs: 'open', showTheirBody: true });
    expect(after.open).toBeUndefined();
  });
  it('both in: ceremony only when theirs is readable', () => {
    expect(scene({ status: 'both', mine: mine({ openToPartner: 'pair', locked: true }), theirs: theirs({ body: { text: 'x' }, via: 'pair' }) }))
      .toMatchObject({ open: 'together', showTheirBody: false, showMyBody: false });
    const offline = scene({ status: 'both', mine: mine(), theirs: theirs(), waiting: 'sync' });
    expect(offline.open).toBeUndefined();
    expect(offline.spoken).toContain('back in range');
  });
  it('revealed, and either one taken back', () => {
    const open = { status: 'revealed' as const, seenAt: NOW, mine: mine({ openToPartner: 'pair', locked: true }), theirs: theirs({ body: { text: 'x' }, via: 'pair' }) };
    expect(scene(open)).toMatchObject({ mine: 'open', theirs: 'open', line: '', spoken: 'Both are open.', showTheirBody: true, showMyBody: true, canRemove: true });
    expect(scene({ ...open, theirs: theirs({ removed: true }) })).toMatchObject({ spoken: 'Sam took theirs back.', showTheirBody: false, showMyBody: true });
    expect(scene({ ...open, mine: mine({ removed: true, locked: true, body: undefined }) })).toMatchObject({ showMyBody: false, canRemove: false });
  });
  it('quiet wording has no exclamation marks, and every state has a line with its name filled in', () => {
    const states: S[] = [
      { ready: true, status: 'empty' }, { ready: true, status: 'mine-only', mine: mine() }, { ready: true, status: 'theirs-only', theirs: theirs() },
      { ready: true, status: 'both', mine: mine(), theirs: theirs(), waiting: 'rule', opensAt: NOW + 90 * HOUR },
    ];
    for (const s of states) for (const quiet of [true, false]) {
      const out = pairScene(s, { name: 'Sam', now: NOW, quiet });
      expect(out.line.length).toBeGreaterThan(0);
      expect(`${out.line}${out.spoken}`).not.toMatch(/[{}]/);
      if (quiet) expect(out.line).not.toContain('!');
    }
  });
  it('whenPhrase', () => {
    expect(whenPhrase(NOW + HOUR, NOW, true)).toBe(`today at ${formatTime(NOW + HOUR)}`);
    expect(whenPhrase(NOW + 24 * HOUR, NOW, true)).toBe(`tomorrow at ${formatTime(NOW + 24 * HOUR)}`);
    expect(whenPhrase(NOW + 96 * HOUR, NOW, true)).toMatch(/^on /);
    expect(whenPhrase(NOW + 96 * HOUR, NOW, false)).not.toMatch(/^on /);
  });
});
