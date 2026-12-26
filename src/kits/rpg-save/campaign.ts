// The campaign document, Tenders, orders, settings, the Sway, Pair Knacks, tied lines and stars.
import { ENGINE_V, levelFromXp } from '@/kits/rpg-engine';
import type { HeroBuild, Id, MemberId, StandingOrders } from '@/kits/rpg-engine';
import type { BatchOp } from '@/core/sdk';
import { DOC_V, STEPS_PER_DAY } from './constants';
import { counterOps, loadContent, myId, theCampaign, yarnOp } from './ctx';
import type { Ctx } from './ctx';
import type { ChapterInfo, Env } from './env';
import { RpgError } from './errors';
import { ordersFor, seatOf } from './party';
import { clip, t } from './strings';
import type { AssistsDoc, Campaign, HeroDoc, OrdersDoc, RpgApi, Seat, StepsDoc } from './types';

const HERO_NAME_MAX = 24;
const STAR_NAME_MAX = 24;

export function newCampaign(env: Env, me: MemberId): Campaign {
  const first = [...env.content.chapters].sort((a, b) => a.index - b.index)[0];
  if (!first) throw new RpgError('not-available', 'no chapters');
  return {
    v: DOC_V.campaign, seed: `c-${env.newId()}`, engineV: ENGINE_V, contentV: env.content.contentV, minClientV: 1,
    createdAt: env.now(), createdBy: me, seats: { a: me, b: null }, chapterId: first.id, phase: 'prologue',
    expeditionId: null, farExpeditionId: null, farCount: 0, expeditionsDone: {}, partyXp: 0, knacks: [], swayHeldBy: null,
    pity: {}, linesTied: [], stars: [],
    settings: { pace: 'daily', tuning: 'standard', openTable: false, dontWaitFor: [] },
  };
}

/** Pure: the campaign once this chapter's line is tied, or null when there is nothing to change. */
export function applyTie(camp: Campaign, chapterId: Id, chapters: readonly ChapterInfo[]): Campaign | null {
  if (camp.linesTied.includes(chapterId) || chapterId !== camp.chapterId) return null;
  const here = chapters.find((c) => c.id === chapterId);
  const next = here && chapters.find((c) => c.index === here.index + 1);
  const tied = { ...camp, linesTied: [...camp.linesTied, chapterId], expeditionId: null };
  return next?.available ? { ...tied, chapterId: next.id, phase: 'chapter' } : { ...tied, phase: 'tending' };
}

/** Pure: a party that was tending the tied lines sets out again once the next chapter is in the build. */
export function resumeStory(camp: Campaign, chapters: readonly ChapterInfo[]): Campaign | null {
  if (camp.phase !== 'tending' || !camp.linesTied.includes(camp.chapterId)) return null;
  const here = chapters.find((c) => c.id === camp.chapterId);
  const next = here && chapters.find((c) => c.index === here.index + 1);
  return next?.available ? { ...camp, chapterId: next.id, phase: 'chapter' } : null;
}

/** The writes that go with a tied line. */
export const tieOps = (x: Ctx, chapterId: Id, by: MemberId | 'both'): BatchOp[] =>
  [...counterOps(x, 'rpg.chapters', 1), yarnOp(x, { by, kind: 'line.tied', chapterId, data: { chapterId } }).op];

