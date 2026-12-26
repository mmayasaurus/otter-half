// Unit tests for the pure helpers behind the tooling.  Run: node --test scripts/test/*.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { checkFileImports, findImports } from '../lib/boundaries.mjs';
import { planRun } from '../lib/harness.mjs';
import { extractPair, neighbourNoise, settledPrefs } from '../lib/pw.mjs';
import { groupByOwner, ownerOf, parseTsc, splitByTarget } from '../lib/tsdiag.mjs';
import { ROOT, formatBytes, formatMs, intOption, parseArgs, patience, resolveTarget, rmrf, slug, uniqueTag } from '../lib/util.mjs';

test('parseArgs: flags, values, positionals and errors', () => {
  assert.deepEqual(parseArgs(['us-lists', '--hd', '--w', '360', '--theme=dark'], { hd: 'boolean', w: 'string', theme: 'string' }), { _: ['us-lists'], hd: true, w: '360', theme: 'dark' });
  assert.deepEqual(parseArgs(['a', '--', '--not-an-option'], {}), { _: ['a', '--not-an-option'] });
  assert.throws(() => parseArgs(['--nope'], {}), /unknown option --nope/);
  assert.throws(() => parseArgs(['--w'], { w: 'string' }), /needs a value/);
  assert.throws(() => parseArgs(['--w', '--hd'], { w: 'string', hd: 'boolean' }), /needs a value/);
  assert.throws(() => parseArgs(['--hd=1'], { hd: 'boolean' }), /does not take a value/);
  assert.equal(intOption('360', 'w', { min: 280, max: 1600 }), 360);
  assert.throws(() => intOption('abc', 'w'), /whole number/);
  assert.throws(() => intOption('10', 'w', { min: 280 }), /whole number/);
});

test('formatting helpers', () => {
  assert.equal(formatMs(820), '820ms');
  assert.equal(formatMs(4321), '4.3s');
  assert.equal(formatMs(125_000), '2m05s');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 kB');
  assert.equal(formatBytes(3 * 1024 * 1024), '3.00 MB');
  assert.equal(slug('A adds an item, B sees it live!'), 'a-adds-an-item-b-sees-it-live');
  assert.equal(slug('***'), 'shot');
  assert.ok(slug('x'.repeat(200)).length <= 48);
});

test('resolveTarget: ids, core areas, paths, files and helpful errors', () => {
  const root = path.join(ROOT, '.tmp', 'tooling', `resolve-${uniqueTag()}`);
  for (const dir of ['src/features/us-lists', 'src/features/us-lists-plus', 'src/kits/word-kit', 'src/core/ui', 'worker/src']) fs.mkdirSync(path.join(root, dir), { recursive: true });
  fs.writeFileSync(path.join(root, 'src/core/nav.ts'), '');
  fs.writeFileSync(path.join(root, 'src/features/us-lists/logic.ts'), '');
  const r = (input) => resolveTarget(input, { root, cwd: root });

  assert.deepEqual(r('us-lists'), { kind: 'feature', id: 'us-lists', abs: path.join(root, 'src/features/us-lists'), rel: 'src/features/us-lists', isFile: false });
  assert.equal(r('word-kit').kind, 'kit');
  assert.equal(r('ui').kind, 'core');
  assert.equal(r('src/core/ui/').kind, 'core');
  assert.equal(r('src/features/us-lists').id, 'us-lists');
  assert.deepEqual([r('src/core/nav.ts').kind, r('src/core/nav.ts').isFile], ['path', true]);
  assert.deepEqual([r('src/features/us-lists/logic.ts').kind, r('src/features/us-lists/logic.ts').isFile], ['path', true]);
  assert.deepEqual([r('worker/src').kind, r('worker/src').id], ['path', 'worker/src']);
  assert.equal(resolveTarget('us-lists', { root, cwd: path.join(root, 'worker') }).kind, 'feature', 'ids resolve from any working directory');
  assert.throws(() => r('us-list'), /Did you mean: us-lists/);
  assert.throws(() => r(''), /missing module id/);
  assert.throws(() => r('../outside'), /cannot find/);
  rmrf(root);
});

