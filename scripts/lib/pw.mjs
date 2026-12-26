// Playwright plumbing shared by play.mjs and shot.mjs: loading the globally installed Playwright, creating a
// fresh Raft through the dev endpoint, opening "phones" (isolated mobile browser contexts) signed in with a dev
// token, waiting for the app to be ready, and composing labelled side-by-side screenshots.
import { createRequire } from 'node:module';
import path from 'node:path';
import { RESTART_MS, isRestarting } from './site.mjs';
import { API_URL, ROOT, VITE_URL, patience, run, sleep } from './util.mjs';

export const PHONE = { width: 390, height: 844 };
const READY_MS = 20_000;

// ---------------------------------------------------------------------------------------------------------
// Loading Playwright (installed globally — never installed into this project)
// ---------------------------------------------------------------------------------------------------------

let cached = null;

/** → { chromium, expect } — `expect` is Playwright's own when the install ships it, otherwise null. */
export function loadPlaywright() {
  if (cached) return cached;
  const require = createRequire(import.meta.url);
  const searchPaths = [
    ROOT,
    ...(process.env.NODE_PATH ? process.env.NODE_PATH.split(path.delimiter).filter(Boolean) : []),
    path.resolve(path.dirname(process.execPath), '..', 'lib', 'node_modules'),
    '/usr/local/lib/node_modules',
    '/usr/lib/node_modules',
  ];
  const tryRequire = (name) => {
    for (const base of searchPaths) {
      try {
        return require(require.resolve(name, { paths: [base] }));
      } catch {
        /* try the next location */
      }
    }
    return null;
  };
  const pw = tryRequire('playwright') ?? tryRequire('playwright-core') ?? tryRequire('@playwright/test');
  if (!pw?.chromium) {
    throw new Error(
      'Playwright is not resolvable. It is preinstalled globally on the build machines (never install it into this ' +
        `project). Looked in: ${searchPaths.join(', ')}`,
    );
  }
  let expect = null;
  if (process.env.OH_EXPECT !== 'builtin') {
    expect = (tryRequire('@playwright/test') ?? tryRequire('playwright/test'))?.expect ?? null;
  }
  cached = { chromium: pw.chromium, expect };
  return cached;
}

export async function launchBrowser({ args = [] } = {}) {
  const { chromium } = loadPlaywright();
  return chromium.launch({
    headless: true,
    args: ['--disable-dev-shm-usage', '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...args],
  });
}

// ---------------------------------------------------------------------------------------------------------
// Dev servers and the dev pairing endpoint
// ---------------------------------------------------------------------------------------------------------

/** Down means "nothing is listening". A server that accepts the connection but answers late is busy, not down. */
async function reachable(url) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(10_000) });
    return true;
  } catch (err) {
    return err?.name === 'TimeoutError';
  }
}

/** Make sure Vite and the local Worker answer; start them through scripts/dev-up.sh (idempotent) when not. */
export async function ensureServers({ log = () => {}, app = true } = {}) {
  const check = async () => ({ vite: !app || (await reachable(`${VITE_URL}/`)), worker: await reachable(`${API_URL}/api/health`) });
  let up = await check();
  const overridden = Boolean(process.env.OTTER_BASE_URL || process.env.OTTER_API_URL);
  if ((!up.vite || !up.worker) && !overridden) {
    log(`dev servers not reachable (vite: ${up.vite ? 'up' : 'down'}, worker: ${up.worker ? 'up' : 'down'}) — running scripts/dev-up.sh`);
    const res = await run('bash', [path.join(ROOT, 'scripts', 'dev-up.sh')], { timeoutMs: 180_000 });
    for (const line of res.output.trim().split('\n').filter(Boolean)) log(`  ${line}`);
    up = await check();
  }
  if (!up.vite || !up.worker) {
    const down = [!up.vite && `the app at ${VITE_URL}`, !up.worker && `the API at ${API_URL}`].filter(Boolean).join(' and ');
    const err = new Error(`cannot reach ${down}. Run: bash scripts/dev-up.sh   (logs: .tmp/dev/vite.log, .tmp/dev/worker.log)`);
    err.infra = true;
    throw err;
  }
}

