// A private copy of the app for one test run: a static development build of the tree as it is right now, served from
// this process, with /api (HTTP and WebSocket) passed on to the shared local Worker. Nobody else's edits can change
// or reload it half-way through a scenario. See ./site-build.mjs for what happens to other people's unfinished files.
//
// OH_SITE=dev uses the shared Vite server instead, as before. OH_SITE=http://127.0.0.1:<port> uses a copy that another
// process serves: play-all.mjs builds once for all its runs. OTTER_BASE_URL (tests) wins over all of them.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { API_URL, ROOT, VITE_URL, isInside, killRunning, readJson, rmrf, run, toPosix, uniqueTag, walk, writeFileAtomic } from './util.mjs';

const SITES = path.join(ROOT, '.tmp', 'site');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm',
};

/** Where a served copy lists the unfinished files it was built with, for the runs that share it. */
const PROBLEMS_PATH = '/__unfinished.json';

export const usePrivateSite = () => !process.env.OTTER_BASE_URL && process.env.OH_SITE !== 'dev';

/** A scenario file and every file it imports by a relative path, as text. */
export function scenarioTexts(file, seen = new Set()) {
  if (seen.has(file) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return [];
  seen.add(file);
  const text = fs.readFileSync(file, 'utf8');
  const next = [...text.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)].map((m) => path.resolve(path.dirname(file), m[1]));
  return [text, ...next.flatMap((f) => scenarioTexts(f, seen))];
}

/**
 * What a run needs besides the app itself: demo pages (*.html under src/) and the source files it imports by address,
 * both found in the scenario's text. `/src/features/${id}/rules.ts` stands for every module that has such a file.
 */