test('parseTsc: located, multi-line and global diagnostics', () => {
  const cwd = '/repo';
  const out = [
    "src/features/a/App.tsx(4,7): error TS2322: Type 'number' is not assignable to type 'string'.",
    "src/kits/k/index.ts(6,59): error TS2322: Type '{ a: number; }' is not assignable to type '{ a: string; }'.",
    "  The types of 'a' are incompatible between these types.",
    "    Type 'number' is not assignable to type 'string'.",
    "error TS18003: No inputs were found in config file 'x'.",
    'src/core/nav.ts(1,1): warning TS9999: only a warning',
    'Found 3 errors in 2 files.',
    '',
  ].join('\n');
  const diags = parseTsc(out, cwd);
  assert.equal(diags.length, 3);
  assert.deepEqual(
    diags.map((d) => [d.file, d.line, d.col, d.code]),
    [['/repo/src/features/a/App.tsx', 4, 7, 'TS2322'], ['/repo/src/kits/k/index.ts', 6, 59, 'TS2322'], [null, 0, 0, 'TS18003']],
  );
  assert.equal(diags[1].extra.length, 2);

  const split = splitByTarget(diags, '/repo/src/features/a');
  assert.deepEqual([split.own.length, split.elsewhere.length, split.global.length], [1, 1, 1]);
  assert.equal(splitByTarget(diags, '/repo/src/features/a/App.tsx').own.length, 1, 'a single file can be the target');
  assert.equal(splitByTarget(diags, '/repo/src/features/a-b').own.length, 0, 'a folder name that is a prefix of another does not match');

  assert.deepEqual([...groupByOwner(diags, cwd).keys()], ['(project configuration)', 'src/features/a', 'src/kits/k']);
  assert.equal(parseTsc('Segmentation fault', cwd)[0].code, 'TSC', 'unexpected output is never dropped');
});

test('ownerOf maps files to the folder of the engineer who owns them', () => {
  const o = (p) => ownerOf(path.join('/repo', p), '/repo');
  assert.equal(o('src/features/us-lists/screens/List.tsx'), 'src/features/us-lists');
  assert.equal(o('src/kits/word-kit/dict.ts'), 'src/kits/word-kit');
  assert.equal(o('src/core/ui/Button.tsx'), 'src/core/ui');
  assert.equal(o('src/core/nav.ts'), 'src/core/nav.ts');
  assert.equal(o('src/main.tsx'), 'src/main.tsx');
  assert.equal(o('worker/src/room.ts'), 'worker');
});

test('findImports sees static, dynamic, side-effect and re-export specifiers, not comments', () => {
  const src = `
    import React, { useState } from 'react';
    import type { Doc } from "@/core/sdk";
    import './styles.css';
    export { thing } from './thing';
    export * from '@/kits/word-kit';
    // import { nope } from '@/features/commented-out';
    /* import x from '@/features/also-commented'; */
    const lazy = () => import('./Heavy');
    const url = 'https://example.com/not-an-import';
  `;
  assert.deepEqual(findImports(src).map((i) => i.spec), ['react', '@/core/sdk', './styles.css', './thing', '@/kits/word-kit', './Heavy']);
  assert.equal(findImports(src)[0].line, 2);
});

test('import boundaries for features and kits', () => {
  const root = '/repo';
  const check = (file, src) => checkFileImports(path.join(root, file), root, src).map((v) => v.rule);
  const f = 'src/features/us-lists/App.tsx';
  assert.deepEqual(check(f, "import { db } from '@/core/sdk'; import { Screen } from '@/core/ui'; import x from './logic'; import y from 'date-fns';"), []);
  assert.deepEqual(check(f, "import { Deck } from '@/kits/table-cards';"), []);
  assert.deepEqual(check(f, "import { Deck } from '@/kits/table-cards/index';"), []);
  assert.deepEqual(check(f, "import { shuffle } from '@/kits/table-cards/internal/shuffle';"), ['deep-kit-import']);
  assert.deepEqual(check(f, "import { thing } from '@/features/us-chat/logic';"), ['imports-feature']);
  assert.deepEqual(check(f, "import { thing } from '../us-chat/logic';"), ['imports-feature']);
  assert.deepEqual(check(f, "import { Deck } from '../../kits/table-cards';"), ['relative-escape']);
  assert.deepEqual(check(f, "import { x } from '../../core/ui/Button';"), ['relative-escape']);
  assert.deepEqual(check(f, "import { App } from '@/main';"), ['outside-platform']);
  assert.deepEqual(check(f, "const m = () => import('@/features/us-chat/App');"), ['imports-feature']);
  assert.deepEqual(check('src/features/us-lists/screens/deep/A.tsx', "import x from '../../logic';"), [], 'relative imports inside the module are fine');
  assert.deepEqual(check('src/kits/word-kit/index.ts', "import { x } from '@/features/word-ladder/rules';"), ['imports-feature']);
  assert.deepEqual(check('src/kits/word-kit/index.ts', "import { x } from '@/kits/word-kit/dict';"), [], 'a kit may import its own files by alias');
  const testing = "import { realDict } from '@/kits/word-kit/testing';";
  assert.deepEqual(check('src/kits/word-tiles-kit/rack.test.ts', testing), [], 'tests may use a kit\'s testing entry');
  assert.deepEqual(check('src/kits/word-tiles-kit/fixtures.ts', testing), []);
  assert.deepEqual(check('src/kits/word-tiles-kit/rack.ts', testing), ['deep-kit-import'], 'shipped code may not');
});

