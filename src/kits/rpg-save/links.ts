// Deep links between the Adventure's features: the one place that knows their routes.
import { link } from '@/core/nav';
import type { MemberId, NodeKind } from '@/kits/rpg-engine';
import type { RunDoc, StationId } from './types';

export type HeroTab = 'sheet' | 'skills' | 'growth' | 'orders' | 'knacks';

/** The feature that plays each kind of run. */
export const RUN_MODULE: Record<NodeKind, string> = {
  untangle: 'rpg-battle', knotty: 'rpg-battle', snarl: 'rpg-battle',
  scene: 'rpg-story', tieup: 'rpg-story',
  camp: 'rpg-campfire',
  trader: 'rpg-expedition', cache: 'rpg-expedition',
};

export interface RpgLinks {
  hub(): string;
  /** Default: my own sheet. */
  hero(memberId?: MemberId, tab?: HeroTab): string;
  expedition(id?: string): string;
  run(r: Pick<RunDoc, 'id' | 'kind'>): string;
  gear(uid?: string): string;
  lodge(station?: StationId): string;
  slate(): string;
  yarn(entryId?: string): string;
  fishing(): string;
  galley(): string;
  /** Splits a full app path so it can be opened with `nav.open(moduleId, rest)`. null for anything outside a feature. */
  parse(path: string): { moduleId: string; rest: string } | null;
}

const at = (id: string): string => encodeURIComponent(id);

export function createLinks(me: () => MemberId | null): RpgLinks {
  return {
    hub: () => link('rpg-hub'),
    hero(memberId, tab) {
      const id = memberId ?? me();
      if (!id) return link('rpg-hero');
      return link('rpg-hero', `/h/${at(id)}${tab ? `/${tab}` : ''}`);
    },
    expedition: (id) => link('rpg-expedition', id ? `/e/${at(id)}` : ''),
    run: (r) => link(RUN_MODULE[r.kind] ?? 'rpg-hub', `/r/${at(r.id)}`),
    gear: (uid) => link('rpg-gear', uid ? `/item/${at(uid)}` : ''),
    lodge: (station) => link('rpg-lodge', station ? `/s/${station}` : ''),
    slate: () => link('rpg-quests'),
    yarn: (id) => link('rpg-chronicle', id ? `/e/${at(id)}` : ''),
    fishing: () => link('rpg-fishing'),
    galley: () => link('rpg-galley'),
    parse(path) {
      const m = /^\/f\/([a-z0-9-]+)(\/[^?#]*)?((?:\?[^#]*)?)/.exec(path ?? '');
      return m ? { moduleId: m[1]!, rest: `${m[2] ?? '/'}${m[3] ?? ''}` } : null;
    },
  };
}
