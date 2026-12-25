// Each otter's own taste: stable for a pair of (discovery, otter), and independent of what its human replies. Pure.
import { TRAIT_ORDER, primaryTrait } from './traitRules';
import { fillLine } from './fill';
import { hash, rng } from './seeded';
import type { Discovery, MemberId, Opinion, PronounSet, Reply, Traits, WorldPack } from './types';

/** Upper bounds (exclusive, out of 100) for loves, likes, unsure; the rest is not-for-me (spec 4.5). */
const TABLE: Record<Opinion, [number, number, number]> = {
  loves: [60, 90, 100],
  likes: [20, 70, 90],
  unsure: [0, 30, 70],
  'not-for-me': [0, 15, 45],
};

/** The table on its own: which opinion an otter has of something with this usual reaction. */
export function opinionFrom(base: Opinion, discoveryId: string, memberId: MemberId): Opinion {
  const h = hash(`${memberId}:${discoveryId}`) % 100;
  const [loves, likes, unsure] = TABLE[base];
  return h < loves ? 'loves' : h < likes ? 'likes' : h < unsure ? 'unsure' : 'not-for-me';
}

function find(id: string, pack: WorldPack): Discovery {
  const d = pack.discoveries.find((x) => x.id === id);
  if (!d) throw new Error(`pet-world-kit: unknown discovery "${id}"`);
  return d;
}

/** Deterministic per otter, forever: an otter never changes its mind about a thing. */
export function opinionOf(discoveryId: string, memberId: MemberId, pack: WorldPack): Opinion {
  return opinionFrom(find(discoveryId, pack).otterOpinion, discoveryId, memberId);
}

/** One ready-to-show sentence of that otter's opinion. */
export function opinionLine(
  discoveryId: string,
  otter: { memberId: MemberId; name: string; pronouns: PronounSet },
  pack: WorldPack,
): string {
  const lines = pack.lines.opinion[opinionOf(discoveryId, otter.memberId, pack)];
  const t = rng(`${otter.memberId}:${discoveryId}`).fork('opinion').pick(lines);
  return fillLine(t.replaceAll('{name}', '{a}'), { crew: [{ ...otter, aboard: 'paddling' }] });
}

/** How an otter would answer in character: the reply whose primary trait is its strongest one. */
export function otterPicksReply(d: Discovery, traits: Traits, seed: string): Reply['id'] {
  const top = Math.max(...TRAIT_ORDER.map((t) => traits[t]));
  const best = new Set(TRAIT_ORDER.filter((t) => traits[t] === top));
  const matching = d.replies.filter((r) => best.has(primaryTrait(r.traits)));
  const candidates = matching.length > 0 ? matching : d.replies;
  return rng(seed).fork(`reply:${d.id}`).pick(candidates).id;
}
