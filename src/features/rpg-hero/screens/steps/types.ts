import type { HeroBuild } from '@/kits/rpg-engine';
import type { DraftHandle } from '../../useDraft';
import type { HeroDraft } from '../../draft';
import type { Peek } from '../../peek';
import type { Expression } from '@/kits/rpg-art';

export interface StepProps {
  draft: HeroDraft; change: DraftHandle['change'];
  /** Null while there is one person on the raft. */
  partnerName: string | null; theirs: HeroBuild | undefined; peek: Peek | undefined;
  /** A short change of face on the stage, with a hop if asked. */
  react(face: Expression, hop?: boolean): void;
}
