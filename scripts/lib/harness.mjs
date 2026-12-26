// The two-phone harness behind scripts/play.mjs (and scripts/play-all.mjs): see docs/api/tooling.md.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createExpect } from './expect.mjs';
import { PHONE, appPath, capture, composite, createPair, ensureServers, gotoApp, neighbourNoise, launchBrowser, loadPlaywright, openPhone, reloadApp, settledPrefs, waitForApp } from './pw.mjs';
import { BROWSER_LOCK_DIR, acquireMachineSlot, slotsFromEnv } from './semaphore.mjs';
import { openSite, scenarioTexts, siteEntries, siteScreens, usePrivateSite } from './site.mjs';
import { ROOT, VITE_URL, c, formatMs, patience, plural, rel, resolveTarget, slug, stripAnsi, toPosix, writeFileAtomic } from './util.mjs';

/** How many browser-launching scripts may run at once on this machine (play, play --file, shot, play-all). */
export const browserSlots = () => slotsFromEnv('OH_PLAY_MAX', 5);

/** Take a slot of the machine-wide browser semaphore; prints the queue position while waiting. */
export function acquireBrowserSlot(label, { quick = false, log = console.log } = {}) {
  return acquireMachineSlot({ dir: BROWSER_LOCK_DIR, slots: browserSlots(), label, noun: 'browser slots', quick, log });
}

/**
 * Where a module's scenario lives, which route its phones open, and where its screenshots go.
 *   feature  → src/features/<id>/e2e.play.mjs, route /f/<id>,           .shots/<id>/
 *   kit/core → <folder>/e2e.play.mjs,          route '/' unless the scenario exports `route`
 *   --file under .tmp/review-<x>/              → screenshots in .shots/review-<x>/
 */
