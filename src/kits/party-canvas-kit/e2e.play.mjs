// Two phones on the Canvas Kit playground (a kit has no route of its own): live ink, late joiners, a lost batch,
// saving offline, sealed drawings, the pad inside a scrolling screen, replay timing, thumbs and PNG.
export const route = '/src/kits/party-canvas-kit/dev/demo.html';
export const timeout = 600;

const SHEET = '[data-canvas-kit="sheet"]';
const at = (query) => `${route}?${new URLSearchParams(query)}`;

export default async function ({ a, b, shot, step, expect, goto: load, reload, log, allowErrors, pair, baseUrl }) {
  /** Another view of the playground, without loading the page again. */
  const goto = (page, path) => page.evaluate((q) => window.__canvasKitGo(q), path.split('?')[1]);
  const sheet = (page) => page.locator(`[data-canvas-kit="pad"] ${SHEET}`).first();
  const strokes = (page, kind) => page.locator(`[data-canvas-kit="${kind}"]`).first();

  /** Draw with the mouse pointer: points are fractions of the page. Returns with the button up unless `hold`. */
  async function draw(page, points, { hold = false, steps = 5 } = {}) {
    const box = await sheet(page).boundingBox();
    const xy = ([x, y]) => [box.x + x * box.width, box.y + y * box.height];
    await page.mouse.move(...xy(points[0]));
    await page.mouse.down();
    for (const p of points.slice(1)) await page.mouse.move(...xy(p), { steps });
    if (!hold) await page.mouse.up();
  }
  /** Is there ink on the settled canvas near this fraction of the page? */
  const inkAt = (page, kind, x, y) => page.locator(`[data-canvas-kit="${kind}"] ${SHEET} canvas`).first().evaluate((c, [fx, fy]) => {
    const px = Math.round(fx * c.width) - 4;
    const py = Math.round(fy * c.height) - 4;
    return c.getContext('2d').getImageData(px, py, 9, 9).data.some((v, i) => i % 4 === 3 && v > 60);
  }, [x, y]);
  const bench = (page, key) => page.evaluate((k) => window.__canvasKit[k], key);

  await step('live: three lines appear on the other phone, undo, clear and undo again', async () => {
    await goto(b, at({ view: 'live', role: 'watch' }));
    await goto(a, at({ view: 'live', role: 'draw' }));
    await expect(b.getByTestId('ink')).toHaveAttribute('data-connected', 'true');
    await expect(a.getByTestId('ink')).toHaveAttribute('data-connected', 'true');
    await expect(b.getByText(/^A fresh page\. Ink shows up here as /)).toBeVisible();
    await draw(a, [[0.2, 0.2], [0.8, 0.2]]);
    await expect(strokes(b, 'live')).toHaveAttribute('data-strokes', '1');
    await a.getByRole('button', { name: 'Coral' }).click();
    await draw(a, [[0.2, 0.5], [0.5, 0.35], [0.8, 0.5]]);
    await expect(strokes(b, 'live')).toHaveAttribute('data-strokes', '2');
    await draw(a, [[0.2, 0.8], [0.8, 0.8]]);
    await expect(strokes(b, 'live')).toHaveAttribute('data-strokes', '3');
    await expect.poll(() => inkAt(b, 'live', 0.5, 0.8)).toBe(true);
    await shot('live-three-lines');
    await a.getByRole('button', { name: 'Undo' }).click();
    await expect(strokes(b, 'live')).toHaveAttribute('data-strokes', '2');
    await expect.poll(() => inkAt(b, 'live', 0.5, 0.8)).toBe(false);
    await a.getByRole('button', { name: 'Clear page' }).click();
    await expect(strokes(b, 'live')).toHaveAttribute('data-strokes', '0');
    await expect.poll(() => inkAt(b, 'live', 0.5, 0.2)).toBe(false);
    await a.getByRole('button', { name: 'Undo' }).click();
    await expect(strokes(b, 'live')).toHaveAttribute('data-strokes', '2');
    await expect.poll(() => inkAt(b, 'live', 0.5, 0.2)).toBe(true);
  });

  await step('live: a late joiner sees the page and the line in progress, and the rest of it', async () => {
    await goto(b, at({ view: 'thumbs' }));
    await draw(a, [[0.1, 0.9], [0.4, 0.9]]);
    await draw(a, [[0.6, 0.9], [0.9, 0.9]]);
    await draw(a, [[0.1, 0.1], [0.1, 0.3], [0.3, 0.65]], { hold: true });
    await goto(b, at({ view: 'live', role: 'watch' }));
    await expect(b.getByTestId('ink')).toHaveAttribute('data-count', '4');
    await expect(b.getByTestId('ink')).toHaveAttribute('data-active', 'true');
    await expect.poll(() => inkAt(b, 'live', 0.1, 0.25)).toBe(true);
    const box = await sheet(a).boundingBox();
    await a.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.65, { steps: 12 });
    await expect.poll(() => inkAt(b, 'live', 0.6, 0.65)).toBe(true);
    await shot('late-joiner');
    await a.mouse.up();
    await expect(b.getByTestId('ink')).toHaveAttribute('data-count', '5');
    const points = (page) => page.evaluate(() => window.__canvasKit.drawing.strokes.map((s) => [...s.pts.slice(0, 2), ...s.pts.slice(-3, -1)]));
    await expect.poll(async () => JSON.stringify(await points(b))).toBe(JSON.stringify(await points(a)));
  });

  await step('live: a batch lost on the way is made good within 3 s', async () => {
    let dropped = 0;
    await b.routeWebSocket((url) => url.pathname.startsWith('/api'), (ws) => {
      const server = ws.connectToServer();
      server.onMessage((m) => {
        if (dropped === 0 && typeof m === 'string' && /"k":"b"/.test(m)) dropped++;
        else ws.send(m);
      });
    });
    await load(b, at({ view: 'live', role: 'watch' }));
    await expect(b.getByTestId('ink')).toHaveAttribute('data-count', '5');
    await draw(a, [[0.5, 0.05], [0.9, 0.05], [0.95, 0.4]], { steps: 15 });
    await expect(b.getByTestId('ink')).toHaveAttribute('data-count', '6', { timeout: 3000 });
    await expect.poll(() => inkAt(b, 'live', 0.7, 0.05)).toBe(true);
    expect(dropped).toBe(1);
  });

  await step('the pad does not scroll, zoom or select the page', async () => {
    await goto(a, at({ view: 'pad' }));
    const top = () => a.evaluate(() => Math.max(...[...document.querySelectorAll('*')].map((e) => e.scrollTop)));
    const cdp = await a.context().newCDPSession(a);
    const box = await sheet(a).boundingBox();
    const cx = box.x + box.width / 2;
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [{ x: cx, y: box.y + box.height - 20 }]);
    for (let i = 1; i <= 12; i++) await touch('touchMove', [{ x: cx + i, y: box.y + box.height - 20 - i * 22 }]);
    await touch('touchEnd', []);
    await expect(strokes(a, 'pad')).toHaveAttribute('data-strokes', '1');
    expect(await top()).toBe(0);
    await touch('touchStart', [{ x: cx - 20, y: box.y + 100, id: 0 }, { x: cx + 20, y: box.y + 100, id: 1 }]);
    for (let i = 1; i <= 8; i++) await touch('touchMove', [{ x: cx - 20 - i * 10, y: box.y + 100, id: 0 }, { x: cx + 20 + i * 10, y: box.y + 100, id: 1 }]);
    await touch('touchEnd', []);
    for (let i = 0; i < 2; i++) {
      await touch('touchStart', [{ x: cx, y: box.y + 200 }]);
      await touch('touchEnd', []);
    }
    expect(await a.evaluate(() => window.visualViewport.scale)).toBe(1);
    expect(await top()).toBe(0);
    // below the pad the page still scrolls
    await touch('touchStart', [{ x: 200, y: 800 }]);
    for (let i = 1; i <= 12; i++) await touch('touchMove', [{ x: 200, y: 800 - i * 20 }]);
    await touch('touchEnd', []);
    await expect.poll(top).toBeGreaterThan(0);
  });

  await step('canvas pixels follow the device pixel ratio, capped at 2', async () => {
    const cdp = await a.context().newCDPSession(a);
    for (const ratio of [1, 2, 3]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: ratio, mobile: true });
      await load(a, at({ view: 'pad', sample: 1 }));
      const [css, backing] = await sheet(a).evaluate((el) => [el.getBoundingClientRect().width, el.querySelector('canvas').width]);
      expect(Math.abs(backing - css * Math.min(ratio, 2))).toBeLessThanOrEqual(1);
    }
    await cdp.send('Emulation.clearDeviceMetricsOverride');
  });

  await step('rules: the ninth line is refused, the clock locks the pad, one line means one', async () => {
    await goto(a, at({ view: 'rules', rule: 'eight-lines' }));
    for (let i = 0; i < 9; i++) await draw(a, [[0.2, 0.1 + i * 0.1], [0.8, 0.1 + i * 0.1]], { steps: 3 });
    await expect(strokes(a, 'pad')).toHaveAttribute('data-strokes', '8');
    await expect(a.getByText('All 8 lines used. Undo to swap one.').first()).toBeVisible();
    await expect(a.getByRole('button', { name: 'Eraser' })).toHaveCount(0);
    expect(await bench(a, 'limits')).toEqual(['strokes']);
    await shot('eight-lines');
    await goto(b, at({ view: 'rules', rule: 'squall' }));
    await expect(b.getByRole('button', { name: 'Undo' })).toHaveCount(0);
    await goto(b, at({ view: 'rules', rule: 'last-drop' }));
    await draw(b, [[0.1, 0.1], [0.9, 0.1], [0.9, 0.5], [0.1, 0.5], [0.1, 0.9], [0.9, 0.9]], { steps: 10 });
    expect(await bench(b, 'limits')).toEqual(['ink']);
    await goto(b, at({ view: 'rules', rule: 'ten-seconds' }));
    await draw(b, [[0.1, 0.1], [0.9, 0.9]], { hold: true });
    await expect(b.getByText('Time. Pens down.').first()).toBeVisible({ timeout: 15000 });
    await expect(strokes(b, 'pad')).toHaveAttribute('data-strokes', '1');
    await b.mouse.up();
    await draw(b, [[0.1, 0.5], [0.9, 0.5]]);
    await expect(strokes(b, 'pad')).toHaveAttribute('data-strokes', '1');
    expect(await bench(b, 'limits')).toEqual(['time']);
  });

  await step('replay: ends on time at 1x and 4x, and scrubs', async () => {
    for (const [speed, want] of [[1, 3700], [4, 1450]]) {
      await goto(a, at({ view: 'replay', d: 'three', speed }));
      await expect.poll(async () => (await bench(a, 'ends')).length).toBe(1);
      const [took] = await bench(a, 'ends');
      log(`replay at ${speed}x ended after ${Math.round(took)} ms (want ${want})`);
      expect(took).toBeGreaterThan(want - 50);
      expect(took).toBeLessThan(want + 400); // frames are late on a busy machine; player.test covers the exact time
    }
    await expect(a.getByRole('button', { name: 'Watch again' })).toBeVisible();
    await a.getByRole('slider', { name: 'Replay position' }).fill('1400');
    expect(await inkAt(a, 'replay', 0.85, 0.244)).toBe(true);
    expect(await inkAt(a, 'replay', 0.2, 0.733)).toBe(false);
    await a.getByRole('slider', { name: 'Replay position' }).fill('2300');
    expect(await inkAt(a, 'replay', 0.2, 0.733)).toBe(true);
    expect(await inkAt(a, 'replay', 0.85, 0.733)).toBe(false);
    expect((await bench(a, 'ends')).length).toBe(1);
  });

  await step('replay with reduced motion: the finished picture, and still an end', async () => {
    await b.emulateMedia({ reducedMotion: 'reduce' });
    await goto(b, at({ view: 'replay', d: 'three' }));
    await expect(b.getByRole('button', { name: 'Play it back' })).toBeVisible();
    await expect.poll(async () => (await bench(b, 'ends')).length).toBe(1);
    expect(await inkAt(b, 'replay', 0.85, 0.733)).toBe(true);
    await b.getByRole('button', { name: 'Play it back' }).click();
    await expect(b.getByRole('button', { name: 'Pause' })).toBeVisible();
    await b.emulateMedia({ reducedMotion: 'no-preference' });
  });

  await step('thumbs and PNG', async () => {
    await goto(a, at({ view: 'thumbs' }));
    await expect(a.getByRole('img', { name: 'A drawing that cannot be read' })).toBeVisible();
    await expect.poll(async () => Boolean(await bench(a, 'png'))).toBe(true);
    const png = await bench(a, 'png');
    expect([png.type, png.width, png.height]).toEqual(['image/png', 512, 640]);
    expect(png.erased).toEqual([251, 245, 230, 255]);
    expect(png.inked).toEqual([212, 68, 58, 255]);
    await expect(a.getByRole('img', { name: 'The otter as a PNG' })).toBeVisible();
    await shot('thumbs');
  });

  await step('saved while the other phone is offline: both see the same drawings later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket connection/);
    await goto(a, at({ view: 'saved' }));
    await goto(b, at({ view: 'saved' }));
    await expect(b.getByTestId('stored-one')).toHaveAttribute('data-status', 'missing');
    await b.context().setOffline(true);
    await draw(a, [[0.2, 0.2], [0.8, 0.8]]);
    await a.getByRole('button', { name: 'Save one' }).click();
    await draw(a, [[0.8, 0.2], [0.2, 0.8]]);
    await a.getByRole('button', { name: 'Save two' }).click();
    await a.getByRole('button', { name: 'Save big' }).click();
    for (const id of ['one', 'two', 'big']) await expect(a.getByTestId(`stored-${id}`)).toHaveAttribute('data-status', 'ready');
    for (const s of await bench(a, 'saves')) log(`saved ${s.chars} characters in ${s.chunks} documents, resolved in ${Math.round(s.ms)} ms`);
    await expect(b.getByTestId('stored-one')).toHaveAttribute('data-status', 'missing');
    await b.context().setOffline(false);
    const facts = (page, id) => page.getByTestId(`stored-${id}`).evaluate((el) => `${el.dataset.status} ${el.dataset.strokes} ${el.dataset.ms}`);
    for (const id of ['one', 'two', 'big']) {
      await expect(b.getByTestId(`stored-${id}`)).toHaveAttribute('data-status', 'ready', { timeout: 30000 });
      expect(await facts(b, id)).toBe(await facts(a, id));
    }
    const before = await facts(a, 'two');
    await reload(a);
    await expect(a.getByTestId('stored-two')).toHaveAttribute('data-status', 'ready');
    expect(await facts(a, 'two')).toBe(before);
    await a.getByRole('button', { name: 'Shrink big' }).click();
    await expect(b.getByTestId('stored-big')).toHaveAttribute('data-strokes', '1');
    await b.getByRole('button', { name: 'Delete big' }).click();
    await expect(a.getByTestId('stored-big')).toHaveAttribute('data-status', 'missing');
  });

  await step('sealed: locked until both have saved', async () => {
    await draw(a, [[0.2, 0.2], [0.8, 0.8]]);
    await a.getByRole('button', { name: 'Save sealed' }).click();
    await expect(a.getByTestId('stored-mine')).toHaveAttribute('data-status', 'ready');
    await expect(b.getByTestId('stored-theirs')).toHaveAttribute('data-status', 'locked');
    await expect(b.getByTestId('stored-theirs').locator('canvas')).toHaveCount(0);
    await draw(b, [[0.2, 0.8], [0.8, 0.2]]);
    await b.getByRole('button', { name: 'Save sealed' }).click();
    for (const page of [a, b]) {
      for (const id of ['mine', 'theirs']) await expect(page.getByTestId(`stored-${id}`)).toHaveAttribute('data-status', 'ready');
    }
  });

  await step('the drawing hand is remembered for the member', async () => {
    await goto(a, at({ view: 'pad' }));
    const eraserX = async () => (await a.getByRole('button', { name: 'Eraser' }).boundingBox()).x;
    expect(await eraserX()).toBeGreaterThan(195);
    await a.getByRole('radio', { name: 'Left' }).click();
    await expect.poll(eraserX).toBeLessThan(195);
    await reload(a);
    await expect.poll(eraserX).toBeLessThan(195);
    await shot('left-hand');
    // the same member on another device: a browser with empty storage
    const other = await a.context().browser().newContext({ viewport: { width: 390, height: 844 } });
    const page = await other.newPage();
    await page.goto(`${baseUrl}${at({ view: 'pad' })}#devtoken=${encodeURIComponent(pair.a.token)}`, { timeout: 90000 });
    await expect(page.getByRole('radio', { name: 'Left' })).toBeChecked({ timeout: 30000 });
    expect((await page.getByRole('button', { name: 'Eraser' }).boundingBox()).x).toBeLessThan(195);
    await other.close();
  });

  await step('performance probe', async () => {
    await goto(a, at({ view: 'probe' }));
    await a.getByRole('button', { name: 'Run probe' }).click();
    // Finishing takes long on a crowded machine (15 redraws, 15 reference loops); what counts is the time per sample.
    await expect.poll(async () => Boolean(await bench(a, 'probe')), { timeout: 90000 }).toBe(true);
    const p = await bench(a, 'probe');
    log(`${p.sampleMs.toFixed(3)} ms per sample; full redraw of the heavy page: median ${p.redrawMs.toFixed(1)} ms, best ${p.bestMs.toFixed(1)} ms`);
    log(`(a fixed 20M-step loop took ${p.loopMs.toFixed(0)} ms at best on this machine; the redraw target of 8 ms is for an idle desktop)`);
    expect(p.sampleMs).toBeLessThan(1);
  });
}
