// Looks names up in the content and among the two Tenders. Never decides which line is told.
import type { CallingId, ContentIndex, Id, MemberId } from '@/kits/rpg-engine';
import { spliceName } from '@/kits/rpg-content';
import { TRAIT_LABEL } from '@/kits/rpg-ui';
import type { Facts } from './facts';
import type { Names } from './tell';
import { parseSplice } from './splices';

export interface Tender { memberId: MemberId; name: string }
interface Named { name?: string }

const nameIn = (c: ContentIndex, kinds: readonly string[], id: Id): string | undefined => {
  for (const kind of kinds) if (c.has(kind, id)) return (c.get as (k: string, id: Id) => Named | undefined)(kind, id)?.name;
  return undefined;
};
const withThe = (s: string | undefined): string | undefined => (s === undefined || /^(The|An?|One) /.test(s) ? s : `the ${s}`);

/** Encounters have no title of their own: they are called after whoever was in them. */
export function encounterName(c: ContentIndex, defId: Id): string | undefined {
  if (!c.has('encounter', defId)) return undefined;
  const { foes, snarl } = c.encounter(defId);
  if (snarl) return nameIn(c, ['snarl'], snarl);
  const kinds = [...new Set(foes)].map((id) => nameIn(c, ['looseEnd'], id)).filter((s): s is string => Boolean(s));
  if (kinds.length === 0) return undefined;
  if (kinds.length === 2) return `${kinds[0]} and ${kinds[1]}`;
  if (kinds.length > 2) return `${kinds[0]} and company`;
  return foes.length === 1 ? kinds[0] : `${kinds[0]} and ${foes.length === 2 ? 'friend' : 'friends'}`;
}

export function nameOfSplice(c: ContentIndex, id: Id): string | undefined {
  const p = parseSplice(id);
  return p && c.has('calling', p.opener) && c.has('calling', p.finisher) ? spliceName(c, p.opener, p.finisher) : undefined;
}
export const callingName = (c: ContentIndex | null, id: CallingId): string | undefined => (c ? nameIn(c, ['calling'], id) : undefined);

export function namesFrom(c: ContentIndex | null, tenders: readonly (Tender | undefined)[]): Names {
  const chapterPlace = (chapterId: Id): string | undefined =>
    (c?.has('chapter', chapterId) ? nameIn(c, ['region'], c.chapter(chapterId).regionId) : undefined);
  return {
    a: tenders[0]?.name, b: tenders[1]?.name,
    member: (id) => tenders.find((t) => t?.memberId === id)?.name,
    place: chapterPlace,
    splice: (id) => (c ? nameOfSplice(c, id) : undefined),
    skill: (id) => (c ? nameIn(c, ['skill'], id) : undefined),
    trait: (id) => (Object.hasOwn(TRAIT_LABEL, id) ? TRAIT_LABEL[id as keyof typeof TRAIT_LABEL] : undefined),
    authored: (f) => (c && f.defId !== undefined && c.has('scene', f.defId) ? c.scene(f.defId).yarn : undefined),
    thing(f: Facts) {
      if (!c) return undefined;
      switch (f.kind) {
        case 'run.untangle': case 'run.knotty': case 'run.snarl': return f.defId === undefined ? undefined : encounterName(c, f.defId);
        case 'run.scene': case 'run.tieup': return f.defId !== undefined && c.has('scene', f.defId) ? c.scene(f.defId).title : undefined;
        case 'gift.given': case 'twokey.made': return f.baseId === undefined ? undefined : withThe(nameIn(c, ['item', 'recipe', 'material'], f.baseId));
        case 'station.built': return f.stationId === undefined ? undefined : withThe(nameIn(c, ['station'], f.stationId));
        case 'knack.picked': return f.knackId === undefined ? undefined : nameIn(c, ['knack'], f.knackId);
        default: return undefined;
      }
    },
  };
}
