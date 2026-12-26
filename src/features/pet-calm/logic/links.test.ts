import { describe, expect, it } from 'vitest';
import type { EntryId, Variant } from '../types';
import { duetLink, entryLink, entryRoute, favouriteLink, pinLink } from './links';
import { getEntry } from './menu';

const e = (id: EntryId) => getEntry(id)!;

describe('pinLink', () => {
  const rows: [EntryId, { length?: string; scape?: string }, string][] = [
    ['even-tide', { length: '3 min' }, '/new?title=Even%20Tide%2C%203%20min&icon=%F0%9F%8C%8A&tiny=Three%20slow%20breaths&kind=breath&launch=breath-even'],
    ['long-ebb', { length: '1 min' }, '/new?title=Long%20Ebb%2C%201%20min&icon=%F0%9F%8C%8A&tiny=Three%20slow%20breaths&kind=breath&launch=breath-ebb'],
    ['four-corners', {}, '/new?title=Four%20Corners&icon=%F0%9F%8C%8A&tiny=Three%20slow%20breaths&kind=breath&launch=breath-corners'],
    ['lullaby-count', {}, '/new?title=Lullaby%20Count&icon=%F0%9F%8C%8A&tiny=Three%20slow%20breaths&kind=breath&launch=breath-lullaby'],
    ['double-sip', {}, '/new?title=Double%20Sip&icon=%F0%9F%8C%8A&tiny=Three%20slow%20breaths&kind=breath&launch=breath-sip'],
    ['sense-sweep', {}, '/new?title=Sense%20Sweep&icon=%F0%9F%90%9A&tiny=Name%20three%20things%20I%20can%20see&kind=grounding&launch=grounding'],
    ['unknot', {}, '/new?title=Unknot&icon=%F0%9F%AA%A2&tiny=Drop%20my%20shoulders%20once&kind=release&launch=release'],
    ['listen', { scape: 'Swell' }, '/new?title=A%20few%20minutes%20of%20Swell&icon=%F0%9F%8E%A7&tiny=One%20minute%20of%20sound&kind=sound&launch=sound'],
    ['kind-minute', {}, '/new?title=Kind%20Minute&icon=%F0%9F%AB%B6&tiny=One%20kind%20sentence&kind=kindness'],
    ['paws-up', {}, '/new?title=Paws%20Up&icon=%F0%9F%90%BE&tiny=Hands%20open%2C%20one%20breath&kind=rest'],
    ['savour', {}, '/new?title=Savour&icon=%E2%9C%A8&tiny=One%20good%20moment&kind=gratitude'],
  ];
  it.each(rows)('%s', (id, names, want) => expect(pinLink(e(id), names)).toBe(want));
});

describe('entry links and routes', () => {
  const rows: [EntryId, Variant, string, string][] = [
    ['double-sip', { seconds: 180 }, '/?tool=breath&pattern=double-sip&seconds=180', '/breath/go?pattern=double-sip&seconds=180'],
    ['sense-sweep', {}, '/?tool=grounding', '/sweep'],
    ['unknot', { stops: 7 }, '/?tool=release&stops=7', '/unknot?stops=7'],
    ['listen', { scape: 'drizzle' }, '/?tool=sound&scape=drizzle', '/sound?scape=drizzle'],
  ];
  it.each(rows)('%s', (id, variant, link, route) => {
    expect(entryLink(e(id), variant)).toBe(link);
    expect(entryRoute(e(id), variant)).toBe(route);
  });
  it('starts at the first length and carries what it is given', () => {
    expect(entryRoute(e('long-ebb'), {}, { lee: '1', from: 'pet-cove' })).toBe('/breath/go?pattern=long-ebb&seconds=60&lee=1&from=pet-cove');
  });
});

it('offers a duet in Tandem', () => {
  expect(duetLink('lullaby-count', 76)).toBe('/?tool=duet&pattern=lullaby-count&seconds=76&from=pet-calm');
});

it('hands a favourite to Pockets with a way back to the tool', () => {
  const url = new URL(favouriteLink(e('double-sip'), { seconds: 180 }), 'https://x.test');
  expect(url.pathname).toBe('/slip');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    kind: 'note',
    text: 'Try my favourite: Double Sip',
    link: '/f/pet-calm/?tool=breath&pattern=double-sip&seconds=180&from=pet-pockets',
    from: 'pet-calm',
  });
});