export function planRun(idOrPath, { file = null } = {}) {
  const target = resolveTarget(idOrPath);
  const dir = target.isFile ? path.dirname(target.abs) : target.abs;
  const playFile = file ? path.resolve(process.cwd(), file) : target.isFile ? target.abs : path.join(dir, 'e2e.play.mjs');
  const id = target.kind === 'path' ? slug(target.rel.replace(/^src\//, ''), 60) : target.id;
  const baseRoute = target.kind === 'feature' ? `/f/${target.id}` : '/';
  let shotsName = id;
  if (file) {
    const m = toPosix(path.relative(ROOT, playFile)).match(/^\.tmp\/(review-[^/]+)\//);
    if (m) shotsName = m[1];
  }
  return { target, id, playFile, baseRoute, shotsDir: path.join(ROOT, '.shots', shotsName) };
}

function cleanMessage(err, maxLines = 24) {
  const text = stripAnsi(String(err?.message ?? err)).trim();
  const lines = text.split('\n');
  return lines.length > maxLines ? `${lines.slice(0, maxLines).join('\n')}\n… (${lines.length - maxLines} more lines)` : text;
}

function indent(text, pad) {
  return text
    .split('\n')
    .map((l) => pad + l)
    .join('\n');
}

const GENERATED = /^(\d{2,}-.*\.png|FAIL-.*\.png|console-[ab]\.log|result\.json)$/;

/**
 * Run one scenario. Never throws for scenario failures: resolves with
 *   { ok, infra, id, steps, shots, failure, ms, queuedMs, shotsDir }
 * `infra: true` means the scenario could not be run at all (servers down, no scenario file, bad export).
 */
export async function runPlay(opts) {
  const log = opts.log ?? console.log;
  const result = { ok: false, infra: false, id: String(opts.id), steps: [], shots: [], failure: null, ms: 0, queuedMs: 0, shotsDir: null };
  const infraFail = (message) => {
    result.infra = true;
    result.failure = { step: null, message };
    log(`${c.red('error')}: ${message}`);
    return result;
  };

  // ---- resolve the module and load its scenario (before queueing: fail fast) ------------------------------
  let plan;
  try {
    plan = planRun(opts.id, { file: opts.file });
  } catch (err) {
    return infraFail(err.message);
  }
  result.id = plan.id;
  result.shotsDir = rel(plan.shotsDir);
  if (!fs.existsSync(plan.playFile)) {
    return infraFail(
      opts.file
        ? `scenario file not found: ${rel(plan.playFile)}`
        : `${rel(plan.playFile)} does not exist — every feature (and every kit with UI) ships an e2e.play.mjs next to its code (docs/api/tooling.md)`,
    );
  }
  let mod;
  try {
    mod = await import(`${pathToFileURL(plan.playFile).href}?run=${Date.now()}`);
  } catch (err) {
    return infraFail(`cannot load ${rel(plan.playFile)}: ${cleanMessage(err)}`);
  }
  if (typeof mod.default !== 'function') {
    return infraFail(`${rel(plan.playFile)} must default-export an async function: export default async function ({ a, b, shot, step, expect }) { … }`);
  }
  const route = (() => {
    const r = typeof mod.route === 'string' && mod.route ? mod.route : plan.baseRoute;
    return r.startsWith('/') ? r : `/${r}`;
  })();
  const unpaired = Boolean(opts.unpaired ?? mod.unpaired);
  const baseTimeoutSec = Math.min(900, Math.max(5, Number(opts.timeoutSec ?? mod.timeout ?? 120) || 120));
  const width = opts.width ?? PHONE.width;
  const height = opts.height ?? PHONE.height;
  const hd = Boolean(opts.hd);
  const allow = Array.isArray(mod.allowErrors) ? [...mod.allowErrors] : [];

  // ---- queue for a browser slot -----------------------------------------------------------------------
  log(`${c.bold('play')} ${plan.id}  ${c.dim(`${rel(plan.playFile)} → ${route}  (${unpaired ? '1 phone' : '2 phones'} ${width}x${height}${hd ? ' @2x' : ''}${opts.theme ? `, ${opts.theme}` : ''})`)}`);
  const queuedAt = Date.now();
  const release = await acquireBrowserSlot(plan.id, { log });
  result.queuedMs = Date.now() - queuedAt;
  if (result.queuedMs > 1500) log(c.dim(`  got a browser slot after ${formatMs(result.queuedMs)}`));

  // An explicit --timeout is taken literally; otherwise a crowded machine gets a larger budget.
  const timeoutSec = opts.timeoutSec ? baseTimeoutSec : Math.min(900, baseTimeoutSec * patience());
  const startedAt = Date.now();
  let browser = null;
  let site = null;
  let phones = [];
  let shotCount = 0;
  let currentStep = null;
  let stepNo = 0;
  let depth = 0;
  let closing = false;
  let watchdog = null;
  let timedOut = false;
  const cursors = new Map(); // phone → how many problems have been examined

  const isAllowed = (problem) =>
    allow.some((rule) => {
      try {
        if (typeof rule === 'function') return Boolean(rule(problem.text, problem));
        if (rule instanceof RegExp) return rule.test(problem.text);
        return problem.text.includes(String(rule));
      } catch {
        return false;
      }
    });
  const neighbours = new Set(); // what failed in other modules: reported, never failing this run
  /** Problems (console.error, uncaught errors, external requests) recorded since the last call. */
  const freshProblems = () => {
    const out = [];
    for (const phone of phones) {
      const from = cursors.get(phone) ?? 0;
      for (const p of phone.problems.slice(from)) {
        const noise = neighbourNoise(p, plan.target.id);
        if (noise) neighbours.add(noise);
        else if (noise === null && !isAllowed(p)) out.push({ ...p, phone: phone.name });
      }
      cursors.set(phone, phone.problems.length);
    }
    return out;
  };
  const describeProblems = (list) =>
    list
      .slice(0, 8)
      .map((p) => `phone ${p.phone.toUpperCase()} ${p.kind}: ${p.text.split('\n').slice(0, 6).join('\n')}`)
      .join('\n') + (list.length > 8 ? `\n… and ${list.length - 8} more` : '');

  const saveShot = async (fileName, { only = null, fullPage = false, settle = 300 * patience() } = {}) => {
    const chosen = phones.filter((p) => !only || p.name === only);
    const panels = [];
    for (const phone of chosen) {
      const png = await capture(phone, { fullPage, settleMs: settle });
      panels.push({ label: `${phone.name.toUpperCase()}${phone.who ? ` · ${phone.who}` : ''}`, sub: appPath(phone.page), png, width });
    }
    const image = await composite(browser, panels, { hd, title: `${plan.id} — ${fileName.replace(/\.png$/, '')}` });
    fs.mkdirSync(plan.shotsDir, { recursive: true });
    const file = path.join(plan.shotsDir, fileName);
    fs.writeFileSync(file, image);
    return rel(file);
  };
  const saveConsoleLogs = () => {
    const files = [];
    for (const phone of phones) {
      const file = path.join(plan.shotsDir, `console-${phone.name}.log`);
      try {
        fs.mkdirSync(plan.shotsDir, { recursive: true });
        fs.writeFileSync(file, phone.logs.join('\n') + (phone.logs.length ? '\n' : ''));
        files.push(rel(file));
      } catch {
        /* reporting must never mask the real failure */
      }
    }
    return files;
  };
  const recordFailure = async (stepTitle, message) => {
    if (result.failure) return;
    result.failure = { step: stepTitle, message, shot: null, logs: [] };
    if (browser && phones.length && !closing) {
      try {
        const name = `FAIL-${String(shotCount + 1).padStart(2, '0')}-${slug(stepTitle ?? 'scenario')}.png`;
        result.failure.shot = await Promise.race([
          saveShot(name, { settle: 0 }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('screenshot timed out')), 12_000)),
        ]);
      } catch {
        /* the page may be gone; the console logs still tell the story */
      }
    }
    result.failure.logs = saveConsoleLogs();
  };

  const phoneOf = (pageOrName) => {
    const phone = phones.find((p) => p.page === pageOrName || p.name === pageOrName);
    if (!phone) throw new Error('expected one of the two phones: pass `a` or `b`');
    return phone;
  };

  try {
    if (!opts.keep) {
      for (const name of fs.existsSync(plan.shotsDir) ? fs.readdirSync(plan.shotsDir) : []) {
        if (GENERATED.test(name)) fs.rmSync(path.join(plan.shotsDir, name), { force: true });
      }
    }

    // This run's own copy of the app, built from the tree as it is now (./site.mjs).
    if (usePrivateSite()) {
      try {
        const own = plan.target.isFile ? null : plan.target.rel;
        const texts = [`"${route}"`, ...scenarioTexts(plan.playFile)];
        site = await openSite({ entries: siteEntries(own, texts), screens: siteScreens(own, texts), own });
        log(c.dim(site.shared ? '  using the shared copy of the app' : site.reused !== undefined ? `  using the app built ${formatMs(site.reused)} ago: this module has not changed since (OH_FRESH=1 builds it again)` : `  built the app in ${formatMs(site.ms)}`));
        const mine = own ? site.problems.filter((p) => p.file.startsWith(`${own}/`)) : [];
        if (mine.length) throw Object.assign(new Error(`this module does not build:\n${mine.slice(0, 8).map((p) => `${p.file}: ${p.text}`).join('\n')}`), { stepTitle: 'build the app' });
      } catch (err) {
        if (err?.stepTitle) throw err;
        log(c.yellow(`  no private build (${cleanMessage(err, 6)}); using the shared dev server`));
      }
    }
    await ensureServers({ log: (line) => log(c.dim(`  ${line}`)), app: !site });
    const pair = await createPair({ unpaired });
    browser = await launchBrowser({ args: site?.browserArgs });
    browser.on('disconnected', () => {
      closing = true;
    });

    // The overall budget starts once we hold a slot; when it runs out the browser is closed, which makes
    // whatever the scenario is waiting on reject immediately.
    watchdog = setTimeout(() => {
      timedOut = true;
      void (async () => {
        const message = `the run exceeded its ${timeoutSec}s budget${currentStep ? ` during step "${currentStep}"` : ''} (raise it with --timeout <seconds> or \`export const timeout = <seconds>\`)`;
        log(`  ${c.red('FAIL')}  ${message}`);
        await recordFailure(currentStep, message);
        closing = true;
        await browser?.close().catch(() => {});
      })();
    }, timeoutSec * 1000);

    const phoneOpts = { width, height, hd, theme: opts.theme ?? null, reducedMotion: Boolean(opts.reducedMotion), prefs: settledPrefs(pair) };
    if (typeof mod.endlessAnimations === 'boolean') phoneOpts.endlessAnimations = mod.endlessAnimations;
    const a = await openPhone(browser, { name: 'a', ...phoneOpts });
    a.who = pair.a.name;
    phones = [a];
    let b = null;
    if (pair.b) {
      b = await openPhone(browser, { name: 'b', ...phoneOpts });
      b.who = pair.b.name;
      phones.push(b);
    }
    try {
      await Promise.all([gotoApp(a, route, { token: pair.a.token }), b ? gotoApp(b, route, { token: pair.b.token }) : null]);
    } catch (err) {
      const problems = freshProblems();
      throw Object.assign(new Error(`the app did not become ready at ${route}: ${cleanMessage(err, 8)}${problems.length ? `\n${describeProblems(problems)}` : ''}`), { stepTitle: 'open the app on both phones' });
    }

    const { expect: pwExpect } = loadPlaywright();
    const expectMs = 5000 * patience();
    const expect = pwExpect ? pwExpect.configure({ timeout: expectMs }) : createExpect({ timeout: expectMs });

    const step = async (title, fn) => {
      if (typeof fn !== 'function') throw new Error(`step("${title}", fn): the second argument must be a function`);
      const outer = currentStep;
      const number = depth === 0 ? `${++stepNo}.` : '·';
      const pad = '  '.repeat(depth + 1);
      const entry = { title, ok: false, ms: 0 };
      if (depth === 0) result.steps.push(entry);
      currentStep = title;
      depth++;
      const t0 = Date.now();
      try {
        const value = await fn();
        const problems = freshProblems();
        if (problems.length) throw new Error(`${plural(problems.length, 'page problem')} during this step:\n${describeProblems(problems)}`);
        entry.ok = true;
        entry.ms = Date.now() - t0;
        log(`${pad}${c.green('ok')}    ${number} ${title}  ${c.dim(formatMs(entry.ms))}`);
        return value;
      } catch (err) {
        entry.ms = Date.now() - t0;
        if (!err?.reported) {
          // Errors that arrive because the watchdog closed the browser are reported by the watchdog.
          if (!timedOut) {
            const extra = freshProblems();
            const message = cleanMessage(err) + (extra.length ? `\nalso:\n${describeProblems(extra)}` : '');
            log(`${pad}${c.red('FAIL')}  ${number} ${title}  ${c.dim(formatMs(entry.ms))}`);
            log(indent(message, `${pad}      `));
            await recordFailure(title, message);
          }
          if (err && typeof err === 'object') err.reported = true;
        }
        throw err;
      } finally {
        depth--;
        currentStep = outer;
      }
    };

    const shot = async (name = 'shot', options = {}) => {
      const file = `${String(++shotCount).padStart(2, '0')}-${slug(name)}.png`;
      const saved = await saveShot(file, options);
      result.shots.push(saved);
      log(`${'  '.repeat(depth + 1)}${c.cyan('shot')}  ${saved}`);
      return saved;
    };

    const ctx = {
      a: a.page,
      b: b ? b.page : null,
      shot,
      step,
      expect,
      baseUrl: VITE_URL,
      pair,
      id: plan.id,
      route,
      /** Cold-open a screen of this module on one phone: open(b, '/list/abc') → /f/<id>/list/abc. */
      open: async (page, sub = '') => {
        const tail = sub && !sub.startsWith('/') ? `/${sub}` : sub;
        await gotoApp(phoneOf(page), `${route === '/' ? '' : route}${tail === '/' ? '' : tail}` || '/');
      },
      /** Cold-open any app path on one phone: goto(a, '/f/us-chat'). */
      goto: async (page, appPathname) => {
        await gotoApp(phoneOf(page), appPathname);
      },
      /** Reload one phone and wait until the app is ready again (reload-and-resume checks). */
      reload: async (page) => {
        const phone = phoneOf(page);
        await reloadApp(phone);
      },
      /** Wait until the app on one phone is ready and its network is quiet (after an in-app navigation). */
      ready: async (page) => {
        const phone = phoneOf(page);
        await waitForApp(phone.page, phone);
      },
      /** Allow expected console errors: allowErrors(/409/, 'ResizeObserver loop'). */
      allowErrors: (...rules) => {
        allow.push(...rules.flat());
      },
      log: (...args) => log(`${'  '.repeat(depth + 1)}${c.dim(args.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '))}`),
    };

    try {
      await mod.default(ctx);
      const late = freshProblems();
      if (late.length) throw new Error(`${plural(late.length, 'page problem')} outside any step:\n${describeProblems(late)}`);
      if (!timedOut && !result.failure && shotCount === 0) await shot('final');
    } catch (err) {
      if (!timedOut && !err?.reported) {
        const message = cleanMessage(err);
        log(`  ${c.red('FAIL')}  ${currentStep ? `during "${currentStep}"` : 'outside any step'}`);
        log(indent(message, '        '));
        await recordFailure(currentStep, message);
      }
    }
    if (timedOut) await new Promise((r) => setTimeout(r, 50)); // let the watchdog finish recording
    result.ok = !result.failure;
  } catch (err) {
    const message = cleanMessage(err);
    if (err?.infra) {
      result.infra = true;
      result.failure = { step: null, message, shot: null, logs: [] };
      log(`${c.red('error')}: ${message}`);
    } else if (!timedOut) {
      log(`  ${c.red('FAIL')}  ${err?.stepTitle ?? 'harness'}`);
      log(indent(message, '        '));
      await recordFailure(err?.stepTitle ?? null, message);
    }
    result.ok = false;
  } finally {
    if (watchdog) clearTimeout(watchdog);
    if (result.ok) saveConsoleLogs();
    closing = true;
    if (browser) await browser.close().catch(() => {});
    site?.close();
    release();
  }

  result.ms = Date.now() - startedAt;
  try {
    writeFileAtomic(path.join(plan.shotsDir, 'result.json'), `${JSON.stringify(result, null, 2)}\n`);
  } catch {
    /* the summary below is what matters */
  }

  // ---- summary --------------------------------------------------------------------------------------------
  const passed = result.steps.filter((s) => s.ok).length;
  if (result.ok) {
    log(`${c.green('PASS')}  ${plan.id}  ${c.dim(`${plural(passed, 'step')}, ${formatMs(result.ms)}`)}`);
  } else if (!result.infra) {
    log(`${c.red('FAIL')}  ${plan.id}  ${c.dim(`${passed} of ${plural(result.steps.length, 'step')} passed, ${formatMs(result.ms)}`)}`);
    if (result.failure?.shot) log(`  failure screenshot: ${result.failure.shot}`);
    if (result.failure?.logs?.length) log(`  console logs:       ${result.failure.logs.join('  ')}`);
  }
  if (neighbours.size) {
    const list = [...neighbours].sort();
    log(c.dim(`  ignored: ${plural(list.length, 'failure')} in other modules (${list.slice(0, 3).join(', ')}${list.length > 3 ? ', …' : ''})`));
  }
  if (result.shots.length) {
    log(`  screenshots (Read them):`);
    for (const s of result.shots) log(`    ${s}`);
  }
  return result;
}
