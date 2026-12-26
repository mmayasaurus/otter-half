// What happens when both envelopes are in, or when one of us goes ahead. Every step is safe to run on two phones at once.
import type { ContentIndex, Id, MemberId } from '@/kits/rpg-engine';
import { RpgError, rpgLinks } from '@/kits/rpg-save';
import type { Campaign, RpgApi, RpgMomentsApi } from '@/kits/rpg-save';
import { FEED, say } from './content/copy';
import { ID, knackOf } from './core';
import type { KnackLevel } from './growth';
import { settleKnack, type Settled } from './pair';

export interface KnackDeps {
  rpg: Pick<RpgApi, 'pickKnack' | 'grant'>;
  moments: Pick<RpgMomentsApi, 'jointAct' | 'resolved' | 'bump' | 'post'>;
  index: ContentIndex;
}
export const knackTag = (level: KnackLevel): string => `knack.${level}`;

/** Both sealed. Resolves with how it went; rejects with `offline` while the server is out of reach. */
export async function openKnack(
  x: KnackDeps, camp: Pick<Campaign, 'seats' | 'swayHeldBy' | 'seed'>, level: KnackLevel, picks: { a: Id; b: Id },
): Promise<Settled | 'elsewhere'> {
  const { seats } = camp;
  if (!seats.b) throw new RpgError('invalid', 'a Knack takes two seats');
  const done = settleKnack({
    ...picks, seatA: seats.a, seatB: seats.b, sway: camp.swayHeldBy, seed: camp.seed, tier: (level / 8) as 1 | 2 | 3,
  });
  try {
    await x.rpg.pickKnack(level, done.winner, done.swayTo ? { swayTo: done.swayTo } : {});
  } catch (err) {
    // The other phone settling the same two picks is no conflict: the save takes the same Knack twice. `stale` means a different one
    // is already there, because somebody went ahead alone while the second envelope was on its way. That one stands.
    if (!(err instanceof RpgError) || err.reason !== 'stale') throw err;
    await x.moments.resolved(knackTag(level));
    return 'elsewhere';
  }
  await x.moments.jointAct(knackTag(level), ID);
  const r = await x.rpg.grant({}, knackTag(level));
  if (!r.duplicate) {
    if (done.how === 'in-sync') x.moments.bump('rpg.insync');
    const knack = knackOf(x.index, done.winner)?.name ?? 'A Pair Knack';
    await x.moments.post('knack', say(done.how === 'in-sync' ? FEED.knackSync : FEED.knackSplit, { knack }), {
      weight: 2, dedupeKey: `rpg.${knackTag(level)}`, link: rpgLinks.hero(undefined, 'knacks'),
    });
  }
  await x.moments.resolved(knackTag(level));
  return done;
}

/** My partner has said not to wait: my pick stands for the pair and the next split is theirs. */
export async function goWithMine(x: Pick<KnackDeps, 'rpg' | 'moments'>, level: KnackLevel, mine: Id, partnerId: MemberId): Promise<void> {
  await x.rpg.pickKnack(level, mine, { swayTo: partnerId });
  await x.moments.resolved(knackTag(level));
}
