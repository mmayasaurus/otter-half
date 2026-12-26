// What every screen of this module knows: content, the party, and what to call the two people.
import { createContext, use } from 'react';
import { getFeature } from '@/core/registry';
import { useMe, usePartner, type Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { toast } from '@/core/ui';
import type { ContentIndex, HeroBuild } from '@/kits/rpg-engine';
import { RpgError, rpgErrorLine, rpgLinks, useCampaign, useParty } from '@/kits/rpg-save';
import type { Campaign, PartyView } from '@/kits/rpg-save';
import { NOTHING_SEEN, type Seen } from './growth';

export const ContentContext = createContext<ContentIndex | null>(null);
/** Only below the gate of App.tsx, which waits for the content. */
export function useIndex(): ContentIndex {
  const c = use(ContentContext);
  if (!c) throw new Error('rpg-hero: no content above this screen');
  return c;
}

export interface World {
  c: ContentIndex; party: PartyView; camp: Campaign | null; me: Member; partner: Member | null;
  /** What to call the other person in a sentence. */
  partnerName: string; myHero: HeroBuild | undefined; theirHero: HeroBuild | undefined;
}
export function useWorld(): World {
  const c = useIndex();
  const party = useParty();
  const { campaign } = useCampaign();
  const me = useMe();
  const partner = usePartner();
  return { c, party, camp: campaign, me, partner, partnerName: partner?.name ?? 'Fray', myHero: party.me, theirHero: party.partner };
}

export const useSeen = (): [Seen, (next: Partial<Seen>) => void] => {
  const [stored, save] = useMySetting<Seen>('rpg-hero.seen', NOTHING_SEEN);
  const seen = { ...NOTHING_SEEN, ...stored };
  return [seen, (next) => { void save({ ...seen, ...next }).catch(() => undefined); }];
};

/** Another part of the Adventure, once it is there. */
export const has = (id: string): boolean => getFeature(id) !== undefined;
/** Where a top-level screen of this module goes back to. Without the map there is only Home. */
export const hubPath = (): string | undefined => (has('rpg-hub') ? rpgLinks.hub() : undefined);

export const errorLine = (err: unknown): string => rpgErrorLine(err instanceof RpgError ? err.reason : 'offline');
/** Runs a write; a refusal becomes one friendly line. Resolves with whether it went through. */
export async function attempt(job: () => Promise<unknown>): Promise<boolean> {
  try {
    await job();
    return true;
  } catch (err) {
    if (!(err instanceof RpgError)) console.error('[rpg-hero]', err);
    toast(errorLine(err), { key: 'rpg-hero', tone: 'warn' });
    return false;
  }
}
