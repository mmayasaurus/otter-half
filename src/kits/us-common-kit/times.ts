// timeForBoth(): one instant in both members' zones (spec 4.11).
import { people } from './ctx';
import { currentProfile } from './profile';
import { bothTimes, deviceZone, isValidZone } from './zones';
import type { TimeForBoth } from './types';

export function timeForBoth(at: number): TimeForBoth {
  const p = people();
  const here = deviceZone();
  if (!p) return { ...bothTimes(at, here, null), theirsKnown: false };
  const { places } = currentProfile();
  const mine = places[p.me.id]?.tz ?? here;
  // Stored the first time their phone opens a Together screen. Until then this phone's zone would be a guess.
  const theirs = p.partner ? places[p.partner.id]?.tz : undefined;
  const theirsKnown = isValidZone(theirs);
  return { ...bothTimes(at, mine, theirsKnown ? theirs : null), theirsKnown };
}
