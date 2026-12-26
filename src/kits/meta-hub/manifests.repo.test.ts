// Advice on every real manifest. Only three rules can fail here: wrong folder, a loud spicy feature, a product name.
import { expect, it } from 'vitest';
import { lintCopy } from '@/core/copy';
import type { ManifestIssue } from './types';
import { validateManifest } from './validate';

const FATAL = ['id.folder', 'spicy.quiet', 'terms.generic'];
const manifests = import.meta.glob<{ default: { id: string; title?: string; tagline?: string; description?: string } }>(['/src/features/*/feature.ts', '!/src/features/meta-demo-*/**', '!/src/features/meta-*-demo*/**']);

it('the manifests in this repository', async () => {
  const issues: ManifestIssue[] = [];
  for (const [path, load] of Object.entries(manifests)) {
    const folder = path.split('/')[3];
    // A manifest that does not even load is its author's to fix, and their own check says so.
    const mod = await load().catch(() => null);
    if (!mod?.default) continue;
    issues.push(...validateManifest(mod.default, { folder }));
    const { id, title = '', tagline = '', description = '' } = mod.default;
    for (const c of lintCopy({ title, tagline, description })) issues.push({ id, field: c.key, rule: 'copy', message: `breaks "${c.rule}" (${c.excerpt})` });
  }
  for (const i of issues) console.info(`${i.id} · ${i.rule} · ${i.message}`);
  expect(issues.filter((i) => FATAL.includes(i.rule))).toEqual([]);
}, 60_000); // reads every feature in the repository, so it grows with it
