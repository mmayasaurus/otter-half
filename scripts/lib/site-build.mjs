#!/usr/bin/env node
// node scripts/lib/site-build.mjs <outDir> <report.json> [page.html … source.ts …]
//
// Builds the app (and any stand-alone demo pages) as one static folder, in development mode: `import.meta.env.DEV`
// is true, React reports its warnings and `#devtoken=` signs a tab in, exactly as on the dev server. A page then
// loads a handful of files instead of a thousand, which is what makes test runs fast on a crowded machine.
//
// Source files named on the command line are the ones a scenario imports by their dev-server address
// (`page.evaluate(() => import('/src/core/sdk/index.ts'))`). They become entry points of the same build, so the
// scenario gets the very module instances the app uses; the report says which built file stands for which source.
//
// OH_SITE_SCREENS=us-chat,pet-cove builds only those features' screens (App.tsx); every other feature keeps its entry
// in the app, its widget and its services, and says at run time that its screen was left out.
//
// The tree is shared, so other people's files may be half-written at any moment. Those never fail the build: an
// import of a file that does not exist, a missing export or a file with a syntax error becomes an error at run time
// ("[unfinished features/us-chat] …") in whatever needs it, and is listed in the report. Used by ./site.mjs only.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, isInside, stripAnsi, toPosix, walk } from './util.mjs';

process.env.NODE_ENV = 'development';
const [outDir, reportFile, ...entries] = process.argv.slice(2);
const pages = entries.filter((e) => e.endsWith('.html'));
const sources = entries.filter((e) => !e.endsWith('.html'));
const { build } = await import('vite');

const SRC = path.join(ROOT, 'src');
const MISSING = '\0unfinished:';
const relOf = (file) => toPosix(path.relative(ROOT, file.split('?')[0]));
const ownerOf = (r) => r.match(/^src\/((?:features|kits|core)\/[^/]+)/)?.[1] ?? 'src';
const thrower = (r, what) => ({
  code: `throw new Error(${JSON.stringify(`[unfinished ${ownerOf(r)}] ${what}`)});\nmodule.exports = {};`,
  moduleType: 'js',
});

const screens = process.env.OH_SITE_SCREENS === undefined ? null : new Set(process.env.OH_SITE_SCREENS.split(','));

const files = new Set(walk(SRC));
const EXTENSIONS = ['', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json', '/index.mjs', '/index.js', '/index.ts', '/index.tsx'];
const broken = new Map(); // absolute file → its syntax error
let problems = [];
const note = (file, text) => {
  if (!problems.some((p) => p.file === file && p.text === text)) problems.push({ file, text });
};

const tolerant = {
  name: 'oh:unfinished-files',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source.startsWith(MISSING)) return source;
    if (!importer || !/^(\.{1,2}\/|@\/)/.test(source)) return null;
    const from = importer.split('?')[0];
    if (!isInside(from, SRC)) return null;
    const [bare, query] = source.split('?');
    const base = bare.startsWith('@/') ? path.join(SRC, bare.slice(2)) : path.resolve(path.dirname(from), bare);
    if (!isInside(base, SRC)) return null;
    const hit = EXTENSIONS.map((ext) => base + ext).find((file) => files.has(file));
    if (hit) return query === undefined && /\.[cm]?[jt]sx?$/.test(hit) ? hit : null; // the rest is Vite's business
    if (fs.existsSync(base) && fs.statSync(base).isFile()) return null; // written since the scan
    note(relOf(from), `imports '${source}', which does not exist`);
    return `${MISSING}${relOf(from)}|${source}`;
  },
  load(id) {
    if (id.startsWith(MISSING)) {
      const [from, source] = id.slice(MISSING.length).split('|');
      return thrower(from, `${from} imports '${source}', which does not exist`);
    }
    const file = id.split('?')[0];
    const screen = screens && relOf(file).match(/^src\/features\/([^/]+)\/App\.[jt]sx$/)?.[1];
    if (screen && !screens.has(screen)) {
      return thrower(relOf(file), `the screen of ${screen} was left out of this private build to save time: name "${screen}" anywhere in the scenario (a comment will do) to include it`);
    }
    if (broken.has(file)) return thrower(relOf(file), `${relOf(file)}: ${broken.get(file)}`);
    return null;
  },
};

