// Shared by the tests: two otters, an easy clock, a notice and a post that pass every check.
import { createKit } from '../kit';
import type { Kit } from '../kit';
import type { Person } from '../platform';
import { createFakeRaft } from '../platform.fake';
import type { FakePhone, FakeRaftOptions } from '../platform.fake.types';
import type { FeedPost, Notice, NoticeInput } from '../types';

const otter = { fur: 'umber' } as unknown as Person['otter'];
export const ADA: Person = { id: 'ada000000001', name: 'Ada', color: '#c2553d', otter };
export const BO: Person = { id: 'bo0000000002', name: 'Bo', color: '#2f7f8f', otter };
/** Wednesday 10 June 2026, 12:00 UTC. */
export const NOON = Date.UTC(2026, 5, 10, 12);
export const MIN = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

export const turn = (over: Partial<NoticeInput> = {}): NoticeInput => ({
  to: 'partner', cls: 'turn', kind: 'match.turn', moduleId: 'word-dive', title: 'Your move in Word Dive',
  titleMany: '{n} moves in Word Dive', link: '/f/word-dive/m1', tag: 'm1', actionable: true, ...over,
});
export const note = (over: Partial<NoticeInput> = {}): NoticeInput => ({
  to: 'partner', cls: 'partner', kind: 'note.new', moduleId: 'us-notes', title: 'Ada tucked a note in a bottle', link: '/f/us-notes', ...over,
});
export const news = (over: Partial<NoticeInput> = {}): NoticeInput => ({
  to: 'both', cls: 'app', kind: 'season.beat', moduleId: 'meta-seasons', title: 'First frost reached the Cove', link: '/cove', tag: 'frost', ...over,
});
export const post = (over: Partial<FeedPost> = {}): FeedPost => ({
  kind: 'match.done', moduleId: 'word-dive', line: '{actors} finished a round of Word Dive',
  lineMany: '{actors} finished {n} rounds of Word Dive', actors: 'raft', ...over,
});

export function notice(over: Partial<Notice> = {}): Notice {
  return {
    id: 'n1', to: BO.id, from: ADA.id, cls: 'partner', kind: 'note.new', moduleId: 'us-notes', title: 'A note', displayTitle: 'A note',
    link: '/f/us-notes', actionable: false, sealed: false, count: 1, at: NOON, firstAt: NOON, ...over,
  };
}

export interface Pair { raft: ReturnType<typeof createFakeRaft>; a: Kit; b: Kit; pa: FakePhone; pb: FakePhone; stop(): void }

/** Two phones with their kits running and a toast host on each. */
export async function pair(opts: Partial<FakeRaftOptions> & { strict?: boolean } = {}): Promise<Pair> {
  const { strict = true, ...rest } = opts;
  const raft = createFakeRaft({ members: [ADA, BO], startAt: NOON, createdAt: NOON - 200 * DAY, ...rest });
  const boot = (phone: FakePhone): { kit: Kit; stop: () => void } => {
    const kit = createKit(phone, { strict: () => strict });
    const detach = kit.toasts.attach();
    const end = kit.runtime.start();
    return { kit, stop: () => { end(); detach(); } };
  };
  const one = boot(raft.a);
  const two = boot(raft.b);
  await raft.advance(2_000);
  return { raft, a: one.kit, b: two.kit, pa: raft.a, pb: raft.b, stop: () => { one.stop(); two.stop(); } };
}