export function siteEntries(moduleRel, texts = []) {
  const found = new Set();
  const isFile = (p) => fs.existsSync(path.join(ROOT, p)) && fs.statSync(path.join(ROOT, p)).isFile();
  let all = null;
  for (const text of texts) {
    for (const m of String(text).matchAll(/src\/[A-Za-z0-9_./-]+\.html/g)) if (isFile(m[0])) found.add(m[0]);
    for (const m of String(text).matchAll(/['"`](?:https?:\/\/(?:127\.0\.0\.1|localhost):\d+)?\/(src\/[^'"`\s?#]+)/g)) {
      const p = m[1];
      if (/\$\{|\/$/.test(p)) {
        const pattern = new RegExp(`^${p.split(/\$\{[^}]*\}/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]+')}${p.endsWith('/') ? '[^/]+' : ''}$`);
        all ??= walk(path.join(ROOT, 'src')).map((f) => toPosix(path.relative(ROOT, f)));
        for (const f of all.filter((x) => pattern.test(x) && isCode(x)).slice(0, 80)) found.add(f);
      } else if (isCode(p) && isFile(p)) found.add(p);
    }
  }
  const dev = path.join(ROOT, moduleRel ?? '', 'dev');
  if (moduleRel?.startsWith('src/') && fs.existsSync(dev)) {
    for (const f of fs.readdirSync(dev)) if (f.endsWith('.html')) found.add(`${moduleRel}/dev/${f}`);
  }
  return [...found];
}
const isCode = (p) => /\.[cm]?[jt]sx?$/.test(p) && !/\.(test|d)\.[jt]sx?$/.test(p);

/** The features whose screens a run needs: the module itself and every feature its scenario names. */
export function siteScreens(moduleRel, texts = []) {
  const all = new Set(fs.readdirSync(path.join(ROOT, 'src', 'features')));
  const named = texts.flatMap((text) => String(text).match(/\b[a-z]+-[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? []);
  return [...new Set([...(moduleRel ? [path.basename(moduleRel)] : []), ...named])].filter((id) => all.has(id)).sort();
}

// A build is used again for a few minutes when the module under test has not changed since: most runs differ only in
// the scenario. OH_FRESH=1 always builds, for example to pick up a fix somebody just made elsewhere.
const REUSE_MS = 6 * 60_000;
const stampOf = (own, entries) => {
  const list = [...(own ? walk(path.join(ROOT, own)) : []), ...entries.map((e) => path.join(ROOT, e))];
  return list
    .filter((f) => !/\.(test\.[jt]sx?|md)$|e2e\.[^/]*$|\.play\.mjs$/.test(f))
    .map((f) => `${f}:${fs.statSync(f, { throwIfNoEntry: false })?.mtimeMs}`)
    .sort()
    .join('\n');
};

// The shared Worker restarts whenever somebody saves a file in worker/. For a few seconds it then answers in plain text
// (its own answers are always JSON) or not at all. Requests that may safely be sent twice wait for it here, so that an
// edit elsewhere does not fail a run: reads, and the write batch, which the Worker recognises by its write id.
export const RESTART_MS = 20_000;
export const isRepeatable = (method, url) => /^(GET|HEAD)$/.test(method) || (method === 'POST' && /^\/api\/docs\/(query|batch)(\?|$)/.test(url));
export const isRestarting = (status, type) => status >= 500 && !/json/i.test(type ?? '');

/** Send one repeatable request, again and again while the Worker restarts; resolves with its last answer or null. */
async function askPatiently(req, res, options) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const until = Date.now() + RESTART_MS;
  for (;;) {
    const answer = await new Promise((resolve) => {
      const up = http.request(options, resolve);
      up.on('error', () => resolve(null));
      res.once('close', () => up.destroy());
      up.end(body);
    });
    const again = !answer || isRestarting(answer.statusCode ?? 502, answer.headers['content-type']);
    if (!again || res.destroyed || Date.now() > until) return answer;
    answer?.resume();
    await new Promise((r) => setTimeout(r, 400));
  }
}

export function serve(dir, { modules = {}, problems = [] } = {}, apiUrl = API_URL) {
  const api = new URL(apiUrl);
  const target = { host: api.hostname, port: Number(api.port || 80) };
  const server = http.createServer((req, res) => {
    if (req.url.startsWith('/api')) {
      const options = { ...target, method: req.method, path: req.url, headers: { ...req.headers, host: api.host } };
      if (isRepeatable(req.method, req.url)) {
        res.setMaxListeners(0);
        askPatiently(req, res, options).then(
          (r) => {
            if (res.destroyed) return r?.destroy();
            res.writeHead(r?.statusCode ?? 502, r?.headers);
            return r ? r.pipe(res) : res.end();
          },
          () => res.destroy(), // the page went away while it was still sending
        );
        return;
      }
      const up = http.request(options, (r) => {
        res.writeHead(r.statusCode ?? 502, r.headers);
        r.pipe(res);
      });
      up.on('error', () => {
        if (!res.headersSent) res.writeHead(502);
        res.end();
      });
      res.on('close', () => up.destroy());
      req.pipe(up);
      return;
    }
    if (req.url === PROBLEMS_PATH) {
      res.writeHead(200, { 'content-type': TYPES['.json'], 'cache-control': 'no-cache' }).end(JSON.stringify(problems));
      return;
    }
    let file;
    try {
      file = path.join(dir, decodeURIComponent(new URL(req.url, 'http://site').pathname));
    } catch {
      file = dir;
    }
    if (!isInside(file, dir) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      const asked = toPosix(path.relative(dir, file));
      if (modules[asked]) {
        // A source file the scenario imports: hand on the exports of the built file, so both share one instance.
        const from = JSON.stringify(`/${modules[asked].file}`);
        res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-cache' });
        res.end(`export * from ${from};\n${modules[asked].hasDefault ? `export { default } from ${from};\n` : ''}`);
        return;
      }
      if (/\.(js|css|woff2?|png|svg|txt|json|map|[cm]?tsx?)$/.test(file)) {
        res.writeHead(404, { 'content-type': TYPES['.txt'] }).end(`${asked} is not part of this private build (see scripts/lib/site.mjs)`);
        return;
      }
      file = path.join(dir, 'index.html'); // every app route is the same page
    }
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
  const sockets = new Set();
  server.on('upgrade', (req, socket, head) => {
    const up = net.connect(target.port, target.host, () => {
      const headers = Object.entries({ ...req.headers, host: api.host }).map(([k, v]) => `${k}: ${v}`);
      up.write(`${req.method} ${req.url} HTTP/1.1\r\n${headers.join('\r\n')}\r\n\r\n`);
      if (head?.length) up.write(head);
      socket.pipe(up).pipe(socket);
    });
    for (const s of [socket, up]) {
      sockets.add(s);
      s.on('error', () => {
        socket.destroy();
        up.destroy();
      });
      s.on('close', () => sockets.delete(s));
    }
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () =>
      resolve({
        port: server.address().port,
        url: `http://127.0.0.1:${server.address().port}`,
        close: () => {
          for (const s of sockets) s.destroy();
          server.closeAllConnections();
          server.close();
        },
      }),
    );
  });
}

const mapDevServerTo = (url) => [`--host-resolver-rules=MAP ${new URL(VITE_URL).host} ${new URL(url).host}`];

/** Keeps a folder in use out of the sweep in openSite, however long a play-all takes. */
function keepFresh(dir) {
  const timer = setInterval(() => {
    try {
      fs.utimesSync(dir, new Date(), new Date());
    } catch {
      /* closing */
    }
  }, 5 * 60_000);
  timer.unref();
  return timer;
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, { timeout: 30_000 }, (res) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (d) => (text += d));
        res.on('end', () => {
          try {
            resolve(JSON.parse(text));
          } catch {
            reject(new Error(`${url} did not answer as expected (status ${res.statusCode})`));
          }
        });
      })
      .on('timeout', function () {
        this.destroy(new Error(`${url} did not answer`));
      })
      .on('error', reject);
  });
}

