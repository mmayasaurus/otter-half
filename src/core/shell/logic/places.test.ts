import { describe, expect, it } from 'vitest';
import { normalizeFeature } from '@/core/registry';
import { describePlace, featureIdOf, presenceAt, presenceLine, showsTabBar, tabForPath } from './places';

const load = () => Promise.resolve({ default: () => null });
const features = [
  normalizeFeature({ id: 'us-lists', title: 'Lists', tagline: '', icon: '📝', load }),
  normalizeFeature({ id: 'table-four', title: 'Four in a Row', tagline: '', icon: '🔴', load }),
  normalizeFeature({ id: 'pet-journal', title: 'Journal', tagline: '', icon: '📔', load }),
  normalizeFeature({ id: 'rpg-camp', title: 'Camp', tagline: '', icon: '🏕️', load }),
  normalizeFeature({ id: 'meta-harness-demo', title: 'Demo', tagline: '', icon: '🧪', load, status: 'hidden' }),
];

describe('places', () => {
  it('finds the feature id in a path', () => {
    expect(featureIdOf('/f/us-lists/list/abc')).toBe('us-lists');
    expect(featureIdOf('/f/us-lists')).toBe('us-lists');
    expect(featureIdOf('/play')).toBeNull();
  });
  it('lights the right tab', () => {
    expect(tabForPath('/', features)).toBe('home');
    expect(tabForPath('/play', features)).toBe('play');
    expect(tabForPath('/play/', features)).toBe('play');
    expect(tabForPath('/f/us-lists/list/abc', features)).toBe('together');
    expect(tabForPath('/f/table-four', features)).toBe('play');
    expect(tabForPath('/f/pet-journal', features)).toBe('cove');
    expect(tabForPath('/f/rpg-camp/x', features)).toBe('adventure');
    expect(tabForPath('/f/meta-harness-demo', features)).toBe('home');
    expect(tabForPath('/f/unknown', features)).toBe('home');
    expect(tabForPath('/settings/profile', features)).toBe('home');
  });
  it('shows the tab bar on top-level screens only', () => {
    expect(showsTabBar('/')).toBe(true);
    expect(showsTabBar('/cove')).toBe(true);
    expect(showsTabBar('/play?x=1')).toBe(true);
    expect(showsTabBar('/f/us-lists')).toBe(false);
    expect(showsTabBar('/settings')).toBe(false);
    expect(showsTabBar('/inbox')).toBe(false);
  });
  it('reports presence without sub-paths', () => {
    expect(presenceAt('/f/pet-journal/entry/secret-id')).toBe('/f/pet-journal');
    expect(presenceAt('/settings/profile')).toBe('/settings');
    expect(presenceAt('/')).toBe('/');
    expect(presenceAt('/play/')).toBe('/play');
  });
  it('describes places warmly and hides hidden ones', () => {
    expect(describePlace('/f/us-lists', features)).toBe('in Lists');
    expect(describePlace('/', features)).toBe('on Home');
    expect(describePlace('/f/meta-harness-demo', features)).toBeNull();
    expect(describePlace('/f/nope', features)).toBeNull();
    expect(describePlace(null, features)).toBeNull();
    expect(presenceLine('Sam', true, '/f/us-lists', features)).toBe('Sam is in Lists');
    expect(presenceLine('Sam', true, null, features)).toBe('Sam is here too');
    expect(presenceLine('Sam', false, '/f/us-lists', features)).toBeNull();
  });
});
