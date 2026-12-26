// Everything around the fight: its content, its place on the map, and what people in it are called.
import { useMemo } from 'react';
import type { BattleState, ChapterDef, ContentIndex, HeroBuild, HeroLook, Id, MemberId } from '@/kits/rpg-engine';
import { useContent, type ContentState } from '@/kits/rpg-content';
import { FRAY_ID, useCampaign, useExpedition, useParty, useQuests, type PartyView, type RunDoc } from '@/kits/rpg-save';
import { useMe, usePartner } from '@/core/sdk';
import type { Seat } from '../logic/types';
import { heroOf, unitNames } from '../logic/units';

/** A definition names the pack it comes from: `ch0-enc-loose-threads`. */
const packOf = (defId: Id | undefined): Id | undefined => /^(ch\d+|fx0)-/.exec(defId ?? '')?.[1];

export interface World {
  content: ContentState; c: ContentIndex | null; chapter: ChapterDef | undefined; regionId: Id; campaignReady: boolean;
  party: PartyView;
  /** Which hero is mine; the first one when I only watch. */
  me: Seat;
  meId: MemberId; partnerId: MemberId | undefined;
  /** What people are called when they do something: seal, choose, arrive. */
  partnerName: string;
  /** The heroes, for everything that happens in the clearing. */
  heroes: Record<Seat, { name: string; memberId: MemberId; build?: HeroBuild; look?: HeroLook }>;
  names: Record<string, string>;
}

export function useWorld(run: RunDoc | undefined): World {
  const me = useMe();
  const partner = usePartner();
  const party = useParty();
  const { campaign, status } = useCampaign();
  const expedition = useExpedition(run && 'expeditionId' in run.origin ? run.origin.expeditionId : undefined);
  const quests = useQuests();
  const origin = run?.origin;
  const questId = origin && 'questId' in origin ? origin.questId : undefined;
  const fromOrigin = origin && 'expeditionId' in origin ? expedition?.chapterId : packOf(quests.find((q) => q.questId === questId)?.questId);
  const chapterId = fromOrigin ?? packOf(run?.defId) ?? campaign?.chapterId;
  const packs = useMemo(() => [...new Set([chapterId, packOf(run?.defId)].filter((x): x is Id => x !== undefined))], [chapterId, run?.defId]);
  const content = useContent(packs);
  const c = content.index;
  const state: BattleState | undefined = run?.battle?.state;

  const seatOf = (id: MemberId | undefined): Seat | undefined => (state && id ? (['a', 'b'] as const).find((s) => heroOf(state, s)?.memberId === id) : undefined);
  const mySeat: Seat = seatOf(me.id) ?? party.seat ?? 'a';
  const heroes = useMemo(() => {
    const of = (seat: Seat): World['heroes']['a'] => {
      const memberId = (state ? heroOf(state, seat)?.memberId : undefined) ?? (seat === party.seat ? me.id : partner?.id) ?? FRAY_ID;
      const build = [party.me, party.partner].find((b) => b?.memberId === memberId) ?? party.snapshot()?.heroes.find((h) => h.uid === seat)?.build;
      return { name: build?.name ?? (memberId === me.id ? me.name : (partner?.name ?? 'Fray')), memberId, ...(build && { build, look: build.look }) };
    };
    return { a: of('a'), b: of('b') };
  }, [state, party, me, partner]);
  const names = useMemo(() => (state && c ? unitNames(state, c, { a: heroes.a.name, b: heroes.b.name }) : { a: heroes.a.name, b: heroes.b.name }), [state, c, heroes]);
  const chapter = chapterId && c ? c.get<ChapterDef>('chapter', chapterId) : undefined;

  return {
    content, c, chapter, regionId: chapter?.regionId ?? 'pebble-harbor', campaignReady: status === 'ready', party, me: mySeat, meId: me.id, partnerId: partner?.id,
    partnerName: partner?.name ?? heroes[mySeat === 'a' ? 'b' : 'a'].name, heroes, names,
  };
}