/**
 * → { url, browserArgs, problems: [{ file, text }], ms, close() }. Throws when the build fails outright.
 * `screens` limits the build to those features' screens (siteScreens); `own` is the folder of the module under test and
 * allows a build made a few minutes ago to be used again (then `reused` is its age in ms).
 * A browser launched with `browserArgs` finds this copy at the usual address of the dev server, so scenarios that
 * spell out http://127.0.0.1:5173 need no change.
 */
export async function openSite({ entries = [], screens = null, own = null } = {}) {
  const shared = process.env.OH_SITE;
  if (/^https?:/.test(shared ?? '')) {
    const problems = await getJson(new URL(PROBLEMS_PATH, shared));
    return { url: shared, shared: true, browserArgs: mapDevServerTo(shared), problems, ms: 0, close() {} };
  }
  fs.mkdirSync(SITES, { recursive: true });
  // What a killed run left behind.
  for (const name of fs.readdirSync(SITES)) {
    try {
      if (Date.now() - fs.statSync(path.join(SITES, name)).mtimeMs > 20 * 60_000) rmrf(path.join(SITES, name));
    } catch {
      /* somebody else removed it */
    }
  }
  const key = own ? path.join(SITES, `last-${createHash('sha1').update(JSON.stringify([own, entries, screens])).digest('hex').slice(0, 16)}.json`) : null;
  const stamp = key ? stampOf(own, entries) : null;
  if (key && process.env.OH_FRESH !== '1') {
    const last = readJson(key);
    if (last && last.stamp === stamp && Date.now() - last.at < REUSE_MS && fs.existsSync(path.join(last.dir, 'index.html'))) {
      fs.utimesSync(last.dir, new Date(), new Date());
      const server = await serve(last.dir, last.info);
      const alive = keepFresh(last.dir);
      return {
        url: server.url,
        browserArgs: mapDevServerTo(server.url),
        problems: last.info.problems,
        ms: 0,
        reused: Date.now() - last.at,
        close() {
          clearInterval(alive);
          server.close();
        },
      };
    }
  }
  const dir = path.join(SITES, uniqueTag());
  const report = `${dir}.json`;
  // A run that is stopped half-way leaves neither a build at work nor a folder behind.
  const onExit = () => {
    killRunning();
    rmrf(dir);
    rmrf(report);
  };
  process.on('exit', onExit);
  const res = await run(process.execPath, [path.join(ROOT, 'scripts', 'lib', 'site-build.mjs'), dir, report, ...entries], {
    env: { NODE_ENV: 'development', NO_COLOR: '1', ...(screens ? { OH_SITE_SCREENS: screens.join(',') } : {}) },
    timeoutMs: 300_000,
  });
  const info = readJson(report);
  rmrf(report);
  if (!info?.ok) {
    process.off('exit', onExit);
    rmrf(dir);
    throw new Error(info?.failure ?? (res.output.trim().slice(-2000) || `the build ended with status ${res.code}`));
  }
  const server = await serve(dir, info);
  const fresh = keepFresh(dir);
  // Left for the next run of the same module; the sweep above removes it later. Never one with unfinished imports.
  const kept = Boolean(key) && info.problems.length === 0;
  if (kept) {
    process.off('exit', onExit);
    writeFileAtomic(key, JSON.stringify({ at: Date.now(), dir, stamp, info }));
  }
  return {
    url: server.url,
    browserArgs: mapDevServerTo(server.url),
    problems: info.problems,
    ms: info.ms,
    close() {
      clearInterval(fresh);
      server.close();
      if (kept) return;
      process.off('exit', onExit);
      rmrf(dir);
    },
  };
}