test('import boundaries between core areas', () => {
  const root = '/repo';
  const check = (file, src) => checkFileImports(path.join(root, file), root, src).map((v) => v.rule);
  assert.deepEqual(check('src/core/ui/Button.tsx', "import { useNav } from '@/core/nav'; import { getPref } from '@/core/prefs'; import { db } from '@/core/sdk';"), []);
  assert.deepEqual(check('src/core/ui/Avatar.tsx', "import { sfx } from '@/core/fx';"), [], 'same tier is allowed');
  assert.deepEqual(check('src/core/sdk/runtime.ts', "import { toast } from '@/core/ui';"), ['core-direction']);
  assert.deepEqual(check('src/core/ui/Thing.tsx', "import { rewards } from '@/core/services';"), ['core-direction']);
  assert.deepEqual(check('src/core/services/rewards.ts', "import { useMatch } from '../match';"), ['core-direction']);
  assert.deepEqual(check('src/core/shell/App.tsx', "import { MatchLobby } from '@/core/match'; import { Screen } from '@/core/ui';"), []);
  assert.deepEqual(check('src/core/shell/Home.tsx', "import Widget from '@/features/us-lists/Widget';"), ['core-imports-feature']);
  assert.deepEqual(check('src/core/gamekit/x.ts', "import { cards } from '@/kits/table-cards';"), ['core-imports-kit']);
  assert.deepEqual(check('src/core/rewards/index.ts', "export * from '@/kits/meta-economy';"), [], 'a facade re-exports its kit');
  assert.deepEqual(check('src/main.tsx', "import { App } from '@/core/shell/App';"), [], 'files outside modules are not checked');
});

test('extractPair understands the usual answer shapes', () => {
  const members = [{ id: 'm1', name: 'Alex' }, { id: 'm2', name: 'Sam' }];
  const a = extractPair({ space: { id: 's1', members }, tokens: ['ta', 'tb'] });
  assert.deepEqual([a.spaceId, a.a.token, a.a.memberId, a.a.name, a.b.token, a.b.name], ['s1', 'ta', 'm1', 'Alex', 'tb', 'Sam']);

  const b = extractPair({ spaceId: 's2', members: [{ ...members[0], token: 'ta' }, { ...members[1], token: 'tb' }] });
  assert.deepEqual([b.spaceId, b.a.token, b.b.memberId], ['s2', 'ta', 'm2']);
  assert.equal('token' in b.a.member, false, 'tokens are not copied into member info');

  const cc = extractPair({ space: { id: 's3' }, a: { token: 'ta', member: members[0] }, b: { token: 'tb', member: members[1] } });
  assert.deepEqual([cc.a.token, cc.a.name, cc.b.token, cc.b.name], ['ta', 'Alex', 'tb', 'Sam']);

  const d = extractPair({ space: { id: 's4', members }, devices: [{ token: 'ta', memberId: 'm1' }, { token: 'tb', memberId: 'm2' }] });
  assert.deepEqual([d.a.token, d.a.memberId, d.b.memberId], ['ta', 'm1', 'm2']);

  const solo = extractPair({ space: { id: 's5' }, tokens: ['only'] });
  assert.deepEqual([solo.a.token, solo.b], ['only', null]);

  assert.throws(() => extractPair({ ok: true }), /cannot find device tokens/);
  assert.throws(() => extractPair(null), /JSON object/);
});

test('neighbourNoise: a screen that was left out of the build says how to include it', () => {
  const text = 'Error: [unfinished features/us-chat] the screen of us-chat was left out of this private build to save time: …';
  assert.equal(neighbourNoise({ kind: 'uncaught error', text }, 'us-lists'), 'features/us-chat: not in this build, name it in the scenario');
  assert.equal(neighbourNoise({ kind: 'uncaught error', text }, 'us-chat'), null);
});

