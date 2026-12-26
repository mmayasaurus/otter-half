#!/usr/bin/env node
// node scripts/shot.mjs <route> [--as a|b] [--theme light|dark] [--w 390] [--h 844] [--out file] [--wait ms]
//                               [--full] [--hd] [--both] [--unpaired]
//
// One screenshot of any app route, as a signed-in partner of a brand-new Raft — to LOOK at your UI.
// Exit status: 0 saved · 1 saved, but the app never became ready · 2 could not run.
// Documented with examples in docs/api/tooling.md.
import fs from 'node:fs';
import path from 'node:path';
import { acquireBrowserSlot } from './lib/harness.mjs';
import { PHONE, appPath, capture, composite, createPair, ensureServers, gotoApp, neighbourNoise, launchBrowser, openPhone, settledPrefs } from './lib/pw.mjs';
import { openSite, siteEntries, siteScreens, usePrivateSite } from './lib/site.mjs';
import { ROOT, c, die, formatMs, intOption, parseArgs, patience, plural, rel, slug, sleep, stripAnsi } from './lib/util.mjs';

const USAGE = `
usage: node scripts/shot.mjs <route> [options]

  <route>           any app path — /, /f/us-lists, /f/us-lists/list/abc — or just a feature id (us-lists);
                    also a kit's demo page: /src/kits/<kit-id>/dev/demo.html

  --as a|b          which partner looks at the screen (default a)
  --theme <t>       light | dark (default: the app's own default)
  --w <px> --h <px> viewport (default 390 x 844; try --w 360 for the narrowest supported phone)
  --out <file>      where to save (default .shots/<module-id or "app">/shot-<route>….png)
  --wait <ms>       extra time to let the screen settle before the capture (default 400, more on a crowded machine)
  --full            capture the full scrollable page instead of the viewport
  --hd              device scale factor 2
  --both            capture both partners side by side (labelled), like the play harness
  --unpaired        a Raft where only partner A has joined (the not-yet-paired state)

examples:
  node scripts/shot.mjs us-lists
  node scripts/shot.mjs /f/us-lists/list/abc --as b --theme dark --w 360
`;

let args;
let opts;
try {
  args = parseArgs(process.argv.slice(2), {
    as: 'string', theme: 'string', w: 'string', h: 'string', out: 'string', wait: 'string',
    full: 'boolean', hd: 'boolean', both: 'boolean', unpaired: 'boolean', help: 'boolean',
  });
  if (args.help) {
    console.log(USAGE.trim());
    process.exit(0);
  }
  if (args._.length !== 1) throw new Error(args._.length ? 'pass exactly one route' : 'which route? e.g. /f/us-lists');
  if (args.theme && !['light', 'dark'].includes(args.theme)) throw new Error('--theme must be light or dark');
  const as = (args.as ?? 'a').toLowerCase();
  if (!['a', 'b'].includes(as)) throw new Error('--as must be a or b');
  if (args.unpaired && (as === 'b' || args.both)) throw new Error('--unpaired has only partner A (drop --as b / --both)');
  opts = {
    as,
    theme: args.theme ?? null,
    width: args.w ? intOption(args.w, 'w', { min: 280, max: 1600 }) : PHONE.width,
    height: args.h ? intOption(args.h, 'h', { min: 320, max: 2400 }) : PHONE.height,
    waitMs: args.wait ? intOption(args.wait, 'wait', { min: 0, max: 60_000 }) : 400 * patience(),
    full: Boolean(args.full),
    hd: Boolean(args.hd),
    both: Boolean(args.both),
    unpaired: Boolean(args.unpaired),
  };
} catch (err) {
  die(err.message, USAGE);
}

