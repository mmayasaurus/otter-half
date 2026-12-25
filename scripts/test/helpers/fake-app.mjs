// A tiny stand-in for the app + API, used by the harness self-tests so they do not depend on the real shell,
// SDK or Worker: one HTTP server that answers POST /api/dev/pair and serves a page with a shared counter and a
// shared list (kept in memory per Raft, polled by the page). It also has buttons that misbehave on purpose.
import http from 'node:http';

const PAGE = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fake Otter</title>
<style>
  body { margin: 0; font: 16px system-ui, sans-serif; background: #f6efe2; color: #1d3b3a; }
  body.dark { background: #10262b; color: #f3e9d2; }
  main { padding: 16px; display: grid; gap: 12px; }
  button, input { font: inherit; padding: 10px 14px; border-radius: 12px; border: 1px solid #0f5f5c55; }
  li { padding: 6px 0; }
</style></head>
<body>
<div id="root"></div>
<script>
(async () => {
  const m = location.hash.match(/devtoken=([^&]+)/);
  if (m) { localStorage.setItem('fake.token', decodeURIComponent(m[1])); history.replaceState(null, '', location.pathname + location.search); }
  const token = localStorage.getItem('fake.token');
  const root = document.getElementById('root');
  try { if (JSON.parse(localStorage.getItem('oh.pref.theme') || 'null') === 'dark') document.body.classList.add('dark'); } catch {}
  if (!token) { root.innerHTML = '<main><h1>Signed out</h1></main>'; return; }
  await new Promise((r) => setTimeout(r, 150)); // pretend to boot
  root.innerHTML = \`<main>
    <h1>Fake feature</h1>
    <p id="who"></p><p id="path"></p><p id="size"></p>
    <button id="tap">Tap</button><p>Taps: <output id="count" aria-label="Tap count">0</output></p>
    <label>Item <input id="item" /></label><button id="add">Add item</button>
    <ul id="list" aria-label="Items"></ul>
    <button id="break">Log an error</button><button id="throw">Throw</button><button id="external">Call the internet</button>
    <button id="slow">Slow hello</button><p id="slow-out"></p>
  </main>\`;
  const $ = (id) => document.getElementById(id);
  const api = (path, body) => fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, ...body }) }).then((r) => r.json());
  const render = (s) => {
    $('who').textContent = 'Signed in as ' + s.me + (s.partner ? ' with ' + s.partner : ' (waiting for a partner)');
    $('path').textContent = 'Path: ' + location.pathname;
    $('size').textContent = 'Viewport: ' + innerWidth + 'x' + innerHeight + ' touch:' + ('ontouchstart' in window) + ' dpr:' + devicePixelRatio;
    $('count').textContent = String(s.count);
    $('list').innerHTML = s.items.map((t) => '<li>' + t.replace(/</g, '&lt;') + '</li>').join('');
  };
  $('tap').onclick = async () => render(await api('inc'));
  $('add').onclick = async () => { const v = $('item').value.trim(); if (v) { $('item').value = ''; render(await api('add', { text: v })); } };
  $('break').onclick = () => console.error('fake: something went wrong');
  $('throw').onclick = () => { throw new Error('fake: uncaught boom'); };
  $('external').onclick = () => fetch('https://example.com/tracker.js').catch(() => {});
  $('slow').onclick = () => setTimeout(() => { $('slow-out').textContent = 'hello after a while'; }, 700);
  render(await api('state'));
  setInterval(async () => { try { render(await api('state')); } catch {} }, 150);
})();
</script>
</body></html>`;

/** Start the fake on a free port. `pairShape` picks one of the answer shapes extractPair understands. */
export function startFakeApp({ pairShape = 'members' } = {}) {
  const spaces = new Map(); // token → { space, me, partner }
  let seq = 0;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const json = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'GET' && url.pathname === '/api/health') return json(200, { ok: true });
    if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
      let raw = '';
      req.on('data', (d) => (raw += d));
      req.on('end', () => {
        let body = {};
        try {
          body = raw ? JSON.parse(raw) : {};
        } catch {
          return json(400, { error: 'bad json' });
        }
        if (url.pathname === '/api/dev/pair') {
          const n = ++seq;
          const space = { id: `s${n}`, count: 0, items: [] };
          const solo = Boolean(body.solo);
          const members = [
            { id: `m${n}a`, name: 'Alex', token: `tok-${n}-a` },
            ...(solo ? [] : [{ id: `m${n}b`, name: 'Sam', token: `tok-${n}-b` }]),
          ];
          spaces.set(members[0].token, { space, me: 'Alex', partner: solo ? null : 'Sam' });
          if (!solo) spaces.set(members[1].token, { space, me: 'Sam', partner: 'Alex' });
          if (pairShape === 'tokens') return json(200, { spaceId: space.id, tokens: members.map((m) => m.token), members: members.map(({ token, ...m }) => m) });
          if (pairShape === 'ab') return json(200, { space: { id: space.id }, a: members[0], b: members[1] });
          return json(200, { space: { id: space.id }, members });
        }
        const session = spaces.get(body.token);
        if (!session) return json(401, { error: 'unknown token' });
        if (url.pathname === '/api/inc') session.space.count += 1;
        else if (url.pathname === '/api/add') session.space.items.push(String(body.text));
        else if (url.pathname !== '/api/state') return json(404, { error: 'not found' });
        return json(200, { me: session.me, partner: session.partner, count: session.space.count, items: session.space.items });
      });
      return undefined;
    }
    if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(PAGE);
    }
    return json(404, { error: 'not found' });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${server.address().port}`;
      resolve({ url, close: () => new Promise((r) => server.close(() => r())) });
      server.unref();
    });
  });
}
