// The fallback for an SDK without sealed documents (spec 5.2): entries are ordinary shared documents, and the kit
// itself keeps the partner's answer back until I have sealed mine.
import { expect, it, vi } from 'vitest';
import { COLL, SEAL_MODE } from './config';
import { entryId, packId } from './ids';
import { idle } from './runtime';
import type { Runtime } from './runtime';
import { sealOn, unsealOn } from './sealed';
import { stepView } from './sealed-logic';
import type { AnySealed } from './sealed-logic';
import { readSession } from './session-docs';
import { createSessionOn } from './sessions';
import { FakeRaft } from './testing/fakeRaft';
import type { PackDoc } from './types';

vi.mock('./config', async (original) => ({ ...await original<typeof import('./config')>(), SEAL_MODE: 'honour' }));

it.each(['per-step', 'per-session'] as const)('reveals only to whoever has answered (%s)', async (reveal) => {
  expect(SEAL_MODE).toBe('honour');
  const raft = new FakeRaft();
  const [A, B] = [raft.a.runtime(), raft.b.runtime()];
  const settle = async (): Promise<void> => { await raft.settle(); await idle(); };
  const s = await createSessionOn(A, { moduleId: 'party-rather', mode: 'm', pace: 'async', reveal, config: {}, steps: ['x'] });
  const view = (rt: Runtime) => {
    const get = <T,>(id: string) => rt.ports.docs.get<T>(COLL.entries, id);
    return stepView(readSession(rt, s.id)!, 0, {
      own: get<AnySealed>(entryId(s.id, 0, rt.me)), their: get<AnySealed>(entryId(s.id, 0, rt.partner!)),
      ownPack: get<PackDoc>(packId(s.id, rt.me)), theirPack: get<PackDoc>(packId(s.id, rt.partner!)),
    }, rt.partner);
  };
  await sealOn(A, s.id, 0, 'first');
  await settle();
  const own = B.ports.docs.list(COLL.entries)[0]!;
  expect(own.locked, 'the document itself is open in this mode').toBe(false);
  expect(view(B)).toMatchObject({ partnerSealed: true, revealed: false });
  expect(view(B).partner).toBeUndefined();

  await unsealOn(A, s.id, 0);
  await settle();
  expect(view(B).partnerSealed).toBe(false);
  await sealOn(A, s.id, 0, 'second');
  await sealOn(B, s.id, 0, 'theirs');
  await settle();
  expect(view(A)).toMatchObject({ revealed: true, mine: { answer: 'second' }, partner: { answer: 'theirs' } });
  expect(view(B)).toMatchObject({ revealed: true, partner: { answer: 'second' } });
  await expect(unsealOn(A, s.id, 0)).rejects.toMatchObject({ code: 'too-late' });
});
