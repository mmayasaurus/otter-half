// Exercises a goal can open instead of a plain tick. The paths follow the query-parameter names of the Cove
// overview; this table is the one place to correct them.
import type { CareKind } from '@/kits/pet-cove-kit';

export interface LaunchTarget {
  id: string;
  label: string;
  /** the feature that owns the exercise */
  module: string;
  /** path inside that feature, with its query */
  path: string;
  /** the care kind the exercise logs */
  kind: CareKind;
}

export const LAUNCHES: readonly LaunchTarget[] = [
  { id: 'breath-even', label: 'Even Tide breathing', module: 'pet-calm', path: '/?tool=breath&pattern=even-tide', kind: 'breath' },
  { id: 'breath-ebb', label: 'Long Ebb breathing', module: 'pet-calm', path: '/?tool=breath&pattern=long-ebb', kind: 'breath' },
  { id: 'breath-corners', label: 'Four Corners breathing', module: 'pet-calm', path: '/?tool=breath&pattern=four-corners', kind: 'breath' },
  { id: 'breath-lullaby', label: 'Lullaby Count breathing', module: 'pet-calm', path: '/?tool=breath&pattern=lullaby-count', kind: 'breath' },
  { id: 'breath-sip', label: 'Double Sip breathing', module: 'pet-calm', path: '/?tool=breath&pattern=double-sip', kind: 'breath' },
  { id: 'grounding', label: 'Grounding', module: 'pet-calm', path: '/?tool=grounding', kind: 'grounding' },
  { id: 'release', label: 'Muscle release', module: 'pet-calm', path: '/?tool=release', kind: 'release' },
  { id: 'sound', label: 'A soundscape', module: 'pet-calm', path: '/?tool=sound', kind: 'sound' },
  { id: 'checkin', label: 'A Fluff-Up check-in', module: 'pet-checkin', path: '/new', kind: 'checkin' },
  { id: 'page', label: 'A page in Reed Notes', module: 'pet-journal', path: '/?new=1', kind: 'reflection' },
  { id: 'gratitude', label: 'Three Good Tides', module: 'pet-journal', path: '/?tool=gratitude', kind: 'gratitude' },
  { id: 'focus', label: 'A Kelp Loom focus row', module: 'pet-loom', path: '/?mode=focus', kind: 'focus' },
  { id: 'winddown', label: 'Lantern Hour', module: 'pet-rituals', path: '/?tool=lantern', kind: 'winddown' },
];

export function launchById(id: string | null | undefined): LaunchTarget | undefined {
  return LAUNCHES.find((l) => l.id === id);
}

/** The modules any launch target lives in, without repeats. */
export const LAUNCH_MODULES: readonly string[] = [...new Set(LAUNCHES.map((l) => l.module))];