// React's development build takes a stack trace for every element it creates, to name the owner in its warnings. That was
// about a tenth of a phone's start-up here. The warnings stay, with the component stack; only the owner's line is lost.
const lighterReact = {
  name: 'oh:lighter-react',
  transform: {
    filter: { id: /\/react\/cjs\/react(-jsx-(dev-)?runtime)?\.development\.js/ },
    handler: (code) => ({ code: code.replaceAll('1e4 > ReactSharedInternals.recentlyCreatedOwnerStacks++', 'false'), map: null }),
  },
};

// Which built file stands for a source file that scenarios import, and what it exports.
let modules = {};
const wanted = new Map(sources.map((r) => [path.join(ROOT, r), r]));
const sourceMap = {
  name: 'oh:scenario-imports',
  generateBundle(_, bundle) {
    for (const chunk of Object.values(bundle)) {
      const r = chunk.type === 'chunk' && chunk.isEntry && chunk.facadeModuleId ? wanted.get(chunk.facadeModuleId.split('?')[0]) : null;
      if (r) modules[r] = { file: chunk.fileName, hasDefault: chunk.exports.includes('default') };
    }
  },
};

const started = Date.now();
const input = Object.fromEntries([
  ['index', path.join(ROOT, 'index.html')],
  ...pages.map((p, i) => [`page${i}`, path.join(ROOT, p)]),
  ...sources.map((p, i) => [`source${i}`, path.join(ROOT, p)]),
]);
let failure = null;
for (let attempt = 0; attempt < 8; attempt++) {
  failure = null;
  modules = {};
  problems = [...broken].map(([file, text]) => ({ file: relOf(file), text }));
  try {
    await build({
      root: ROOT,
      configFile: path.join(ROOT, 'vite.config.ts'),
      mode: 'development',
      logLevel: 'silent',
      plugins: [tolerant, lighterReact, sourceMap],
      build: {
        outDir,
        emptyOutDir: true,
        minify: false,
        cssMinify: false,
        sourcemap: false,
        reportCompressedSize: false,
        modulePreload: { polyfill: false },
        rolldownOptions: {
          input,
          preserveEntrySignatures: sources.length ? 'allow-extension' : false,
          shimMissingExports: true,
          onLog(level, log) {
            if (!/MISSING_EXPORT|SHIMMED_EXPORT/.test(log.code ?? '')) return;
            const text = stripAnsi(log.message ?? '');
            const at = text.match(/src\/[^\s:\]]+\.[cm]?[jt]sx?/)?.[0];
            note(log.id ? relOf(log.id) : (at ?? 'src'), text.split('\n')[0].replace(/^\[\w+\]\s*/, ''));
          },
        },
      },
    });
    break;
  } catch (err) {
    // A syntax error in somebody's file: replace that file by an error at run time and try again.
    const list = Array.isArray(err?.errors) && err.errors.length ? err.errors : [err];
    let found = false;
    for (const e of list) {
      const text = stripAnsi(String(e?.message ?? e));
      const named = e?.loc?.file ?? e?.id ?? text.match(/\b(src\/[^\s:\]]+\.[cm]?[jt]sx?)/)?.[1];
      const file = named ? path.resolve(ROOT, String(named).split('?')[0]) : null;
      if (file && isInside(file, SRC) && !broken.has(file)) {
        broken.set(file, text.split('\n')[0].slice(0, 300));
        found = true;
      }
    }
    failure = stripAnsi(String(err?.message ?? err)).slice(0, 4000);
    if (!found) break;
  }
}

fs.writeFileSync(reportFile, JSON.stringify({ ok: !failure, failure, problems, modules, ms: Date.now() - started }));
process.exit(failure ? 1 : 0);
