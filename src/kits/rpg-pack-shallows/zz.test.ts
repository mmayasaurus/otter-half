import { expect, it } from 'vitest';
import { lintText } from '../rpg-content/testing/words';
import { strings } from './_walk.test-util';
import packs from './index';
it('z', () => { const o: string[] = []; for (const p of packs) for (const s of strings(p)) { const r = lintText(s.text, 'line', ['hero','star','me','partner']); if (r.length) o.push(`@@ ${r.join()} ${s.path} | ${s.text}`); } console.log(o.join('\n')); expect(o).toEqual([]); });
