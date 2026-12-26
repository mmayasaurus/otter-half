// What every screen of this module knows: content, the party, and what to call the two people.
import { createContext, use } from 'react';
import { getFeature } from '@/core/registry';
import { db, useMe, usePartner, type Member } from '@/core/sdk';
import { settings, useMySetting } from '@/core/services';
import { toast } from '@/core/ui';
import type { ContentIndex, HeroBuild } from '@/kits/rpg-engine';
import { RpgError, rpgErrorLine, rpgLinks, useCampaign, useParty } from '@/kits/rpg-save';
import type { Campaign, PartyView } from '@/kits/rpg-save';
import { NOTHING_SEEN, same, type Seen } from './growth';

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

const SEEN = 'rpg-hero.seen';
/**
 * Adds to what this person has seen, on all their devices. It reads the stored value again first: a screen that has only just opened
 * still holds the empty fallback, and writing that back would forget everything.
 */
export function markSeen(next: Partial<Seen>): void {
  void (async () => {
    await db.load('core.mysettings');
    const was = { ...NOTHING_SEEN, ...settings.getMine<Partial<Seen>>(SEEN, NOTHING_SEEN) };
    if (!same({ ...was, ...next }, was)) await settings.setMine(SEEN, { ...was, ...next });
  })().catch(() => undefined);
}
export const useSeen = (): [Seen, typeof markSeen] => {
  const [stored] = useMySetting<Partial<Seen>>(SEEN, NOTHING_SEEN);
  return [{ ...NOTHING_SEEN, ...stored }, markSeen];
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