/**
 * Normalise the answer of POST /api/dev/pair. The harness only needs a device token per partner; everything
 * else (member ids, names, the space) is passed through for scenarios that want it.
 * Accepts the shapes a dev endpoint commonly returns: `tokens: [..]`, `members: [{ token }]`, `{ a, b }`,
 * `devices: [{ token }]`.
 */
export function extractPair(json) {
  if (!json || typeof json !== 'object') throw new Error('the dev pairing endpoint did not return a JSON object');
  const tokenOf = (x) => (typeof x === 'string' ? x : x && typeof x === 'object' ? x.token ?? x.deviceToken ?? x.devToken ?? null : null);
  let entries = null;
  for (const key of ['tokens', 'devices', 'members', 'partners', 'pair']) {
    const list = json[key];
    if (Array.isArray(list) && list.length >= 1 && list.every((x) => tokenOf(x))) {
      entries = list;
      break;
    }
  }
  if (!entries && tokenOf(json.a)) entries = [json.a, json.b].filter((x) => tokenOf(x));
  if (!entries || entries.length === 0) {
    throw new Error(`cannot find device tokens in the dev pairing answer (keys: ${Object.keys(json).join(', ') || 'none'})`);
  }
  const space = json.space ?? (json.spaceId ? { id: json.spaceId } : null);
  const members = Array.isArray(json.members) ? json.members : Array.isArray(space?.members) ? space.members : [];
  const partner = (i) => {
    const entry = entries[i];
    if (!entry) return null;
    const fromEntry = typeof entry === 'object' ? entry.member ?? entry.me ?? entry : {};
    const member = { ...(members[i] ?? {}), ...(typeof fromEntry === 'object' ? fromEntry : {}) };
    return {
      token: tokenOf(entry),
      memberId: member.id ?? member.memberId ?? null,
      name: member.name ?? null,
      member: Object.fromEntries(Object.entries(member).filter(([k]) => !/token/i.test(k))),
    };
  };
  return { spaceId: space?.id ?? null, space, a: partner(0), b: partner(1), raw: json };
}

/**
 * Device preferences of a phone whose two partners met a while ago. Without them every fresh Raft opens with the
 * shell's "… is aboard!" banner and a burst of hearts, right on top of the header in the first screenshots.
 */
export const settledPrefs = (pair) => (pair.b && pair.spaceId ? { [`shell.partnerSeen.${pair.spaceId}`]: true } : {});

/** Create a brand-new Raft. With `unpaired` only partner A exists (b is null). */
export async function createPair({ unpaired = false } = {}) {
  const url = `${API_URL}/api/dev/pair`;
  const ask = () =>
    fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(unpaired ? { solo: true } : {}),
      signal: AbortSignal.timeout(30_000 * patience()),
    });
  let res;
  try {
    // An edit in worker/ restarts the shared Worker; a second throwaway Raft does no harm, so ask again for a while.
    for (const until = Date.now() + RESTART_MS; ; await new Promise((r) => setTimeout(r, 400))) {
      const late = Date.now() > until;
      res = await ask().catch((err) => {
        if (late || err.name === 'TimeoutError') throw err;
        return null;
      });
      if (res && (late || !isRestarting(res.status, res.headers.get('content-type')))) break;
    }
  } catch (err) {
    const e = new Error(`POST ${url} failed: ${err.message}. Is the local Worker running? (bash scripts/dev-up.sh)`);
    e.infra = true;
    throw e;
  }
  const text = await res.text();
  if (!res.ok) {
    const e = new Error(`POST ${url} answered ${res.status}: ${text.slice(0, 300)}`);
    e.infra = true;
    throw e;
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    const e = new Error(`POST ${url} did not answer JSON: ${text.slice(0, 200)}`);
    e.infra = true;
    throw e;
  }
  const pair = extractPair(json);
  if (unpaired) pair.b = null;
  else if (!pair.b) {
    const e = new Error(`POST ${url} returned only one device token; two partners are needed`);
    e.infra = true;
    throw e;
  }
  return pair;
}

// ---------------------------------------------------------------------------------------------------------
// Phones
// ---------------------------------------------------------------------------------------------------------

