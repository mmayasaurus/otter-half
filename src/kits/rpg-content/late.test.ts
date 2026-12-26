import { expect, it } from 'vitest';
import type { ContentIndex } from '@/kits/rpg-engine';
import { explainSkill, loadIndex } from './index';

it('says what to do when somebody asks before the core is there, and answers afterwards', async () => {
  expect(() => explainSkill({} as ContentIndex, 'bw-slosh')).toThrow('explainSkill needs the core');
  expect(explainSkill(await loadIndex(), 'bw-slosh')).toHaveLength(2);
});
