// For tests only: where to put a campaign to play the two-phone scenario of spec 10.15 with this pack.
// Plain data, so a feature seeds it with its own tools (`seedCampaign` of `@/kits/rpg-save/testing`, or `/bench`).
import type { Id, NodeKind } from '@/kits/rpg-engine';

export interface ScenarioStart {
  /** The letter of the step in spec 10.15. */
  step: 'a' | 'b' | 'c' | 'd' | 'e' | 'f';
  chapterId: 'ch7' | 'ch8' | 'ch9';
  /** `ExpeditionPlan.index`, and the pinned stop both heroes stand at. */
  expedition: number; row: number; kind: NodeKind; defId: Id;
  /** Party level: the authored level of that expedition. */
  level: number;
  /** Flags set by then, by chapter. */
  flags: Partial<Record<'ch7' | 'ch8' | 'ch9', Record<string, number>>>;
  does: string; sees: string;
}
const lanterns = { ch7: { side: 1, way: 1 } }, pages = { ...lanterns, ch8: { form: 1, way: 2 } };
const quiet = { chapterId: 'ch7', expedition: 3, row: 8, level: 20, flags: lanterns } as const;

export const DEEPS_SCENARIO: readonly ScenarioStart[] = [
  { step: 'a', ...quiet, kind: 'snarl', defId: 'ch7-enc-long-quiet', does: 'Both seal an untying action in round 2.',
    sees: 'Both phones show both lanterns lit, the Stagger and 1 more Tether.' },
  { step: 'b', ...quiet, kind: 'snarl', defId: 'ch7-enc-long-quiet', does: 'A leaves. B goes on, with the gate released.',
    sees: 'Fray lights the north lantern in the next lantern round.' },
  { step: 'c', ...quiet, kind: 'tieup', defId: 'ch7-tieup', does: 'A finishes one end of the pull and closes the app. B finishes the other end later.',
    sees: 'The line lights on the phone of B, then on that of A when it opens.' },
  { step: 'd', chapterId: 'ch8', expedition: 3, row: 8, kind: 'tieup', defId: 'ch8-tieup', level: 22, flags: pages, does: 'Both finish the scene.',
    sees: 'Both read the same words about the boat.' },
  { step: 'e', chapterId: 'ch9', expedition: 0, row: 3, kind: 'scene', defId: 'ch9-hale', level: 22, flags: pages,
    does: 'A picks `mug` here. B picks `shortly` in `ch9-far-light`, the first stop of the next expedition.', sees: 'Both lines turn up in `ch9-tieup` on both phones.' },
  { step: 'f', chapterId: 'ch9', expedition: 1, row: 4, kind: 'tieup', defId: 'ch9-tieup', level: 24, flags: { ...pages, ch9: { 'hale-word': 2, 'hartley-word': 3, way: 1 } },
    does: 'Both pull `ch9-first-knot`.', sees: 'The chart lights, the epilogue plays, and both phones offer the same Far Line with the same two conditions.' },
];