export function afterTie(x: Ctx, chapterId: Id): void {
  x.env.port.mirrorStat('rpg.chapters', 1);
  x.emit({ t: 'line-tied', chapterId });
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

type Part = Pick<RpgApi, 'createCampaign' | 'createHero' | 'updateHero' | 'setOrders' | 'setSettings' | 'pickKnack' | 'passSway'
  | 'tieLine' | 'nameStar'>;

export function campaignApi(x: Ctx): Part {
  const { store, env, read } = x;

  /** Compare-and-set on the campaign; `change` returns null to leave it alone. */
  const editCampaign = (change: (c: Campaign) => Campaign | null, extra: () => BatchOp[] = () => [], after?: () => unknown): Promise<void> =>
    store.tx<void>({
      derive: () => {
        const camp = theCampaign(x);
        const next = change(camp.data);
        if (!next || same(next, camp.data)) return { ops: [], result: undefined };
        return { ops: [store.cas('campaign', 'main', next, camp), ...extra()], result: undefined, after };
      },
    });

  function checkMember(id: MemberId | null): void {
    if (id !== null && id !== read.me() && id !== read.partner()) throw new RpgError('invalid', 'not a member');
  }

  const createCampaign: Part['createCampaign'] = async () => {
    const me = myId(x);
    return store.tx<void>({
      derive: () => (store.read('campaign', 'main')
        ? { ops: [], result: undefined }
        : { ops: [store.cas('campaign', 'main', newCampaign(env, me), undefined)], result: undefined }),
    });
  };

  return {
    createCampaign,
    async createHero(b) {
      const me = myId(x);
      const name = clip(b.name ?? '', HERO_NAME_MAX);
      if (!name || !b.calling || (b.skillIds?.length ?? 0) > 4) throw new RpgError('invalid', 'a Tender needs a name and a Calling');
      await createCampaign();
      const c = await loadContent(x);
      if (!c.has('calling', b.calling)) throw new RpgError('invalid', `calling "${b.calling}"`);
      await store.tx<void>({
        derive: () => {
          if (store.read('heroes', me)) return { ops: [], result: undefined };
          const camp = theCampaign(x);
          let seat: Seat | null = seatOf(camp.data, me);
          const ops: BatchOp[] = [];
          if (!seat) {
            if (camp.data.seats.b) throw new RpgError('full', 'both seats are taken');
            seat = 'b';
            ops.push(store.cas('campaign', 'main', { ...camp.data, seats: { ...camp.data.seats, b: me } }, camp));
          }
          const at = env.now();
          const level = levelFromXp(camp.data.partyXp).level;
          const hero: HeroDoc = { ...b, v: DOC_V.heroes, memberId: me, name, equip: {}, seat, createdAt: at };
          const orders: OrdersDoc = { v: DOC_V.orders, memberId: me, orders: ordersFor(env.content, c, b, level), updatedAt: at };
          const steps: StepsDoc = { v: DOC_V.steps, memberId: me, banked: STEPS_PER_DAY, day: env.port.today(), spent: 0 };
          const assists: AssistsDoc = { v: DOC_V.assists, memberId: me, tokens: [] };
          ops.push(
            store.cas('heroes', me, hero, undefined), store.set('orders', me, orders),
            store.cas('steps', me, steps, store.read('steps', me)), store.cas('assists', me, assists, store.read('assists', me)),
            yarnOp(x, { by: me, kind: 'hero.sworn', chapterId: camp.data.chapterId, data: { name, calling: b.calling } }).op,
          );
          return {
            ops, result: undefined,
            after: () => x.moments.post('hero', t('feed.hero', { hero: name }), {
              weight: 2, dedupeKey: `rpg.hero.${me}`, link: x.links.hero(me),
            }),
          };
        },
      });
    },
    async updateHero(patch) {
      const me = myId(x);
      if (patch.skillIds && patch.skillIds.length > 4) throw new RpgError('invalid', 'four skills at most');
      if (patch.name !== undefined && !patch.name.trim()) throw new RpgError('invalid', 'a name');
      return store.tx<void>({
        derive: () => {
          const was = store.read<HeroDoc>('heroes', me);
          if (!was) throw new RpgError('not-found', 'no Tender yet');
          const allowed: Partial<HeroBuild> = {};
          for (const key of ['look', 'temperaments', 'traits', 'skillIds', 'knownSkillIds', 'path'] as const) {
            if (patch[key] !== undefined) Object.assign(allowed, { [key]: patch[key] });
          }
          if (patch.name !== undefined) allowed.name = clip(patch.name, HERO_NAME_MAX);
          const next = { ...was.data, ...allowed };
          return { ops: same(next, was.data) ? [] : [store.cas('heroes', me, next, was)], result: undefined };
        },
      });
    },
    async setOrders(o: StandingOrders) {
      const me = myId(x);
      if (!Array.isArray(o?.rules)) throw new RpgError('invalid', 'orders');
      await store.plain([store.set('orders', me, { v: DOC_V.orders, memberId: me, orders: o, updatedAt: env.now() } satisfies OrdersDoc)]);
    },
    async setSettings(p) {
      const me = myId(x);
      return editCampaign((camp) => {
        const s = { ...camp.settings };
        if (p.pace !== undefined) s.pace = p.pace;
        if (p.tuning !== undefined) s.tuning = p.tuning;
        if (p.openTable !== undefined) s.openTable = p.openTable;
        if (p.dontWaitForMe !== undefined) {
          const others = s.dontWaitFor.filter((id) => id !== me);
          s.dontWaitFor = p.dontWaitForMe ? [...others, me] : others;
        }
        return { ...camp, settings: s };
      });
    },
    async pickKnack(level, knackId, o = {}) {
      const index = [8, 16, 24].indexOf(level);
      if (index < 0) throw new RpgError('invalid', 'a Pair Knack comes at level 8, 16 and 24');
      if (o.swayTo !== undefined) checkMember(o.swayTo);
      const c = await loadContent(x);
      if (!c.has('knack', knackId)) throw new RpgError('invalid', `knack "${knackId}"`);
      await editCampaign((camp) => {
        if (levelFromXp(camp.partyXp).level < level) throw new RpgError('not-available', `party level ${level}`);
        if (camp.knacks[index] === knackId) return null;
        if (camp.knacks[index] !== undefined) throw new RpgError('stale', 'already chosen');
        if (camp.knacks.length < index) throw new RpgError('invalid', 'an earlier Knack comes first');
        return { ...camp, knacks: [...camp.knacks, knackId], ...(o.swayTo !== undefined ? { swayHeldBy: o.swayTo } : {}) };
      });
    },
    async passSway(to) {
      checkMember(to);
      await editCampaign((camp) => ({ ...camp, swayHeldBy: to }));
    },
    async tieLine(chapterId) {
      const me = myId(x);
      return editCampaign((camp) => {
        if (camp.linesTied.includes(chapterId)) return null;
        if (camp.chapterId !== chapterId) throw new RpgError('stale', 'not the current chapter');
        return applyTie(camp, chapterId, env.content.chapters);
      }, () => tieOps(x, chapterId, me), () => afterTie(x, chapterId));
    },
    async nameStar(chapterId, name) {
      const me = myId(x);
      const label = name.trim();
      if (!label || Array.from(label).length > STAR_NAME_MAX) throw new RpgError('invalid', 'a star takes 1 to 24 characters');
      const id = `star-${chapterId}`;
      await editCampaign((camp) => {
        if (!camp.linesTied.includes(chapterId)) throw new RpgError('not-available', 'that line is not tied yet');
        const named = camp.stars.find((s) => s.id === id);
        if (named?.name === label) return null;
        if (named) throw new RpgError('stale', 'this star has a name');
        return { ...camp, stars: [...camp.stars, { id, name: label, chapterId, by: me, at: env.now() }] };
      }, () => [yarnOp(x, { by: me, kind: 'star.named', chapterId, data: { chapterId, name: label } }).op]);
    },
  };
}
