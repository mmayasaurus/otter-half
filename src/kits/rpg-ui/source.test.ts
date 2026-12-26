import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const files = (fs.readdirSync(HERE, { recursive: true }) as string[]).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$|^testkit/.test(f)).map((f) => f.replaceAll('\\', '/'));
/** Code without comments, so a comment may name what the code may not use. */
const code = (f: string): string => fs.readFileSync(path.join(HERE, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const find = (list: string[], re: RegExp): string[] => list.filter((f) => re.test(code(f)));
const kit = files.filter((f) => !/^(gallery|dev)\//.test(f));

it('sees the kit', () => expect(kit.length).toBeGreaterThan(20));
it('keeps the shared world out of the kit', () => {
  expect(find(kit, /@\/core\/(sdk|services)|@\/kits\/rpg-art-world/)).toEqual([]);
  expect(find(kit, /(?<![.\w'-])(db|useDoc|useCollection|channel|useChannel|usePresence|useMe|usePartner|now)\s*[.(]/)).toEqual([]);
});
it('imports only what the spec allows', () => {
  const from = new Set(kit.flatMap((f) => [...code(f).matchAll(/from '(@\/[^']+)'/g)].map((m) => m[1])));
  expect([...from].sort()).toEqual(['@/core/fx', '@/core/nav', '@/core/prefs', '@/core/rewards', '@/core/ui', '@/kits/rpg-art', '@/kits/rpg-engine']);
  expect(find(kit, /@\/core\/nav/)).toEqual(['RpgScreen.tsx']);
  expect(find(kit, /@\/core\/rewards/)).toEqual(['RewardSummary.tsx']);
  expect(code('RewardSummary.tsx')).toContain("import { RewardChips } from '@/core/rewards'");
});
it('never rolls, reads the clock, injects markup or tells how long ago', () => {
  expect(find(files, /Math\.random|Date\.now|new Date|dangerouslySetInnerHTML|TimeAgo|formatRelative/)).toEqual([]);
});
it('gates everything that moves behind the rpgu-a- prefix', () => {
  const css = fs.readFileSync(path.join(HERE, 'rpg-ui.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const moving = [...css.split('@keyframes')[0].matchAll(/([^{}]+)\{[^{}]*\b(?:animation|transition)\s*:/g)].map((m) => m[1].trim());
  expect(moving.length).toBeGreaterThan(15);
  expect(moving.filter((sel) => !sel.startsWith('.rpgu-a-') && sel !== '.rpgu-fade')).toEqual([]);
});
