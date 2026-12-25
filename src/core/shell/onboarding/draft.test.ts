import { describe, expect, it } from 'vitest';
import { cleanName, clearDraft, getDraft, patchDraft, raftNameIdeas } from './draft';

describe('onboarding draft', () => {
  it('cleans names', () => {
    expect(cleanName('  Sam   Rivers ')).toBe('Sam Rivers');
    expect(cleanName('x'.repeat(40))).toHaveLength(24);
    expect(cleanName('   ')).toBe('');
  });
  it('suggests Raft names', () => {
    expect(raftNameIdeas('Sam Rivers')).toContain('Sam & co.');
    expect(raftNameIdeas('')).toEqual(['Our Raft', 'The Float', 'Kelp Corner', 'Two Otters']);
  });
  it('patches and clears (memory fallback without storage)', () => {
    clearDraft();
    expect(getDraft().name).toBe('');
    patchDraft({ name: 'Sam', joinCode: 'K7MQ2X' });
    expect(getDraft()).toMatchObject({ name: 'Sam', joinCode: 'K7MQ2X', raftName: '' });
    patchDraft({ raftName: 'Our Raft' });
    expect(getDraft()).toMatchObject({ name: 'Sam', raftName: 'Our Raft' });
    clearDraft();
    expect(getDraft()).toMatchObject({ name: '', joinCode: '' });
  });
});
