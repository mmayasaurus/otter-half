// Who goes when, and whether what I leave is there in time for my partner.
import { legalActions } from '@/kits/rpg-engine';
import type { ActionPreview, BattleState, ContentIndex, FoeIntent, Id, MarkId, SkillDef, Speed } from '@/kits/rpg-engine';
import { skillMarks } from '@/kits/rpg-ui';
import { otherSeat, type Seat } from './types';
import { isReversed, speedAt, SPEED_LANES, unit } from './units';

export interface OrderToken { key: string; kind: 'splice' | 'hero' | 'foe'; uid: string; use?: Id; cashes?: boolean; likely?: boolean }
export interface OrderLane { speed: Speed; tokens: OrderToken[] }
export interface OrderView { lanes: OrderLane[]; reversed: boolean; /** The partner goes somewhere, and nobody says where. */ partnerUnknown: boolean }

export interface HeroMove { use: Id; speed: Speed; cashes: boolean; splice?: 'open' | 'finish'; likely?: boolean }

/** A speed's place in this round's order: 0 goes first. */
export const placeOf = (speed: Speed, reversed: boolean): number => (reversed ? 2 - speedAt[speed] : speedAt[speed]);

export function orderView(
  s: BattleState, me: Seat, mine: HeroMove | undefined, partner: HeroMove | undefined, intents: readonly FoeIntent[], round = s.round,
): OrderView {
  const reversed = isReversed(s, round);
  const lanes: OrderLane[] = SPEED_LANES.map((speed) => ({ speed, tokens: [] }));
  const lane = (speed: Speed): OrderToken[] => lanes[speedAt[speed]]!.tokens;
  const them = otherSeat(me);
  const both = mine?.splice !== undefined && partner?.splice !== undefined && mine.splice !== partner.splice;
  if (both) lane('swift').push({ key: 'splice', kind: 'splice', uid: me, use: 'splice' });
  const heroes = [[me, mine], [them, partner]] as const;
  // two moves of one speed set up first and cash in after, whichever hero makes which
  for (const cashing of [false, true]) {
    for (const [uid, move] of heroes) {
      if (!move || (both && move.splice) || move.cashes !== cashing) continue;
      lane(move.speed).push({ key: uid, kind: 'hero', uid, use: move.use, ...(cashing && { cashes: true }), ...(move.likely && { likely: true }) });
    }
  }
  for (const i of intents) {
    if (i.tell !== 'none') lane(i.speed).push({ key: i.uid, kind: 'foe', uid: i.uid, use: i.use, ...(!i.firm && { likely: true }) });
  }
  const standing = unit(s, them);
  return { lanes: reversed ? lanes.reverse() : lanes, reversed, partnerUnknown: !partner && Boolean(standing && !standing.frazzled) };
}

export type Timing =
  | { k: 'timely'; mark: MarkId } | { k: 'next'; mark: MarkId } | { k: 'cash'; mark: MarkId; mine: boolean } | { k: 'could'; mark: MarkId } | null;

interface PartnerSkill { speed: Speed; applies: MarkId[]; cashes: MarkId[] }
/** What the partner could do this round. Their skills and Focus are on the table for both, always. */
function partnerSkills(s: BattleState, me: Seat, c: ContentIndex): PartnerSkill[] {
  return legalActions(s, otherSeat(me), c).flatMap((o) => {
    const def = c.get<SkillDef>('skill', o.use);
    return def && !o.disabled ? [{ speed: o.speed, ...skillMarks(def) }] : [];
  });
}

/** One sentence at most about how my move meets my partner's. */
export function timingOf(s: BattleState, me: Seat, use: Id, preview: ActionPreview, c: ContentIndex): Timing {
  const reversed = isReversed(s);
  const at = placeOf(preview.speed, reversed);
  const partner = partnerSkills(s, me, c);
  const left = preview.marks.find((m) => unit(s, m.uid)?.side === 'foe')?.id;
  if (left) {
    const cashers = partner.filter((p) => p.cashes.includes(left));
    if (cashers.some((p) => placeOf(p.speed, reversed) >= at)) return { k: 'timely', mark: left };
    if (cashers.length) return { k: 'next', mark: left };
  }
  const hit = preview.hits.find((h) => h.cashReady && h.cashes);
  if (hit?.cashes) return { k: 'cash', mark: hit.cashes, mine: unit(s, hit.uid)?.marks.find((m) => m.id === hit.cashes)?.by !== otherSeat(me) };
  const def = c.get<SkillDef>('skill', use);
  for (const mark of def ? skillMarks(def).cashes : []) {
    if (partner.some((p) => p.applies.includes(mark) && placeOf(p.speed, reversed) <= at)) return { k: 'could', mark };
  }
  return null;
}
