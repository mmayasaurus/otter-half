// What the hub may read of the Slate (spec 5.2): only the documented fields, and they are enough.
import { describe, expect, it } from 'vitest';
import { loadIndex } from '@/kits/rpg-content';
import type { OddJobDef } from '@/kits/rpg-engine';
import { ALDER, createFakeServer, seedCampaign, settle } from '@/kits/rpg-save/testing';
import { topUp } from './draw';
import type { BoardDoc } from './model';
import { jobsOf } from './normalize';
import { ctx, dayKey } from './testkit';

interface Item { id: string; title: string; regionId?: string }
/** A reader written from the contract alone. */
function read(board: Pick<BoardDoc, 'day' | 'jobs'> | undefined, quests: { questId: string; state: string; startedAt: number }[], today: string, title: (id: string) => string | undefined): Item[] {
  const flags = quests.filter((q) => q.questId.startsWith('tend.') && q.state === 'active').sort((a, b) => a.startedAt - b.startedAt).slice(0, 2)
    .map((q) => ({ id: q.questId, title: 'flag', regionId: q.questId.split('.')[1]! }));
  const jobs = (board?.jobs ?? []).flatMap((s) => { const t = title(s.jobId); return t ? [{ id: s.jobId, title: t }] : []; });
  return [...(!board || board.day < today ? [{ id: 'fresh', title: 'fresh chalk' }] : []), ...jobs, ...flags];
}

describe('the contract with the hub', () => {
  it('gives my jobs, the flags, and new chalk only when there is some', async () => {
    const content = await loadIndex(['ch0']);
    const { a } = seedCampaign(createFakeServer(), { content });
    await settle();
    const title = (id: string): string | undefined => content.get<OddJobDef>('oddJob', id)?.title;
    const real = { ...ctx(), jobs: jobsOf(content).filter((j) => !j.pair) };
    const board = topUp(undefined, ALDER.id, real);
    expect(read(undefined, [], dayKey(0), title).map((i) => i.id)).toEqual(['fresh']);
    const now = read(board, a.read.quests(), dayKey(0), title);
    expect(now).toHaveLength(3);
    expect(now.every((i) => i.title.length > 0)).toBe(true);
    expect(read(board, [], dayKey(1), title)[0]!.id).toBe('fresh');

    await a.rpg.questStep('tend.pebble-harbor.ch0-t-ladder.1', 'up');
    await a.rpg.questStep('ch0-q-sole-mates', 'start');
    await settle();
    expect(read(board, a.read.quests(), dayKey(0), title).filter((i) => i.regionId)).toEqual([{ id: 'tend.pebble-harbor.ch0-t-ladder.1', title: 'flag', regionId: 'pebble-harbor' }]);
  });
});