function mobileUserAgent(browser) {
  const major = (browser.version() || '140').split('.')[0];
  return `Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Mobile Safari/537.36`;
}

/** True for URLs the app is allowed to talk to: the dev server, the API, and inline data. */
function isLocalUrl(url) {
  if (/^(data|blob|about|chrome-extension|devtools):/i.test(url)) return true;
  try {
    const u = new URL(url);
    const allowed = [new URL(VITE_URL).host, new URL(API_URL).host];
    return allowed.includes(u.host);
  } catch {
    return true;
  }
}

/**
 * Open one phone: an isolated browser context (own storage) with a mobile viewport, touch and a mobile user
 * agent. Console output, uncaught errors and forbidden network requests are recorded on the returned object.
 *
 * → { name, context, page, logs: [], problems: [], idle(quietMs?, maxMs?) }
 */
export async function openPhone(browser, { name, width = PHONE.width, height = PHONE.height, hd = false, theme = null, reducedMotion = false, endlessAnimations = process.env.OH_ANIMATE === '1', prefs = {} } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    screen: { width, height },
    deviceScaleFactor: hd ? 2 : 1,
    isMobile: true,
    hasTouch: true,
    userAgent: mobileUserAgent(browser),
    locale: 'en-US',
    colorScheme: theme === 'dark' ? 'dark' : 'light',
    reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
    serviceWorkers: 'block',
  });
  context.setDefaultTimeout(10_000 * patience());
  context.setDefaultNavigationTimeout(30_000 * patience());
  // Endless decoration (bobbing otters, drifting clouds) keeps a software-rendered browser drawing for the whole
  // run, about half of what an idle phone costs here. Loops are paused shortly after they start; animations that
  // end, and canvas games, are untouched. OH_ANIMATE=1 or endlessAnimations: true leaves them running.
  if (!endlessAnimations) {
    await context.addInitScript(() => {
      setInterval(() => {
        for (const animation of document.getAnimations()) {
          try {
            if (animation.playState === 'running' && animation.effect?.getTiming().iterations === Infinity) animation.pause();
          } catch {
            /* the animation ended meanwhile */
          }
        }
      }, 800);
    });
  }
  // React's development build draws every render into the browser's profiler and opens a debugging task per element when
  // the browser offers these two. Nobody looks at either here, and together they cost more than many components do.
  await context.addInitScript(() => {
    console.timeStamp = undefined;
    console.createTask = undefined;
  });
  // Device preferences (src/core/prefs.ts); the theme there wins over the system colour scheme. Written once: a scenario
  // that changes one of them in Settings finds its own choice again after a reload.
  const devicePrefs = { ...prefs, ...(theme ? { theme } : {}) };
  if (Object.keys(devicePrefs).length) {
    await context.addInitScript((values) => {
      try {
        if (window.localStorage.getItem('play.seeded')) return;
        window.localStorage.setItem('play.seeded', '1');
        for (const [key, value] of Object.entries(values)) window.localStorage.setItem(`oh.pref.${key}`, JSON.stringify(value));
      } catch {
        /* storage not available on this page */
      }
    }, devicePrefs);
  }

  const phone = { name, context, page: null, logs: [], problems: [], inflight: new Set(), lastActivity: Date.now(), staleDeps: false };
  const stamp = () => new Date().toISOString().slice(11, 23);

  // Other engineers edit the shared tree while a scenario runs. Hot-module updates or full reloads pushed by
  // the dev server in the middle of a scenario would make every run flaky, so the page gets a silent stand-in
  // for Vite's HMR socket. The app's own realtime socket (/api/…) is left alone.
  await context.routeWebSocket(
    (url) => {
      try {
        const u = new URL(url);
        return u.host === new URL(VITE_URL).host && !u.pathname.startsWith('/api');
      } catch {
        return false;
      }
    },
    (ws) => {
      ws.onMessage(() => {});
      try {
        ws.send(JSON.stringify({ type: 'connected' }));
      } catch {
        /* the page closed first */
      }
    },
  );

  // Nothing but the app and its API may be requested (BRIEF: no CDNs, no third-party APIs).
  await context.route(
    (url) => !isLocalUrl(url.toString()),
    (route) => {
      const url = route.request().url();
      phone.problems.push({ kind: 'external-request', text: `request to an external URL: ${url}`, time: stamp() });
      phone.logs.push(`${stamp()} [blocked] external request ${url}`);
      return route.abort('blockedbyclient');
    },
  );

  const page = await context.newPage();
  phone.page = page;
  page.on('console', (msg) => {
    const type = msg.type();
    const text = msg.text().replace(/^%o\s+(?:%s\s+)*/, ''); // React's own error reports start with their format string
    const loc = msg.location();
    const where = loc?.url ? ` (${loc.url.replace(VITE_URL, '')}${loc.lineNumber ? `:${loc.lineNumber}` : ''})` : '';
    phone.logs.push(`${stamp()} [${type}] ${text}${type === 'error' || type === 'warning' ? where : ''}`);
    if (type === 'error') phone.problems.push({ kind: 'console.error', text: `${text}${where}`, url: loc?.url ?? '', time: stamp() });
  });
  page.on('pageerror', (err) => {
    const text = err?.stack || err?.message || String(err);
    phone.logs.push(`${stamp()} [pageerror] ${text}`);
    phone.problems.push({ kind: 'uncaught error', text, time: stamp() });
  });
  page.on('crash', () => {
    phone.logs.push(`${stamp()} [crash] the page crashed`);
    phone.problems.push({ kind: 'crash', text: 'the page crashed', time: stamp() });
  });
  // "Idle" is about the app's own assets (lazy chunks, styles, fonts, images). Data calls are ignored on
  // purpose: a screen that talks to the API in the background must not look busy for ever.
  const isAsset = (req) => ['document', 'script', 'stylesheet', 'font', 'image', 'media'].includes(req.resourceType());
  page.on('request', (req) => {
    if (!isAsset(req)) return;
    phone.inflight.add(req);
    phone.lastActivity = Date.now();
  });
  const done = (req) => {
    if (phone.inflight.delete(req)) phone.lastActivity = Date.now();
  };
  page.on('requestfinished', done);
  page.on('requestfailed', (req) => {
    done(req);
    const failure = req.failure()?.errorText ?? '';
    if (!/ERR_ABORTED|BLOCKED_BY_CLIENT/i.test(failure)) phone.logs.push(`${stamp()} [requestfailed] ${req.method()} ${req.url()} ${failure}`);
  });
  page.on('response', (res) => {
    // Vite re-bundled its dependencies: this page holds stale module URLs, and only a reload gets the new ones.
    // (Vite would push that reload over the socket we replaced above.)
    if (res.status() === 504 && res.url().startsWith(VITE_URL) && !res.url().startsWith(`${VITE_URL}/api`)) phone.staleDeps = true;
    if (res.status() >= 400) phone.logs.push(`${stamp()} [http ${res.status()}] ${res.request().method()} ${res.url().replace(VITE_URL, '')}`);
  });
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) phone.logs.push(`${stamp()} [nav] ${frame.url().replace(VITE_URL, '').replace(/#devtoken=.*/, '#devtoken=…')}`);
  });

  /** Resolve when no asset request has been in flight for `quietMs` (or after `maxMs`, whichever is first). */
  phone.idle = async (quietMs = 250, maxMs = 5000) => {
    const deadline = Date.now() + maxMs;
    while (Date.now() < deadline) {
      if (phone.inflight.size === 0 && Date.now() - phone.lastActivity >= quietMs) return true;
      await sleep(50);
    }
    return false;
  };
  return phone;
}

