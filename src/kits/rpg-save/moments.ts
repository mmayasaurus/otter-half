// The only calls features make toward the platform: rewards, notices, the feed and the shared counters.
import type { BatchOp } from '@/core/sdk';
import { hash32 } from '@/kits/rpg-engine';
import type { MemberId } from '@/kits/rpg-engine';
import { DOC_V } from './constants';
import { counterOps } from './ctx';
import type { Ctx } from './ctx';
import { RpgError } from './errors';
import { NO_REWARD } from './port';
import { asRpgError } from './store';
import { STRINGS, clip, t } from './strings';
import type { ExpeditionDoc, ReceiptDoc, RewardReceipt, RpgMomentsApi, RunDoc, TimerDoc } from './types';

export const NOTICE_TITLE_MAX = 60;
export const NOTICE_BODY_MAX = 120;
export const FEED_LINE_MAX = 90;
const HOME = 'rpg-hub';
const LEVEL_REWARDS = [10, 20, 30];

export type Moments = ReturnType<typeof createMoments>;

export function createMoments(x: Omit<Ctx, 'moments'>) {
  const { env, store, read, links } = x;
  const { port } = env;

  const moduleOf = (link: string | undefined): string => (link ? links.parse(link)?.moduleId : undefined) ?? HOME;
  /** Everything here is a follow-up: with an older build on screen it stays silent, like every other write. */
  const quiet = (): boolean => store.needsUpdate();
  const heroName = (): string => clip(read.hero(read.me())?.name ?? env.crew().me?.name ?? '', 24);
  const markClaim = (name: string): BatchOp | null => {
    const me = read.me();
    return me ? store.merge('receipts', `claims.${me}`, {
      v: DOC_V.receipts, key: `claims.${me}`, kind: 'claims', at: env.now(), by: me, done: { [name]: env.now() },
    }) : null;
  };

  /** Asks for one of my milestone rewards and remembers it. */
  async function claimMilestone(kind: 'chapter' | 'finale' | 'level', source: string, mark: string): Promise<void> {
    await port.grantKey(`milestone.rpg.${kind}`, source, HOME);
    const op = markClaim(mark);
    if (op) await store.plain([op]);
  }

  /** Pays my half of a noted pair and marks it. */
  async function claimJoint(key: string): Promise<RewardReceipt> {
    const me = read.me();
    const joint = store.get<ReceiptDoc>('receipts', key)?.joint;
    if (!me || !joint || !joint.members.includes(me)) return NO_REWARD;
    const complete = joint.members.every((m) => m === me || joint.claimed[m] !== undefined);
    const paid = await port.pairHalf(joint.pairId, joint.moduleId, complete);
    if (joint.claimed[me] === undefined) await store.plain([store.merge('receipts', key, { joint: { claimed: { [me]: env.now() } } })]);
    return paid;
  }

  /** Is what this notice asked for over? `null`: only whoever sent it can tell. */
  function isOver(tag: string, { kind, to }: { kind: string; to: MemberId }): boolean | null {
    if (tag.startsWith('route.')) {
      const e = store.get<ExpeditionDoc>('expeditions', tag.slice('route.'.length));
      return !e || e.status !== 'active' || e.openRunId !== null || read.routePick(e.id, e.at ?? null, to) !== undefined;
    }
    if (kind === 'two-key') return store.get<TimerDoc>('timers', tag)?.status !== 'running';
    const run = store.get<RunDoc>('runs', tag);
    return run ? run.status === 'done' : null;
  }
  /** Notices to me that outlived their cause: one sent while the other phone was already moving on. */
  async function clearSpent(): Promise<void> {
    const me = read.me();
    for (const { data: r } of store.list<ReceiptDoc>('receipts')) {
      const tag = r.key.slice('notice.'.length);
      if (r.kind === 'notice' && r.notice?.open && r.notice.to === me && isOver(tag, r.notice)) await api.resolved(tag);
    }
  }

  const post: RpgMomentsApi['post'] = async (kind, line, o = {}) => {
    const me = read.me();
    if (!me || quiet()) return;
    await port.feed({
      kind: kind.startsWith('rpg.') ? kind : `rpg.${kind}`, moduleId: moduleOf(o.link), line: clip(line, FEED_LINE_MAX),
      weight: o.weight ?? 1, dedupeKey: o.dedupeKey ?? `rpg.${kind}.${port.today()}`, actors: 'raft', ...(o.link ? { link: o.link } : {}),
    });
  };

  const api: RpgMomentsApi = {
    async nodeDone(runId, moduleId) {
      const me = read.me();
      await store.loadAll();
      const r = store.get<ReceiptDoc>('receipts', `run.${runId}`)?.receipt;
      if (!me || !r?.took.includes(me) || quiet()) return NO_REWARD;
      const paid = await port.grantKey('quest.scene', runId, moduleId);
      await port.stampQuestDay(moduleId);
      port.recordPlay(moduleId, { vs: r.joint ? 'partner' : 'solo', mode: read.run(runId)?.kind ?? 'scene', key: `rpg.${runId}` });
      return paid;
    },
    async dayDone(moduleId) {
      if (!read.me() || quiet()) return NO_REWARD;
      const paid = await port.grantKey('quest.scene', `day.${moduleId}.${port.today()}`, moduleId);
      await port.stampQuestDay(moduleId);
      return paid;
    },
    async jointAct(pairId, moduleId) {
      await store.loadAll();
      const me = read.me();
      const members = read.realMembers();
      if (!me || members.length < 2 || !members.includes(me) || quiet()) return NO_REWARD;
      const key = `joint.${pairId}`;
      if (!store.get('receipts', key)) {
        try {
          await store.tx<void>({
            key, hit: () => undefined,
            derive: () => ({ ops: [store.receipt(key, 'joint', { joint: { pairId, moduleId, members, claimed: {} } })], result: undefined }),
          });
        } catch (err) {
          const e = asRpgError(err);
          if (!(e instanceof RpgError) || e.reason === 'invalid') throw e;
          if (!store.get('receipts', key)) return NO_REWARD; // offline: the caller may ask again
        }
      }
      return claimJoint(key);
    },
    firstTry: async (moduleId) => (quiet() ? NO_REWARD : port.grantKey('first.try', moduleId, moduleId)),
    async milestone(id, n) {
      if (quiet()) return;
      if (id === 'chapter') {
        const chapterId = String(n ?? read.campaign()?.chapterId ?? '');
        await post('chapter', STRINGS['feed.chapter'], { weight: 3, dedupeKey: `rpg.chapter.${chapterId}`, link: links.hub() });
        await claimMilestone('chapter', chapterId, `chapter.${chapterId}`);
      } else if (id === 'finale') {
        await post('finale', STRINGS['feed.finale'], { weight: 3, dedupeKey: 'rpg.finale', link: links.hub() });
        await claimMilestone('finale', 'finale', 'finale');
      } else if (id === 'level') {
        const level = Number(n);
        if (!(level > 0) || level % 5 !== 0) return;
        await post('level', t('feed.level', { n: level }), { weight: 2, dedupeKey: `rpg.level.${level}`, link: links.hero() });
        if (LEVEL_REWARDS.includes(level)) await claimMilestone('level', `level.${level}`, `level.${level}`);
      } else {
        await post('splice-book', STRINGS['feed.splice-book'], { weight: 2, dedupeKey: 'rpg.splice-book', link: links.yarn() });
      }
    },
    async waiting(kind, tag, link) {
      const to: MemberId | null = read.partner();
      const me = read.me();
      if (!to || !me || quiet()) return;
      const key = `notice.${tag}`;
      const note = store.get<ReceiptDoc>('receipts', key)?.notice;
      if (note?.open && note.kind === kind && note.to === to) return;
      const at = env.now();
      const doc: ReceiptDoc = { v: DOC_V.receipts, key, kind: 'notice', at, by: me, notice: { kind, to, at, open: true } };
      // the note is visible on this phone in the same tick, so three quick calls send one notice
      await store.plain([store.set('receipts', key, doc)]);
      const hero = heroName();
      await port.notice({
        cls: 'turn', kind: `rpg.${kind}`, moduleId: moduleOf(link), title: clip(STRINGS[`notice.${kind}.title`], NOTICE_TITLE_MAX),
        body: clip(t(`notice.${kind}.body`, { hero }), NOTICE_BODY_MAX), link, tag: `rpg.${tag}`,
      });
      // they may have opened the way, or finished, while this was being sent
      if (isOver(tag, { kind, to })) await api.resolved(tag);
    },
    async resolved(tag) {
      if (quiet()) return;
      const key = `notice.${tag}`;
      const note = store.get<ReceiptDoc>('receipts', key)?.notice;
      await port.resolveNotice(`rpg.${tag}`);
      if (note?.open) await store.plain([store.merge('receipts', key, { notice: { open: false } })]);
    },
    async tell(kind, o) {
      if (!read.partner() || quiet()) return;
      await port.notice({
        cls: kind === 'gift' || kind === 'waymark' ? 'partner' : 'app', kind: `rpg.${kind}`, moduleId: moduleOf(o.link),
        title: clip(STRINGS[`tell.${kind}.title`], NOTICE_TITLE_MAX), body: clip(o.line, NOTICE_BODY_MAX), link: o.link,
        tag: `rpg.${kind}.${hash32(o.link).toString(36)}`,
      });
    },
    post,
    bump(stat, n = 1) {
      const by = Math.floor(n);
      if (!(by > 0) || quiet()) return;
      store.plain(counterOps(x, stat, by)).then(() => port.mirrorStat(stat, by)).catch(() => undefined);
    },
    async spendShells(amount, moduleId, itemRef, key) {
      store.assertWritable(); // Shells never go for something this build may not write down
      return port.spendShells(amount, moduleId, itemRef, key ?? `rpg.${env.newId()}`);
    },
  };
  return { api, claimJoint, claimMilestone, clearSpent, heroName };
}
