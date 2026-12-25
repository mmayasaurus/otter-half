import { describe, expect, it } from 'vitest';
import type { CareItem } from '@/kits/pet-cove-kit';
import { TEMPLATES, template } from '../content/templates';
import { blankDraft, draftOf, itemInput, problemOf, scheduleOf } from './form';

describe('the editor', () => {
  it('starts from a template and keeps its rhythm', () => {
    for (const t of TEMPLATES) expect(scheduleOf(blankDraft(t)), t.id).toEqual(t.schedule);
    expect(itemInput({ ...blankDraft(template('move-stretch')), tiny: ' One roll ' }, 'a')).toMatchObject({
      owner: 'raft', module: 'pet-holdfasts', mode: 'parallel', kind: 'movement', share: 'full', tiny: undefined, per: { a: { tiny: 'One roll', perDay: 1 } },
    });
  });
  it('takes a prefill, but not nonsense', () => {
    expect(blankDraft(undefined, { title: 'x'.repeat(90), icon: '🐟', mode: 'side-by-side' })).toMatchObject({ icon: '🐟', mode: 'side-by-side', title: 'x'.repeat(60) });
    expect(blankDraft(undefined, { mode: 'mine' }).mode).toBe('parallel');
    expect(itemInput({ ...blankDraft(undefined, { title: 'T', mode: 'side-by-side' }), tiny: 't' }, 'a')).toMatchObject({ kind: 'ritual', tiny: 't', per: undefined });
    expect(itemInput(blankDraft(undefined, { title: 'T' }), 'a').kind).toBe('goal');
  });
  it('knows what is still needed', () => {
    const d = blankDraft(undefined, { title: 'T' });
    expect(problemOf(d)).toBeNull();
    expect(problemOf({ ...d, title: '  ' })).toBe('title');
    expect(problemOf({ ...d, when: 'weekdays', weekdays: [] })).toBe('days');
  });
  it('edits an item without touching my partner’s size', () => {
    const item: CareItem = { id: 'i', owner: 'raft', mode: 'parallel', module: 'pet-holdfasts', title: 'T', icon: '🌱', kind: 'rest', schedule: { kind: 'daily' }, share: 'full', createdAt: 1, acceptedBy: ['a', 'b'], per: { b: { tiny: 'theirs' }, a: { tiny: 'mine', perDay: 2 } } };
    const d = draftOf(item, 'a');
    expect(d).toMatchObject({ tiny: 'mine', perDay: 2, when: 'daily' });
    expect(itemInput({ ...d, title: 'U' }, 'a', item)).toMatchObject({ id: 'i', title: 'U', kind: 'rest', per: { b: { tiny: 'theirs' }, a: { tiny: 'mine', perDay: 2 } } });
  });
});