/** In-app path (pathname + search + hash without any dev token) of a page, for labels and logs. */
export function appPath(page) {
  try {
    const u = new URL(page.url());
    return (u.pathname + u.search + u.hash).replace(/#devtoken=[^&]*/, '') || '/';
  } catch {
    return page.url();
  }
}

/**
 * Wait until the app in `page` is usable: signed in, the screen rendered, fonts loaded, the network quiet.
 * The shell marks readiness explicitly when it can (`<html data-oh-ready>` or `window.__OH_READY__`); without
 * a marker we fall back to "something is rendered, no boot/loading placeholder is showing".
 */
export async function waitForApp(page, phone, { timeoutMs = READY_MS * patience() } = {}) {
  await page.waitForFunction(
    () => {
      // The SDK has not consumed the token yet. (A kit's stand-alone demo page may not use the SDK at all.)
      if (window.location.hash.includes('devtoken=') && !window.location.pathname.endsWith('.html')) return false;
      const html = document.documentElement;
      if (html.hasAttribute('data-oh-ready') || window.__OH_READY__ === true) return true;
      if (html.hasAttribute('data-oh-booting')) return false;
      const root = document.getElementById('root');
      if (!root || root.childElementCount === 0) return false;
      if (document.querySelector('[data-oh-loading], [data-oh-boot], [data-feature-loading]')) return false;
      // The shell's splash screen and its skeleton while a feature's code is on its way.
      if (root.querySelector('[role="status"][aria-label^="Opening"], [aria-busy="true"][aria-label="Loading"]')) return false;
      const text = (root.innerText || '').trim();
      if (/^(Opening|Loading) .{0,60}…$/.test(text)) return false;
      return text.length > 0 || root.querySelector('canvas, svg, img, button') !== null;
    },
    undefined,
    { timeout: timeoutMs, polling: 100 },
  );
  if (phone) await phone.idle(250, 5000);
  await page
    .evaluate(() => (document.fonts?.ready ? document.fonts.ready.then(() => true) : true))
    .catch(() => {});
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))).catch(() => {});
}