test('settledPrefs: two partners have met before; a Raft of one still gets its welcome', () => {
  const members = [{ id: 'm1', name: 'Avery', token: 'ta' }, { id: 'm2', name: 'Blake', token: 'tb' }];
  assert.deepEqual(settledPrefs(extractPair({ spaceId: 's1', members })), { 'shell.partnerSeen.s1': true });
  assert.deepEqual(settledPrefs(extractPair({ spaceId: 's1', members: [members[0]] })), {});
});

test('planRun: scenario file, route and screenshot folder', () => {
  const feature = fs.readdirSync(path.join(ROOT, 'src/features')).find((n) => !n.startsWith('.'));
  if (feature) {
    const p = planRun(feature);
    assert.equal(p.baseRoute, `/f/${feature}`);
    assert.equal(path.relative(ROOT, p.playFile), path.join('src/features', feature, 'e2e.play.mjs'));
    assert.equal(path.relative(ROOT, p.shotsDir), path.join('.shots', feature));
    const review = planRun(feature, { file: path.join(ROOT, `.tmp/review-${feature}/explore.play.mjs`) });
    assert.equal(path.relative(ROOT, review.shotsDir), path.join('.shots', `review-${feature}`));
    const elsewhere = planRun(feature, { file: path.join(ROOT, '.tmp/somewhere/else.mjs') });
    assert.equal(path.relative(ROOT, elsewhere.shotsDir), path.join('.shots', feature));
  }
  const core = planRun('src/core/registry');
  assert.deepEqual([core.id, core.baseRoute], ['registry', '/']);
  assert.throws(() => planRun('meta-does-not-exist-anywhere'), /cannot find/);
});

test('patience grows with the load per core, up to 4', () => {
  assert.deepEqual([0.5, 8, 9, 40, 64, 400].map((load) => patience(load, 4)), [1, 1, 2, 3, 4, 4]);
});

test('neighbourNoise: failures of other modules do not count, failures of this one do', () => {
  const failed = (url) => ({ kind: 'console.error', text: 'Failed to load resource: the server responded with a status of 500', url });
  const error = (text, url = '') => ({ kind: 'console.error', text, url });
  assert.equal(neighbourNoise(failed('http://127.0.0.1:5173/src/features/us-chat/feature.ts'), 'us-lists'), 'src/features/us-chat/feature.ts');
  assert.equal(neighbourNoise(failed('http://127.0.0.1:5173/src/kits/meta-hub/shell.ts?t=1'), 'us-lists'), 'src/kits/meta-hub/shell.ts');
  assert.equal(neighbourNoise(failed('http://127.0.0.1:5173/src/features/us-lists/App.tsx'), 'us-lists'), null);
  assert.equal(neighbourNoise(failed('http://127.0.0.1:5173/src/core/ui/index.ts'), 'us-lists'), null);
  assert.equal(neighbourNoise(failed('http://127.0.0.1:5173/api/docs'), 'us-lists'), null);
  assert.equal(neighbourNoise(error('boom', 'http://127.0.0.1:5173/src/features/us-chat/App.tsx'), 'us-lists'), null);

  const refused = (status, url) => ({ ...failed(`http://127.0.0.1:5173${url}`), text: `Failed to load resource: the server responded with a status of ${status} (Service Unavailable)` });
  assert.equal(neighbourNoise(refused(503, '/api/push/key'), 'us-lists'), '', 'a server without push keys is no problem of the run');
  assert.equal(neighbourNoise(refused(500, '/api/push/key'), 'us-lists'), null);
  assert.equal(neighbourNoise(refused(503, '/api/push/sub'), 'us-lists'), null);

  const block = error('[shell] block meta-hub:hub-runtime in app.overlay failed TypeError: x');
  assert.equal(neighbourNoise(block, 'us-lists'), 'block meta-hub:hub-runtime');
  assert.equal(neighbourNoise(block, 'meta-hub'), null, 'the kit that owns the block must hear about it');
  assert.equal(neighbourNoise(error('TypeError: x The above error occurred in one of your React components. … using the error boundary you provided, Isolate.'), 'meta-hub'), '');
  assert.equal(neighbourNoise(error('TypeError: x … using the error boundary you provided, ErrorBoundary.'), 'us-lists'), null);
  assert.equal(neighbourNoise({ kind: 'uncaught error', text: block.text, url: '' }, 'us-lists'), null);
});
