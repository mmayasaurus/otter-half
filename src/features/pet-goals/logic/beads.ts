// The rhythm string and the rhythm frond: how the kit's bead states and score are drawn and read aloud.
// Forage treats the score as opaque: it only ever maps it to a band.
import type { Schedule } from '@/kits/pet-cove-kit';
import { formatLong, weekdayOf } from './dates';
import type { LocalDay } from './dates';

export interface BeadLike {
  day: LocalDay;
  state: 'done' | 'tiny' | 'rest' | 'open';
}

/** shell: full bead · tiny: half-size bead with a centre dot · blanket: resting · ring: hollow · knot: bare string · none: not planted yet */
export type BeadShape = 'shell' | 'tiny' | 'blanket' | 'ring' | 'knot' | 'none';

export interface BeadView {
  shape: BeadShape;
  /** the accessible word for this bead */
  word: 'done' | 'tiny version' | 'resting' | 'open' | 'no bead' | 'not planted yet';
}

/**
 * How one bead is drawn. An open day gets a neutral hollow ring only where the goal was plainly on the tide
 * (every day, or one of its chosen weekdays); everywhere else the string simply runs on as a knot. Days before the goal
 * was planted (`createdDay`) carry nothing at all: they are not days on which it was left undone.
 */
export function beadView(bead: BeadLike, item: { schedule: Pick<Schedule, 'kind' | 'weekdays'> }, createdDay?: LocalDay): BeadView {
  if (createdDay && bead.day < createdDay && bead.state !== 'done' && bead.state !== 'tiny') return { shape: 'none', word: 'not planted yet' };
  switch (bead.state) {
    case 'done':
      return { shape: 'shell', word: 'done' };
    case 'tiny':
      return { shape: 'tiny', word: 'tiny version' };
    case 'rest':
      return { shape: 'blanket', word: 'resting' };
    default: {
      const s = item.schedule;
      const onTide = s.kind === 'daily' || (s.kind === 'weekdays' && (s.weekdays ?? []).includes(weekdayOf(bead.day)));
      return onTide ? { shape: 'ring', word: 'open' } : { shape: 'knot', word: 'no bead' };
    }
  }
}

export type Blades = 1 | 2 | 3 | 4 | 5;
export interface RhythmBand {
  blades: Blades;
  name: string;
}

export const RHYTHM_BANDS: readonly (RhythmBand & { from: number })[] = [
  { from: 0, blades: 1, name: 'New water' },
  { from: 0.15, blades: 2, name: 'Finding the beat' },
  { from: 0.4, blades: 3, name: 'Steady swell' },
  { from: 0.65, blades: 4, name: 'Strong current' },
  { from: 0.85, blades: 5, name: 'Second nature' },
];

/** The band for a rhythm score (0..1). Anything that is not a number reads as the first band. */
export function rhythmBand(score: number): RhythmBand {
  const s = typeof score === 'number' && Number.isFinite(score) ? score : 0;
  let band: RhythmBand = RHYTHM_BANDS[0];
  for (const b of RHYTHM_BANDS) if (s >= b.from) band = b;
  return { blades: band.blades, name: band.name };
}

/** "Last 14 days: done on 8, tiny on 2, resting on 1." Open days are never counted aloud; a young goal says when it began. */
export function beadsAltText(beads: readonly BeadLike[], createdDay?: LocalDay): string {
  const lived = createdDay ? beads.filter((b) => b.day >= createdDay || b.state === 'done' || b.state === 'tiny') : beads;
  const count = (state: BeadLike['state']): number => lived.filter((b) => b.state === state).length;
  const parts: string[] = [];
  const done = count('done');
  const tiny = count('tiny');
  const rest = count('rest');
  if (done) parts.push(`done on ${done}`);
  if (tiny) parts.push(`tiny on ${tiny}`);
  if (rest) parts.push(`resting on ${rest}`);
  const head = `Last ${beads.length} days`;
  const said = parts.length ? `${head}: ${parts.join(', ')}.` : `${head}: the string is ready for its first bead.`;
  const last = beads.at(-1)?.day;
  if (!createdDay || !beads.length || createdDay <= beads[0].day) return said;
  return `${said} Planted ${createdDay === last ? 'today' : `on ${formatLong(createdDay)}`}.`;
}

/** "9 dives in the last 30 days. 3 were tiny, and counted." */
export function latelySentence(entries: readonly { tiny?: boolean }[], days = 30): string {
  const total = entries.length;
  if (total === 0) return 'No dives yet. The first one is the nicest.';
  const tiny = entries.filter((e) => e.tiny).length;
  const head = `${total} ${total === 1 ? 'dive' : 'dives'} in the last ${days} days.`;
  if (tiny === 0) return head;
  if (tiny === total) return `${head} ${total === 1 ? 'It was tiny, and counted.' : 'All tiny, all counted.'}`;
  return `${head} ${tiny} ${tiny === 1 ? 'was' : 'were'} tiny, and counted.`;
}
