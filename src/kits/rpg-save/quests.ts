// Flags, side-errand steps, the Yarn and the codex: plain writes that both phones may make at once, also offline.
import type { MemberId } from '@/kits/rpg-engine';
import { checkFlag } from './bundle';
import { DOC_V } from './constants';
import { countOps, myId, yarnOp } from './ctx';
import type { Ctx } from './ctx';
import { RpgError } from './errors';
import type { CodexKind, RpgApi } from './types';

const ID = /^[A-Za-z0-9._-]{1,60}$/;
const checkId = (id: string): string => {
  if (!ID.test(id)) throw new RpgError('invalid', `id "${id}"`);
  return id;
};

export function questsApi(x: Ctx): Pick<RpgApi, 'setFlag' | 'bumpFlag' | 'questStep' | 'say' | 'discover'> {
  const { store, env, read } = x;
  return {
    async setFlag(chapterId, flag, n = 1) {
      await store.loadAll();
      await store.plain([store.merge('flags', checkId(chapterId), { v: DOC_V.flags, chapterId, flags: { [checkFlag(flag)]: Math.trunc(n) } })]);
    },
    async bumpFlag(chapterId, flag, by = 1) {
      await store.loadAll();
      const id = checkId(chapterId);
      await store.plain(countOps(x, 'flags', id, { chapterId: id }, `flags.${checkFlag(flag)}`, Math.trunc(by)));
    },
    async questStep(questId, stepId, o = {}) {
      const me: MemberId = myId(x);
      await store.loadAll();
      checkId(questId);
      if (!/^[A-Za-z0-9_-]{1,60}$/.test(stepId)) throw new RpgError('invalid', `step "${stepId}"`);
      const quest = read.quest(questId);
      const at = env.now();
      const fresh = !quest?.steps[stepId];
      const finish = Boolean(o.done) && quest?.state !== 'done';
      if (quest && !fresh && !finish) return;
      await store.plain([store.merge('quests', questId, {
        v: DOC_V.quests, questId, ...(quest ? {} : { startedAt: at }),
        ...(finish ? { state: 'done', doneAt: at } : quest ? {} : { state: 'active' }),
        steps: fresh ? { [stepId]: { doneAt: at, by: o.by ?? me } } : {},
      })]);
    },
    async say(entry) {
      await store.loadAll();
      if (!entry.kind) throw new RpgError('invalid', 'a Yarn kind');
      await store.plain([yarnOp(x, entry).op]);
    },
    async discover(kind: CodexKind, id, by) {
      const me = myId(x);
      await store.loadAll();
      const docId = checkId(`${kind}.${id}`);
      const first = !store.get('codex', docId);
      await store.plain(countOps(x, 'codex', docId, { kind, id, firstAt: env.now(), by: by ?? me }, 'count', 1));
      return { first };
    },
  };
}
