import { describe, expect, it } from 'vitest';
import { triedInWake } from '../wakeFeed';

const FEATURES = ['us-ripples', 'us-shelf', 'pet-cove', 'meta-services-demo'];
const moment = (feature: string, by: string, together = false) => ({ feature, by, together });

describe('what the Wake says I tried', () => {
  it('takes my own moments and the ones we shared, once each', () => {
    const items = [moment('us-ripples', 'ann'), moment('us-ripples', 'ann'), moment('us-shelf', 'bob', true), moment('pet-cove', 'bob')];
    expect(triedInWake(items, 'ann', FEATURES)).toEqual(['us-ripples', 'us-shelf']);
    expect(triedInWake(items, 'bob', FEATURES)).toEqual(['us-shelf', 'pet-cove']);
  });
  it('leaves out kits and the app itself', () => {
    const items = [moment('us-common-kit', 'ann'), moment('meta-services-demo', 'ann'), moment('', 'ann')];
    expect(triedInWake(items, 'ann', FEATURES)).toEqual([]);
  });
});
