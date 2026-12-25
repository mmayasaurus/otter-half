// Small rules: where the partner is, whose story it is, tonight's line, sparks (spec 4.2, 4.6, 4.9, 4.10).
import { SPARKS, type Spark } from '../content/sparks';
import { MOODS, STORIES, TONIGHT } from '../strings';
import type { Family, MemberId, RandLike, StoryLike, TonightSetting } from './types';

export type PartnerPlace = 'offline' | 'sandbar' | 'elsewhere';
const PARTY_PLACE = /(^|\/)party-[a-z0-9-]+/;

/** All the Sandbar ever knows about where the partner is. */
export function partnerPlace(p: { online: boolean; at?: string | null } | null): PartnerPlace {
  if (!p?.online) return 'offline';
  return p.at && PARTY_PLACE.test(p.at) ? 'sandbar' : 'elsewhere';
}

export const TONIGHT_FRESH_MS = 8 * 3_600_000;
export const tonightFresh = (setAt: number, now: number) => setAt > 0 && now - setAt < TONIGHT_FRESH_MS;

export const moodOf = (id: string | undefined) => MOODS.find((m) => m.id === id);

export function tonightLine(t: { setting: TonightSetting; mood?: string; setAt: number }, now: number): string {
  return tonightFresh(t.setAt, now) ? TONIGHT.line(t.setting, moodOf(t.mood)?.label) : TONIGHT.stale;
}

/** Today's order for "Pick one for tonight": the same on both phones. */
export function storyOrder<S extends Pick<StoryLike, 'id'>>(untold: readonly S[], rand: RandLike): S[] {
  return rand.shuffle([...untold].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)));
}

export function whoTells(owedBy: MemberId | undefined, meId: MemberId, partner: { id: MemberId; name: string } | null): string {
  if (owedBy === meId) return STORIES.mine;
  return owedBy && partner?.id === owedBy ? STORIES.theirs(partner.name) : STORIES.both;
}

export function sparksFor(family: Family | null, sparks: readonly Spark[] = SPARKS): Spark[] {
  return [...sparks.filter((s) => s.family === family), ...sparks.filter((s) => s.family === 'any')];
}
