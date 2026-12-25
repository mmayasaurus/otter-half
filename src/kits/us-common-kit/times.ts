// timeForBoth(): one instant in both members' zones (spec 4.11).
import { people } from './ctx';
import { currentProfile } from './profile';
import { bothTimes, deviceZone } from './zones';
import type { TimeForBoth } from './types';

export function timeForBoth(at: number): TimeForBoth {
  const p = people();
  const here = deviceZone();
  if (!p) return bothTimes(at, here, null);
  const { places } = currentProfile();
  return bothTimes(at, places[p.me.id]?.tz ?? here, p.partner ? (places[p.partner.id]?.tz ?? here) : null);
}
