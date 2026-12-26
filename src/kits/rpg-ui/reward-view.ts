// The only file that knows the field names of an engine Bundle and of rpg-save's GrantReceipt.
import { hash32, type Bundle, type Id, type ItemInstance, type MemberId } from '@/kits/rpg-engine';
import { COPY, REWARD_HEADINGS, say } from './copy';
import { titleCase, warnOnce, whole } from './num';
import type { GrantReceiptLike, RewardHeroView, RewardView, RewardViewContext } from './types';

const isReceipt = (b: Bundle | GrantReceiptLike): b is GrantReceiptLike => 'joint' in b;
export const isRewardView = (b: Bundle | GrantReceiptLike | RewardView): b is RewardView => 'heroes' in b && Array.isArray(b.heroes);

export function toRewardView(bundle: Bundle | GrantReceiptLike, ctx: RewardViewContext): RewardView {
  const { party, names } = ctx;
  const receipt = isReceipt(bundle) ? bundle : undefined;
  const plain = isReceipt(bundle) ? undefined : bundle;

  const itemRow = (item: ItemInstance): RewardHeroView['items'][number] => {
    const art = names?.itemArt?.(item.baseId);
    return { item, name: names?.item?.(item.baseId) ?? titleCase(item.baseId), ...(art && { art }) };
  };
  const matRows = (mats: Record<Id, number> = {}): RewardHeroView['mats'] =>
    Object.entries(mats).filter(([, n]) => n > 0).map(([id, n]) => ({ id, n, name: names?.material?.(id) ?? titleCase(id) }));
  // A bundle is granted to each hero, so every column shows the same things.
  const minted = (owner: MemberId): ItemInstance[] => (plain?.items ?? []).map(({ twinKey, ...seed }, i) => ({
    ...seed, v: 1, uid: `seed-${i}`, ownerId: owner, foundBy: owner, foundAt: 0, ...(twinKey && { twinOf: twinKey }),
  }));

  const found = receipt ? [...new Set([...Object.keys(receipt.items), ...Object.keys(receipt.mats)])] : [];
  if (!party && found.length > 1) warnOnce('two heroes earned something and no party is known: wrap RewardSummary in RpgUiProvider or RpgScreen with `party`');
  const seats = party?.heroes.length ? party.heroes
    : (found.length ? found : ['']).map((memberId) => ({ memberId, name: say(COPY.tender), look: undefined, heldByFray: undefined }));
  const heroes = seats.map((h): RewardHeroView => ({
    memberId: h.memberId, name: h.name, me: party ? h.memberId === party.meId : seats.length === 1,
    ...(h.look && { look: h.look }), ...(h.heldByFray && { heldByFray: true }),
    items: (receipt ? (receipt.items[h.memberId] ?? []).flatMap((uid) => ctx.item?.(uid) ?? []) : minted(h.memberId)).map(itemRow),
    mats: matRows(receipt ? receipt.mats[h.memberId] : plain?.mats),
    ...(plain?.loot?.length && { wrapped: true }),
  }));
  heroes.sort((a, b) => Number(b.me) - Number(a.me));

  const level = ctx.level ?? (receipt && { ...receipt.level, into: 0, toNext: 0 });
  const unlocks = ctx.unlocks ?? receipt?.unlocks;
  return {
    xp: whole(bundle.xp ?? 0), together: ctx.together === true || receipt?.joint === true,
    ...(level && { level }), ...(unlocks?.length && { unlocks }), heroes,
  };
}

export const rewardCount = (v: RewardView): number => v.heroes.reduce((n, h) => n + h.items.length + h.mats.length + Number(Boolean(h.wrapped)), 0);

export function rewardHeading(v: RewardView): string {
  return say(REWARD_HEADINGS[hash32(`${v.xp}:${rewardCount(v)}`) % REWARD_HEADINGS.length]);
}
