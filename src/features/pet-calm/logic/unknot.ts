// Unknot: which stops, in which order, with which timeline.
import type { StepDef } from '@/kits/pet-calm-kit';
import { FOUR_STOPS, SEGMENT_LABELS, SEVEN_STOPS, UNKNOT_INTRO, UNKNOT_OUTRO } from '../content/unknot';
import type { UnknotStops, UnknotStyle } from '../types';

export const EDGE_SECONDS = 10;
export const SQUEEZE_SECONDS = 5;
export const RELEASE_SECONDS = 15;

export function buildUnknot(stops: UnknotStops, style: UnknotStyle): StepDef[] {
  const edge = (s: typeof UNKNOT_INTRO): StepDef => ({ id: s.id, title: s.title, body: s[style], seconds: EDGE_SECONDS, otterPose: s.pose });
  return [
    edge(UNKNOT_INTRO),
    ...(stops === 7 ? SEVEN_STOPS : FOUR_STOPS).map(
      (s): StepDef => ({
        id: s.id,
        title: s.title,
        body: s[style],
        otterPose: s.pose,
        timeline:
          style === 'squeeze'
            ? [
                { label: SEGMENT_LABELS.squeeze, seconds: SQUEEZE_SECONDS, cue: 'in' },
                { label: SEGMENT_LABELS.release, seconds: RELEASE_SECONDS, cue: 'out' },
              ]
            : [{ label: SEGMENT_LABELS.notice, seconds: SQUEEZE_SECONDS + RELEASE_SECONDS, cue: 'out' }],
      }),
    ),
    edge(UNKNOT_OUTRO),
  ];
}

export function plannedSeconds(steps: StepDef[]): number {
  return steps.reduce((sum, s) => sum + (s.timeline ? s.timeline.reduce((t, seg) => t + seg.seconds, 0) : (s.seconds ?? 0)), 0);
}

/** How many real stops were done: the first and last cards do not count. */
export function stopsDone(ids: string[]): number {
  return ids.filter((id) => id !== UNKNOT_INTRO.id && id !== UNKNOT_OUTRO.id).length;
}
