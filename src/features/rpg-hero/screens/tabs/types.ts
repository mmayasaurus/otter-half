import type { HeroBuild } from '@/kits/rpg-engine';
import type { HeroTab } from '@/kits/rpg-save';
import type { Pending, Seen } from '../../growth';
import type { World } from '../../saveReads';

export interface TabProps {
  w: World; hero: HeroBuild;
  /** False on the other half's sheet: everything there is for reading. */
  mine: boolean;
  pending: Pending[]; seen: Seen; markSeen(next: Partial<Seen>): void; goTab(tab: HeroTab): void;
}