/**
 * Run `load` (a navigation) and wait until the app is ready. A cold load that meets a dependency re-bundle of the
 * shared dev server proves nothing about the app: its problems are dropped and the page is loaded again.
 */
async function loadUntilReady(phone, load, timeoutMs) {
  const before = phone.problems.length;
  phone.staleDeps = false;
  await load();
  for (let attempt = 1; ; attempt++) {
    let failure = null;
    await waitForApp(phone.page, phone, { timeoutMs }).catch((err) => (failure = err));
    if (!phone.staleDeps || attempt > 3) {
      if (failure) throw failure;
      return;
    }
    phone.staleDeps = false;
    phone.problems.length = before;
    phone.logs.push('--- the dev server re-bundled its dependencies while this screen was loading: loading it again');
    await sleep(500 * attempt);
    await phone.page.reload({ waitUntil: 'domcontentloaded' });
  }
}

/** Navigate a phone to an app path (optionally signing in with a dev token) and wait until it is ready. */
export async function gotoApp(phone, appPathname, { token = null, timeoutMs = READY_MS * patience() } = {}) {
  const clean = appPathname.startsWith('/') ? appPathname : `/${appPathname}`;
  const url = `${VITE_URL}${clean}${token ? `#devtoken=${encodeURIComponent(token)}` : ''}`;
  // Navigating to the document that is already open would only change the hash; force a real page load so
  // "open" always means a cold start of that screen (this is what makes reload-and-resume checks honest).
  const sameDocument = phone.page.url().split('#')[0] === url.split('#')[0];
  await loadUntilReady(phone, async () => {
    await phone.page.goto(url, { waitUntil: 'domcontentloaded' });
    if (sameDocument) await phone.page.reload({ waitUntil: 'domcontentloaded' });
  }, timeoutMs);
}

/** Reload a phone where it is and wait until it is ready again. */
export async function reloadApp(phone, { timeoutMs = READY_MS * patience() } = {}) {
  await loadUntilReady(phone, () => phone.page.reload({ waitUntil: 'domcontentloaded' }), timeoutMs);
}

/**
 * Problems of OTHER modules that every page meets in development: the app reads every module's manifest at start
 * and renders the background blocks of every kit, so one half-written neighbour would fail everybody's run.
 * Returns a short name of what failed, or null when the problem counts. (If the module under test really needs the
 * broken file, its own screen does not come up and the run fails anyway.)
 */