// 'us-lists' → '/f/us-lists' when such a feature exists; everything else is taken as an app path.
let route = args._[0];
if (!route.startsWith('/')) {
  const [head, ...restParts] = route.split('/');
  route = fs.existsSync(path.join(ROOT, 'src', 'features', head)) ? `/f/${head}${restParts.length ? `/${restParts.join('/')}` : ''}` : `/${route}`;
}
// The module on screen: a feature route, or the stand-alone demo page of a kit (/src/kits/<id>/dev/demo.html).
const moduleId = route.match(/^\/(?:f|src\/(?:features|kits))\/([^/?#]+)/)?.[1] ?? null;
const outFile = args.out
  ? path.resolve(process.cwd(), args.out)
  : path.join(
      ROOT,
      '.shots',
      moduleId ?? 'app',
      `shot-${slug(route.replace(/^\/(?:f|src\/(?:features|kits))\/[^/?#]+/, '') || 'root', 60)}${opts.both ? '-both' : opts.as === 'b' ? '-b' : ''}${opts.unpaired ? '-unpaired' : ''}${opts.theme ? `-${opts.theme}` : ''}${opts.width !== PHONE.width || opts.height !== PHONE.height ? `-${opts.width}x${opts.height}` : ''}.png`,
    );

// Stopping a shot must run the exit clean-up (queue ticket, private copy of the app); Playwright closes the browser.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => setTimeout(() => process.exit(130), 1000));

let started = Date.now();
let watchdog = null;
let browser = null;
let release = null;
let site = null;
let status = 0;
try {
  release = await acquireBrowserSlot(`shot ${route}`, { quick: true });
  started = Date.now(); // the time in the queue is not the screen's fault
  // Every wait below has its own limit; this one makes sure that no shot can keep a browser slot for ever.
  const budget = (240_000 + opts.waitMs) * patience();
  watchdog = setTimeout(() => {
    console.error(`${c.red('error')}: gave up after ${formatMs(budget)}`);
    void Promise.race([browser?.close(), sleep(3000)]).finally(() => process.exit(2));
  }, budget);
  if (usePrivateSite()) {
    try {
      const own = moduleId ? ['src/features', 'src/kits'].map((d) => `${d}/${moduleId}`).find((d) => fs.existsSync(path.join(ROOT, d))) : null;
      site = await openSite({ entries: siteEntries(null, [route]), screens: siteScreens(own, [route]), own });
      if (site.reused !== undefined) console.log(c.dim(`using the app built ${formatMs(site.reused)} ago: ${moduleId} has not changed since (OH_FRESH=1 builds it again)`));
      for (const p of own ? site.problems.filter((x) => x.file.startsWith(`${own}/`)).slice(0, 8) : []) console.log(`${c.yellow('warning')}: ${p.file}: ${p.text}`);
    } catch (err) {
      console.log(c.dim(`no private build (${stripAnsi(String(err?.message ?? err)).split('\n')[0]}); using the shared dev server`));
    }
  }
  await ensureServers({ log: (line) => console.log(c.dim(line)), app: !site });
  const pair = await createPair({ unpaired: opts.unpaired });
  browser = await launchBrowser({ args: site?.browserArgs });
  const names = opts.both ? ['a', 'b'] : [opts.as];
  const phones = [];
  for (const name of names) {
    const phone = await openPhone(browser, { name, width: opts.width, height: opts.height, hd: opts.hd, theme: opts.theme, prefs: settledPrefs(pair) });
    phone.who = pair[name].name;
    phone.token = pair[name].token;
    phones.push(phone);
  }
  const opened = await Promise.allSettled(phones.map((phone) => gotoApp(phone, route, { token: phone.token })));
  const notReady = opened.filter((r) => r.status === 'rejected');
  if (notReady.length) {
    status = 1;
    console.log(`${c.yellow('warning')}: the app did not become ready at ${route} — the screenshot shows what was on screen. ${stripAnsi(String(notReady[0].reason?.message ?? notReady[0].reason)).split('\n')[0]}`);
  }
  if (opts.waitMs > 0) await sleep(opts.waitMs);

  let image;
  if (opts.both) {
    const panels = [];
    for (const phone of phones) {
      panels.push({ label: `${phone.name.toUpperCase()}${phone.who ? ` · ${phone.who}` : ''}`, sub: appPath(phone.page), png: await capture(phone, { fullPage: opts.full, settleMs: 0 }), width: opts.width });
    }
    image = await composite(browser, panels, { hd: opts.hd, title: route });
  } else {
    image = await capture(phones[0], { fullPage: opts.full, settleMs: 0 });
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, image);

  const who = opts.both ? 'both partners' : `partner ${opts.as.toUpperCase()}${phones[0].who ? ` (${phones[0].who})` : ''}`;
  console.log(`${c.cyan('shot')}  ${rel(outFile)}  ${c.dim(`${route} as ${who}${opts.unpaired ? ', unpaired' : ''}${opts.theme ? `, ${opts.theme}` : ''}, ${opts.width}x${opts.height}${opts.hd ? ' @2x' : ''}${opts.full ? ', full page' : ''}, ${formatMs(Date.now() - started)}`)}`);
  const problems = phones.flatMap((phone) => phone.problems.filter((p) => neighbourNoise(p, moduleId) === null).map((p) => `phone ${phone.name.toUpperCase()} ${p.kind}: ${p.text.split('\n')[0]}`));
  if (problems.length) {
    console.log(`${c.yellow('warning')}: ${plural(problems.length, 'page problem')} while loading this screen (the play harness fails on these):`);
    for (const line of problems.slice(0, 10)) console.log(`  ${line}`);
  }
} catch (err) {
  status = 2;
  console.error(`${c.red('error')}: ${stripAnsi(String(err?.message ?? err))}`);
} finally {
  clearTimeout(watchdog);
  if (browser) await browser.close().catch(() => {});
  site?.close();
  release?.();
}
process.exit(status);
