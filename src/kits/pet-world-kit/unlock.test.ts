import { describe, expect, it } from 'vitest';
import { DAY_MS, NEW_MOON_EPOCH, SYNODIC_MS, tideState } from './clock';
import { DESTINATIONS, destination, hasDestination } from './destinations';
import { availableDestinations, blockerText, destinationStatus, nextSeasonStart } from './unlock';
import type { Blocker, PlaceContext } from './types';

/** A syzygy inside the given month, and an instant a week later, outside any window. */
function moonsIn(year: number, month: number): { inside: Date; outside: Date } {
  for (let k = 300; k < 420; k++) {
    const at = new Date(NEW_MOON_EPOCH + k * SYNODIC_MS);
    if (at.getUTCFullYear() === year && at.getUTCMonth() === month && at.getUTCDate() < 20) return { inside: at, outside: new Date(at.getTime() + 6 * DAY_MS) };
  }
  throw new Error('no moon');
}
const april = moonsIn(2026, 3);
const january = moonsIn(2026, 0);
const ctx = (over: Partial<PlaceContext> = {}): PlaceContext => ({ stages: ['forager'], coupleTides: 60, at: april.inside, hemisphere: 'north', ...over });
const open = (over?: Partial<PlaceContext>): string[] => availableDestinations(ctx(over)).map((d) => d.id);

describe('which places are open', () => {
  it('starts with only the starter place', () => {
    expect(open({ stages: ['fluff'], coupleTides: 0 })).toEqual(['cove-edge']);
    expect(open({ stages: [], coupleTides: 0 })).toEqual(['cove-edge']);
    expect(open({ stages: ['fluff'], coupleTides: Number.NaN })).toEqual(['cove-edge']);
  });

  it('opens all eight for a forager with 60 tides in a low-low window in the Welling', () => {
    expect(tideState(april.inside).lowLowWindow).toBe(true);
    expect(open()).toEqual(DESTINATIONS.map((d) => d.id));
    expect(tideState(april.outside).lowLowWindow).toBe(false);
    expect(open({ at: april.outside })).toEqual(DESTINATIONS.map((d) => d.id).filter((id) => id !== 'hush-grotto'));
  });

  it('closes Glimmer Bight in Stormlight unless seasons are off', () => {
    expect(open({ at: january.outside })).not.toContain('glimmer-bight');
    expect(open({ at: january.outside, seasonsOn: false })).toContain('glimmer-bight');
    expect(open({ at: january.outside, hemisphere: 'south' })).toContain('glimmer-bight');
  });

  it('follows the table one threshold at a time', () => {
    const first = (id: string, of: Partial<PlaceContext>[]): number => of.findIndex((o) => open(o).includes(id));
    const tides = Array.from({ length: 61 }, (_, n) => ({ stages: ['fluff'] as PlaceContext['stages'], coupleTides: n }));
    expect(['slowwater-slough', 'old-pilings', 'hush-grotto', 'glimmer-bight'].map((id) => first(id, tides))).toEqual([7, 21, 35, 50]);
    const stages = (['fluff', 'paddler', 'pocketer', 'forager', 'raftmate', 'keystone'] as const).map((s) => ({ stages: [s], coupleTides: 0 }));
    expect(['tall-green', 'clam-shallows', 'mussel-steps'].map((id) => first(id, stages))).toEqual([1, 2, 3]);
  });

  it('goes by the furthest-along otter who paddles', () => {
    expect(open({ stages: ['fluff', 'pocketer'], coupleTides: 0 })).toEqual(['cove-edge', 'tall-green', 'clam-shallows']);
  });
});

describe('blockers', () => {
  it('lists the lasting ones first and gives an opening date only for known places', () => {
    const far = destinationStatus(destination('hush-grotto'), ctx({ coupleTides: 3, at: april.outside }));
    expect(far.known).toBe(false);
    expect(far.blockers.map((b) => b.kind)).toEqual(['coupleTides', 'tide']);
    expect(far.opensAt).toBeUndefined();
    const near = destinationStatus(destination('hush-grotto'), ctx({ at: april.outside }));
    expect(near).toMatchObject({ known: true, open: false });
    expect(near.opensAt).toEqual(tideState(april.outside).nextLowLow);
    const shut = destinationStatus(destination('glimmer-bight'), ctx({ at: january.outside }));
    expect(shut.opensAt).toEqual(new Date(Date.UTC(2026, 2, 1)));
  });

  it('finds the next season start across a year end', () => {
    expect(nextSeasonStart(['welling'], new Date(Date.UTC(2026, 11, 25)), 'north')).toEqual(new Date(Date.UTC(2027, 2, 1)));
    expect(nextSeasonStart(['stormlight'], new Date(Date.UTC(2026, 0, 5)), 'south')).toEqual(new Date(Date.UTC(2026, 5, 1)));
  });

  it('says it warmly, in whole days', () => {
    const at = new Date(Date.UTC(2026, 0, 10));
    const tide = (days: number): Blocker => ({ kind: 'tide', opensAt: new Date(at.getTime() + days * DAY_MS) });
    expect(blockerText({ kind: 'stage', need: 'paddler' }, at)).toBe('Opens when your otter is a Paddler.');
    expect(blockerText({ kind: 'coupleTides', need: 21, have: 12 }, at)).toBe('Opens at 21 tides together. You are at 12.');
    expect(blockerText({ kind: 'season', seasons: ['welling', 'longlight', 'gathering'], opensAt: new Date(Date.UTC(2026, 2, 1)) }, at))
      .toBe('The water wakes again in the Welling. About 50 days.');
    expect(blockerText(tide(5.2), at)).toBe('The way in clears at the next low-low tide. About 5 days.');
    expect(blockerText(tide(1.1), at)).toBe('The way in clears at the next low-low tide. Tomorrow.');
    expect(blockerText(tide(0.4), at)).toBe('The way in clears at the next low-low tide. Later today.');
    expect(blockerText(tide(-1), at)).toBe('The way in clears at the next low-low tide. Later today.');
  });

  it('never uses a banned word', () => {
    for (const d of DESTINATIONS) {
      for (const at of [april.outside, january.outside]) {
        for (const b of destinationStatus(d, ctx({ stages: ['fluff'], coupleTides: 1, at })).blockers) {
          expect(blockerText(b, at)).not.toMatch(/streak|missed|failed|lapsed|forgot|overdue|lonely|come back|should|must|\bpet\b|\d\.\d/i);
        }
      }
    }
  });
});

it('throws on an unknown place', () => {
  expect(hasDestination('bristle-flats')).toBe(false);
  expect(() => destination('nowhere')).toThrow(/nowhere/);
});