export function neighbourNoise(problem, ownId) {
  const { text } = problem;
  // A private build replaces other people's half-written files by an error that says so (./site-build.mjs).
  const unfinished = text.match(/\[unfinished ((?:features|kits|core)\/([^\]]+))\]/);
  if (unfinished && unfinished[2] !== ownId) {
    return text.includes('left out of this private build') ? `${unfinished[1]}: not in this build, name it in the scenario` : `${unfinished[1]} (unfinished)`;
  }
  if (unfinished) return null;
  if (problem.kind !== 'console.error') return null;
  if (text.startsWith('Failed to load resource')) {
    // Without VAPID keys, as on the shared local Worker, the server says 503 here on purpose (meta-push).
    if (/\/api\/push\/key$/.test(problem.url ?? '') && text.includes('status of 503')) return '';
    const m = String(problem.url ?? '').match(/\/(src\/(?:features|kits)\/([^/?#]+)\/[^?#]*)/);
    return m && m[2] !== ownId ? m[1] : null;
  }
  // src/core/registry/ShellViews.tsx keeps each kit block behind its own error boundary, `Isolate`. React reports the
  // error first, without saying whose it is; the boundary's own line right after it names the block and decides.
  const block = text.match(/^\[shell\] block (([^:\s]+):\S+) in \S+ failed/);
  if (block) return block[2] !== ownId ? `block ${block[1]}` : null;
  return text.includes('error boundary you provided, Isolate.') ? '' : null;
}

// ---------------------------------------------------------------------------------------------------------
// Screenshots
// ---------------------------------------------------------------------------------------------------------

/** Capture one phone as a PNG buffer after letting the UI settle. */
export async function capture(phone, { fullPage = false, settleMs = 300 } = {}) {
  if (settleMs > 0) {
    await phone.idle(Math.min(settleMs, 250), 2000);
    await sleep(settleMs);
  }
  const take = () => phone.page.screenshot({ type: 'png', fullPage, animations: 'disabled', caret: 'hide', timeout: 20_000 });
  // A page drawn in software on a crowded machine sometimes misses its turn; a second try nearly always lands.
  return take().catch((error) => {
    if (!/Timeout .* exceeded/.test(String(error?.message))) throw error;
    return take();
  });
}

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

/**
 * Compose labelled phone screenshots side by side into one PNG.
 * @param browser  a Playwright browser (a throw-away context is used for the composition)
 * @param panels   [{ label, sub, png: Buffer, width }]  — width in CSS pixels
 */
export async function composite(browser, panels, { hd = false, title = '' } = {}) {
  const gap = 16;
  const totalWidth = panels.reduce((sum, p) => sum + p.width, 0) + gap * (panels.length + 1);
  const context = await browser.newContext({ viewport: { width: Math.max(320, totalWidth), height: 600 }, deviceScaleFactor: hd ? 2 : 1 });
  try {
    const page = await context.newPage();
    const figures = panels
      .map(
        (p, i) => `
        <figure style="margin:0;width:${p.width}px">
          <figcaption style="height:26px;display:flex;align-items:center;gap:8px;white-space:nowrap;overflow:hidden">
            <b style="background:${i === 0 ? '#0f5f5c' : '#c2553d'};color:#fff;border-radius:6px;padding:2px 8px">${escapeHtml(p.label)}</b>
            <span style="color:#4b4a45;overflow:hidden;text-overflow:ellipsis">${escapeHtml(p.sub ?? '')}</span>
          </figcaption>
          <img src="data:image/png;base64,${p.png.toString('base64')}" style="display:block;width:${p.width}px;border-radius:10px;box-shadow:0 0 0 1px #0002,0 4px 14px #0002" />
        </figure>`,
      )
      .join('');
    await page.setContent(
      `<!doctype html><html><body style="margin:0;background:#ece7dc;font:600 12px/1 ui-sans-serif,system-ui,sans-serif">
        <div id="frame" style="display:inline-flex;flex-direction:column;gap:8px;padding:12px ${gap}px ${gap}px">
          ${title ? `<div style="color:#6b6a63;font-weight:500">${escapeHtml(title)}</div>` : ''}
          <div style="display:flex;gap:${gap}px;align-items:flex-start">${figures}</div>
        </div>
      </body></html>`,
      { waitUntil: 'load' },
    );
    await page.evaluate(() => Promise.all([...document.images].map((img) => (img.decode ? img.decode().catch(() => {}) : null))));
    return await page.locator('#frame').screenshot({ type: 'png' });
  } finally {
    await context.close().catch(() => {});
  }
}
