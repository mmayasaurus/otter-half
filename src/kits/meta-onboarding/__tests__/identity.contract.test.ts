import { describe } from 'vitest';
import { identityContractSuite } from '../testing/contract';
import { FakeServer } from '../testing/server';

describe('identity contract: the in-memory server', () => {
  identityContractSuite(() => {
    const s = new FakeServer();
    return {
      create: async (name, me) => s.createRaft(name, me),
      mint: async (raft) => s.mint(raft),
      peek: async (code) => s.peek(code),
      join: async (code, me, attempt) => s.join(code, me, attempt),
      confirm: async (raft, member) => s.confirm(raft, member),
      remove: async (raft, member) => s.remove(raft, member),
      members: async (raft) => s.must(raft).members.map((m) => m.id),
      advance: async (ms) => s.advance(ms),
    };
  });
});
