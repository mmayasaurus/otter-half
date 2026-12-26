// Two phones and one board (spec section 10, items 2–4, 6–14, 16, 17).
//   node scripts/play.mjs us-board                 --theme dark | --w 360 | --reduced-motion | --unpaired
export const timeout = 600;

const PURSE = '/f/meta-services-demo';

export default async function ({ a, b, shot, step, expect, open, goto, reload, allowErrors, pair, log }) {
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const sheet = (p) => p.getByRole('dialog');
  const pin = (p, kind) => p.locator(`[data-board] [data-item][data-kind="${kind}"]`);
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const docs = (p, coll) => p.evaluate(async (c) => (await import('/src/core/sdk/index.ts')).db.list(c).map((d) => ({ id: d.id, ...d.data, pending: d.pending })), coll);
  const doc = async (p, id) => (await docs(p, 'us-board.items')).find((d) => d.id === id);
  const inbox = (p) => p.evaluate(async () => (await import('/src/core/sdk/index.ts')).db.list('core.inbox').map((d) => d.data));
  const strokes = (p) => p.locator('[data-paper]').getAttribute('data-strokes').then(Number);
  const add = async (p, what) => {
    await btn(p, 'Pin something').click();
    await sheet(p).getByRole('button', { name: what, exact: true }).click();
  };
  const note = async (p, text, color) => {
    await add(p, 'Note');
    await p.getByLabel('Your note').fill(text);
    if (color) await p.getByRole('radio', { name: color }).click();
    await btn(p, 'Pin it').click();
    await expect(p.locator('[data-board]')).toBeVisible();
  };
  /** Points in paper fractions. */
  const draw = async (p, points) => {
    const box = await p.locator('[data-paper]').boundingBox();
    const at = ([x, y]) => [box.x + x * box.width, box.y + y * box.height];
    await p.mouse.move(...at(points[0]));
    await p.mouse.down();
    for (const q of points.slice(1)) await p.mouse.move(...at(q), { steps: 6 });
    await p.mouse.up();
    await p.waitForTimeout(60);
  };
  const arc = (cx, cy, r, from, to, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / n;
    return [cx + r * Math.cos(t), cy + r * 0.8 * Math.sin(t)];
  });
  const touch = async (p) => {
    const cdp = await p.context().newCDPSession(p);
    const fire = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    return { down: (...pts) => fire('touchStart', pts), move: (...pts) => fire('touchMove', pts), up: () => fire('touchEnd', []) };
  };
  const middle = async (l) => {
    const r = await l.boundingBox();
    return [r.x + r.width / 2, r.y + r.height / 2];
  };
  /** Where a finger would touch a pin: the free spot nearest its middle, since pins may lie over each other. */
  const spot = async (l) => {
    await l.scrollIntoViewIfNeeded();
    return l.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const free = [];
      for (let i = 1; i < 10; i++) for (let j = 1; j < 10; j++) {
        const at = [r.x + (r.width * i) / 10, r.y + (r.height * j) / 10];
        if (el.contains(document.elementFromPoint(...at))) free.push([(i - 5) ** 2 + (j - 5) ** 2, at]);
      }
      return free.sort((x, y) => x[0] - y[0])[0][1];
    });
  };
  const tapPin = async (p, l) => {
    await p.waitForTimeout(400); // a pin that has just landed is still moving
    await p.mouse.click(...(await spot(l)));
  };
  const png = (p, w, h) => p.evaluate(([width, height]) => {
    const c = Object.assign(document.createElement('canvas'), { width, height });
    const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, 'coral');
    sky.addColorStop(0.55, 'moccasin');
    sky.addColorStop(0.56, 'teal');
    sky.addColorStop(1, 'midnightblue');
    g.fillStyle = sky;
    g.fillRect(0, 0, width, height);
    g.fillStyle = 'cornsilk';
    g.beginPath();
    g.arc(width * 0.6, height * 0.5, height * 0.12, Math.PI, 0);
    g.fill();
    return c.toDataURL('image/png').split(',')[1];
  }, [w, h]);

  if (!b) {
    await step('alone: everything but the doodle note works, nothing is new', async () => {
      await expect(a.getByText('A clean board')).toBeVisible();
      await expect(a.getByText(/when they climb aboard/)).toBeVisible();
      await note(a, 'Hello, empty raft', 'Moss');
      await expect(pin(a, 'note')).toHaveCount(1);
      await expect(a.locator('[data-new]')).toHaveCount(0);
      await add(a, /^Doodle note/);
      await expect(sheet(a).getByText('A doodle note needs someone to open it')).toBeVisible();
      await fits(a);
    });
    await shot('unpaired');
    return;
  }

  const A = pair.a.name;
  const B = pair.b.name;
  let pearlsBefore = 0;
  const pearls = async (p) => {
    await goto(p, PURSE);
    await p.waitForTimeout(1200);
    return Number((await p.getByTestId('pearls').innerText()).replace(/\D/g, ''));
  };
  await step('the purse before we start', async () => {
    pearlsBefore = await pearls(a);
    await open(a, '/');
  });

  await step('a clean board invites', async () => {
    for (const p of [a, b]) {
      await expect(p.getByText('A clean board')).toBeVisible();
      await fits(p);
    }
  });
  await shot('empty');

  await step('A writes a note; it falls onto the board', async () => {
    await btn(a, 'Pin a note').click();
    await a.getByLabel('Your note').fill('Soup tonight?');
    await a.getByRole('radio', { name: 'Coral' }).click();
  });
  await shot('note-editor');
  let noteId;
  await step('B sees it within two seconds, new; it stops being new after a look; A never sees any of that', async () => {
    // The dot lives for a second and a half: a slow machine may look too late, so B's page keeps the list itself.
    await b.evaluate(() => {
      window.newPins = [];
      const look = () => document.querySelectorAll('[data-new]').forEach((el) => window.newPins.push([el.closest('button').getAttribute('aria-label'), Date.now()]));
      new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true });
    });
    const sent = Date.now();
    await btn(a, 'Pin it').click();
    await expect(pin(b, 'note')).toBeVisible();
    await shot('note-lands', { settle: false });
    await expect(b.locator('[data-new]')).toHaveCount(0);
    const labels = await b.evaluate(() => window.newPins);
    expect(labels[0]?.[0]).toBe(`New. Note from ${A}: Soup tonight?`);
    log(`a pin reached B's board after ${labels[0][1] - sent} ms, tap included`);
    await expect(a.locator('[data-new]')).toHaveCount(0);
    noteId = await pin(a, 'note').getAttribute('data-item');
    expect((await inbox(b)).filter((l) => l.feature === 'us-board')).toHaveLength(0); // B was watching
  });

  await step('a sticker and a photo with a caption', async () => {
    await add(a, 'Sticker');
    await sheet(a).getByRole('button').nth(4).click();
    await expect(pin(a, 'sticker')).toHaveCount(1);
    await btn(a, 'Pin something').click();
    await a.locator('input[type="file"]').setInputFiles({ name: 'cove.png', mimeType: 'image/png', buffer: Buffer.from(await png(a, 900, 640), 'base64') });
    await sheet(a).getByLabel('Caption').fill('Evening at the cove');
    await shot('photo-sheet');
    await sheet(a).getByRole('button', { name: 'Pin it' }).click();
    await expect(pin(a, 'photo')).toHaveCount(1);
    await expect(pin(b, 'photo')).toHaveCount(1);
  });

  await step('long-press lifts a pin, a drag moves it, the corner and two fingers resize it', async () => {
    const t = await touch(a);
    await a.waitForTimeout(500);
    const from = await spot(pin(a, 'note'));
    const before = await doc(a, noteId);
    await t.down(from);
    await a.waitForTimeout(330);
    await expect(pin(a, 'note')).toHaveAttribute('data-lift', 'true');
    for (let i = 1; i <= 8; i++) await t.move([from[0] - i * 7, from[1] - i * 12]);
    await shot('lifted', { settle: false });
    await t.up();
    await expect(a.getByRole('toolbar', { name: 'Arrange this pin' })).toBeVisible();
    await expect.poll(async () => (await doc(b, noteId)).y).toBeLessThan(before.y - 100);
    const handle = await middle(a.locator('[data-resize]'));
    await t.down(handle);
    for (let i = 1; i <= 5; i++) await t.move([handle[0] + i * 6, handle[1] + i * 6]);
    await t.up();
    await expect.poll(async () => (await doc(b, noteId)).w).toBeGreaterThan(before.w + 30);
    const wide = (await doc(a, noteId)).w;
    await t.down([120, 400], [260, 400]);
    for (let i = 1; i <= 5; i++) await t.move([120 + i * 6, 400], [260 - i * 6, 400]);
    await t.up();
    await expect.poll(async () => (await doc(b, noteId)).w).toBeLessThan(wide - 30);
    await fits(a);
  });

  await step('the same with buttons only, from the viewer', async () => {
    await btn(a, 'Done').click();
    await tapPin(a, pin(a, 'note'));
    await expect(sheet(a).getByText(`Pinned by ${A}`, { exact: false })).toBeVisible();
    await shot('viewer-note');
    await sheet(a).getByRole('button', { name: 'Arrange' }).click();
    const was = await doc(a, noteId);
    await btn(a, 'Move right').click();
    await btn(a, 'Bigger').click();
    await btn(a, 'Tilt').click();
    await btn(a, 'To front').click();
    await btn(a, 'Done').click();
    await expect.poll(async () => { const d = await doc(b, noteId); return [d.x - was.x, d.w > was.w, d.rot !== was.rot, d.z > was.z]; }).toEqual([40, true, true, true]);
  });

  await step('B unpins the note and takes it back', async () => {
    await tapPin(b, pin(b, 'note'));
    await sheet(b).getByRole('button', { name: 'More' }).click();
    await b.getByRole('menuitem', { name: 'Unpin' }).click();
    await expect(pin(a, 'note')).toHaveCount(0);
    await btn(b, 'Undo').click();
    await expect(pin(a, 'note')).toHaveCount(1);
  });

  let doodleId;
  await step('A starts a doodle; B sees where A is and joins', async () => {
    await add(a, /^Doodle$/);
    await expect(a.getByText(`Draw anything. ${B} will find it.`)).toBeVisible();
    await a.getByRole('radio', { name: 'Lagoon' }).click();
    await a.getByRole('radio', { name: 'Bold' }).click();
    await draw(a, arc(0.5, 0.55, 0.3, 0, Math.PI));
    await draw(a, [[0.18, 0.55], [0.5, 0.56], [0.82, 0.55]]);
    expect(await strokes(a)).toBe(2);
    doodleId = a.url().match(/doodle\/([^/]+)\/draw/)[1];
    await expect(b.getByText(`${A} is drawing here`)).toBeVisible();
    await shot('partner-draws');
    await tapPin(b, pin(b, 'doodle'));
    await sheet(b).getByRole('button', { name: `Join ${A}` }).click();
    await expect.poll(() => strokes(b)).toBe(2);
    await expect(a.getByText(`${B} is drawing with you`)).toBeVisible();
  });

  await step("B's line shows on A's paper while it is drawn, and lands within two seconds: one Pearl", async () => {
    await b.getByRole('radio', { name: 'Coral' }).click();
    const box = await b.locator('[data-paper]').boundingBox();
    await b.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.42);
    await b.mouse.down();
    await b.mouse.move(box.x + box.width * 0.46, box.y + box.height * 0.2, { steps: 12 });
    await b.waitForTimeout(200);
    await expect(a.locator('[data-tip]')).toHaveCSS('opacity', '1');
    expect(await strokes(a)).toBe(2);
    await shot('live-line', { settle: false });
    const lifted = Date.now();
    await b.mouse.up();
    await expect.poll(() => strokes(a), { intervals: [100] }).toBe(3);
    log(`B's stroke was on A's paper ${Date.now() - lifted} ms after the pen lifted`);
    for (const p of [a, b]) await expect(p.getByText('You drew together').first()).toBeVisible();
    await shot('drew-together', { settle: false });
    await draw(b, [[0.6, 0.42], [0.55, 0.3], [0.62, 0.2]]);
    await expect.poll(() => strokes(a)).toBe(4);
  });

  await step('undo is mine alone; clearing asks first and Undo restores it all', async () => {
    await btn(a, 'Undo').click();
    await expect.poll(() => strokes(b)).toBe(3);
    await btn(a, 'Redo').click();
    await expect.poll(() => strokes(b)).toBe(4);
    await btn(a, 'Eraser').click();
    await draw(a, [[0.3, 0.6], [0.7, 0.6]]);
    await expect.poll(() => strokes(b)).toBe(5);
    await btn(a, 'Undo').click();
    await expect.poll(() => strokes(b)).toBe(4);
    await btn(a, 'Doodle options').click();
    await shot('pad-options');
    await sheet(a).getByRole('button', { name: 'Clear the page' }).click();
    await expect(a.getByText(`That clears ${B}'s ink too. Undo brings it all back.`)).toBeVisible();
    await btn(a, 'Clear page').click();
    await expect.poll(() => strokes(b)).toBe(0);
    await btn(a, 'Undo').first().click();
    await expect.poll(() => strokes(b)).toBe(4);
  });

  await step('A goes offline: both keep drawing, and nothing is lost', async () => {
    allowErrors(/./);
    await a.context().setOffline(true);
    await a.getByRole('radio', { name: 'Plum' }).click();
    for (const y of [0.75, 0.8, 0.85]) await draw(a, [[0.25, y], [0.75, y]]);
    expect(await strokes(a)).toBe(7);
    await expect(a.getByText('Offline. Your ink will sync later.')).toBeVisible({ timeout: 30000 });
    for (const x of [0.12, 0.88]) await draw(b, [[x, 0.1], [x, 0.3]]);
    expect(await strokes(b)).toBe(6);
    await shot('offline-pad');
    await a.context().setOffline(false);
    await expect.poll(() => strokes(a), { timeout: 40000 }).toBe(9);
    await expect.poll(() => strokes(b), { timeout: 20000 }).toBe(9);
    const order = (p) => docs(p, `us-board.ink.${doodleId}`).then((l) => l.map((d) => d.id).join());
    expect(await order(a)).toBe(await order(b));
  });

  await step('a reload in the pad keeps the page; undo still reaches back; Done returns to the board', async () => {
    await reload(a);
    await expect.poll(() => strokes(a)).toBe(9);
    await btn(a, 'Undo').click();
    await expect.poll(() => strokes(b)).toBe(8);
    await shot('pad');
    await btn(b, 'Done').click();
    await btn(a, 'Done').click();
    for (const p of [a, b]) await expect(pin(p, 'doodle')).toBeVisible();
  });
  await shot('board');

  await step('a doodle note: drawn in secret, kept as a draft, sent whole', async () => {
    await goto(b, '/');
    await add(a, new RegExp(`^Doodle note for ${B}`));
    const send = btn(a, `Send to ${B}`);
    await expect(send).toBeDisabled();
    await a.getByRole('radio', { name: 'Coral' }).click();
    await draw(a, [[0.5, 0.75], [0.2, 0.45], [0.25, 0.28], [0.4, 0.27], [0.5, 0.4], [0.6, 0.27], [0.75, 0.28], [0.8, 0.45], [0.5, 0.75]]);
    await expect(send).toBeEnabled();
    await a.getByLabel('A few words').fill('For no reason');
    await a.waitForTimeout(700);
    await btn(a, 'Close').click();
    await add(a, new RegExp(`^Doodle note for ${B}`));
    await expect(a.getByText('Picked up where you left off')).toBeVisible();
    expect(await strokes(a)).toBe(1);
    expect((await inbox(b)).filter((l) => /left you/.test(l.title))).toHaveLength(0);
    await shot('gift-pad');
    await send.click();
    await expect(a.getByText(`Sent. It's waiting at the top of ${B}'s board.`)).toBeVisible();
    await expect.poll(async () => (await inbox(b)).some((l) => l.title === `${A} left you a doodle`)).toBe(true);
    for (const l of await inbox(b)) expect(JSON.stringify(l)).not.toMatch(/Soup|no reason|Evening/);
  });

  await step('B finds it wrapped, unties it, and it is an ordinary doodle from then on', async () => {
    await open(b, '/');
    const strip = b.getByRole('region', { name: 'Drifted in for you' });
    await expect(strip).toBeVisible();
    await expect(strip.getByRole('button')).toHaveCount(1);
    await b.waitForTimeout(2200); // scrolling past never opens it
    await expect(strip).toBeVisible();
    await shot('gift-wrapped');
    await strip.getByRole('button').click();
    await expect(sheet(b).getByText(`A doodle note from ${A}`)).toBeVisible();
    await expect(sheet(b).getByText('For no reason')).toBeVisible();
    await shot('gift-open');
    await sheet(b).getByRole('button', { name: 'Close' }).click();
    await expect(strip).toHaveCount(0);
    await expect(pin(b, 'doodle')).toHaveCount(2);
  });

  await step('the list says the same, and its menus work', async () => {
    await btn(b, 'Show as list').click();
    await expect(b.locator('[data-row]')).toHaveCount(5);
    await b.locator('[data-row]').filter({ hasText: 'Soup tonight?' }).getByRole('button', { name: /^Options for/ }).click();
    await b.getByRole('menuitem', { name: 'Move to the top' }).click();
    await expect.poll(async () => (await doc(a, noteId)).y).toBeLessThan(700);
    await b.waitForTimeout(400);
    await shot('list');
    await btn(b, 'Show as board').click();
  });

  await step('a link to one pin opens it over the board, also after a reload', async () => {
    await open(b, `/note/${noteId}`);
    await expect(sheet(b).getByText('Soup tonight?')).toBeVisible();
    await reload(b);
    await expect(sheet(b).getByText('Soup tonight?')).toBeVisible();
    await sheet(b).getByRole('button', { name: 'Close' }).click();
    await expect(sheet(b)).toHaveCount(0);
    await expect(b.locator('[data-board]')).toBeVisible();
    await open(b, '/note/nothing-here');
    await expect(b.getByText('That one has drifted away for good')).toBeVisible();
    await expect(b.locator('[data-board]')).toBeVisible();
  });

  let places;
  await step('the tide takes the board on both phones', async () => {
    places = (await docs(a, 'us-board.items')).map((d) => [d.id, d.x, d.y, d.w]).sort();
    await btn(a, 'Board options').click();
    await a.getByRole('menuitem', { name: 'Let the tide take it' }).click();
    await expect(a.getByText(/All 5 pins drift to the archive/)).toBeVisible();
    await btn(a, 'Let it go').click();
    await a.waitForTimeout(500);
    await shot('tide', { settle: false });
    await expect(b.getByText(`${A} let the tide take the board`)).toBeVisible();
    for (const p of [a, b]) await expect(p.getByText('Fresh as low tide')).toBeVisible();
  });
  await shot('low-tide');

  await step('the archive holds one board with five pins, just as it was', async () => {
    await btn(a, 'Board options').click();
    await a.getByRole('menuitem', { name: 'Archive' }).click();
    await expect(a.locator('[data-wash]')).toHaveCount(1);
    await expect(a.getByText('5 pins')).toBeVisible();
    await shot('archive');
    await a.locator('[data-wash] button').first().click();
    await expect(a.locator('[data-washed="5"]')).toBeVisible();
    await shot('washed-board');
    await tapPin(a, a.locator('[data-washed] [data-kind="sticker"]'));
    await sheet(a).getByRole('button', { name: 'Pin back on the board' }).click();
    await expect(pin(b, 'sticker')).toHaveCount(1);
  });

  await step('B brings the rest back, right where it was', async () => {
    await open(b, '/archive');
    await btn(b, 'Bring it back').click();
    await expect(b.locator('[data-wash]')).toHaveCount(0);
    await expect(b.getByText('Nothing has drifted off yet')).toBeVisible();
    await open(a, '/');
    await expect(a.locator('[data-board] [data-item]')).toHaveCount(5);
    const sticker = await pin(a, 'sticker').getAttribute('data-item');
    const now = (await docs(a, 'us-board.items')).map((d) => [d.id, d.x, d.y, d.w]).sort();
    expect(now.filter(([id]) => id !== sticker)).toEqual(places.filter(([id]) => id !== sticker));
  });

  await step('three quick pins make one line in the inbox', async () => {
    await goto(b, '/');
    await a.evaluate(() => sessionStorage.removeItem('us-board.burst')); // a fresh run, however fast this machine is
    for (const text of ['One', 'Two', 'Three']) await note(a, text);
    await expect.poll(async () => (await inbox(b)).filter((l) => l.feature === 'us-board' && /pinned/.test(l.title)).map((l) => l.title)).toEqual([`${A} pinned 3 notes`]);
    log(JSON.stringify((await inbox(b)).filter((l) => l.feature === 'us-board').map((l) => l.title)));
  });

  await step('a phone put away in the middle of a new doodle has pinned it all the same', async () => {
    await add(a, /^Doodle$/);
    await draw(a, [[0.2, 0.3], [0.5, 0.6], [0.8, 0.3]]);
    await a.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.visibilityState;
    });
    const lines = async () => (await inbox(b)).filter((l) => l.feature === 'us-board' && /pinned/.test(l.title)).map((l) => l.title);
    await expect.poll(lines).toEqual([`${A} pinned 4 things on the Drift Board`]);
    await btn(a, 'Done').click();
    await expect(pin(a, 'doodle')).toHaveCount(3);
    await a.waitForTimeout(500);
    expect(await lines()).toEqual([`${A} pinned 4 things on the Drift Board`]); // and it is told once
  });

  await step('off the grid: pinning, moving and unpinning go on; photos and the tide say why they cannot', async () => {
    await open(b, '/');
    await a.context().setOffline(true);
    await expect(a.getByText("Offline. Pins will sync when you're back.")).toBeVisible({ timeout: 30000 });
    await note(a, 'From the tunnel');
    const mine = a.getByRole('button', { name: `Note from ${A}: From the tunnel` });
    await expect(mine).toBeVisible();
    await tapPin(a, mine);
    await sheet(a).getByRole('button', { name: 'Arrange' }).click();
    await btn(a, 'Move left').click();
    await btn(a, 'Done').click();
    await tapPin(a, pin(a, 'sticker'));
    await sheet(a).getByRole('button', { name: 'More' }).click();
    await a.getByRole('menuitem', { name: 'Unpin' }).click();
    await expect(pin(a, 'sticker')).toHaveCount(0);
    await shot('offline-board');
    await btn(a, 'Board options').click();
    await expect(a.getByRole('menuitem', { name: /Let the tide take it/ })).toBeDisabled();
    await expect(a.getByText('The tide needs a connection.')).toBeVisible();
    await a.keyboard.press('Escape');
    await btn(a, 'Pin something').click();
    await a.locator('input[type="file"]').setInputFiles({ name: 'later.png', mimeType: 'image/png', buffer: Buffer.from(await png(a, 400, 500), 'base64') });
    await expect(sheet(a).getByRole('button', { name: 'Pin it' })).toBeDisabled();
    await expect(sheet(a).getByText(/Photos need a connection/)).toBeVisible();
    await sheet(a).getByRole('button', { name: 'Close' }).click();
    expect((await docs(b, 'us-board.items')).some((d) => d.text === 'From the tunnel')).toBe(false);
    await a.context().setOffline(false);
    await expect.poll(async () => (await docs(b, 'us-board.items')).some((d) => d.text === 'From the tunnel'), { timeout: 40000 }).toBe(true);
    await expect(pin(b, 'sticker')).toHaveCount(0);
    await expect.poll(async () => (await docs(a, 'us-board.items')).filter((d) => d.pending).length).toBe(0);
  });

  await step('three hundred strokes fill a page; one undo makes room', async () => {
    await add(a, /^Doodle$/);
    const id = a.url().match(/doodle\/([^/]+)\/draw/)[1];
    await a.evaluate(async ([doodle, by]) => {
      const { db, newId, now } = await import('/src/core/sdk/index.ts');
      const { encodePoints } = await import('/src/features/us-board/codec.ts');
      const pens = ['ink', 'kelp', 'coral', 'sun', 'lagoon', 'plum'];
      const ops = Array.from({ length: 298 }, (_, n) => {
        const pts = Array.from({ length: 60 }, (_x, i) => {
          const t = i / 9 + n / 7;
          return { x: 500 + (60 + n * 1.3) * Math.cos(t), y: 625 + (60 + n * 1.7) * Math.sin(t * 1.1) };
        });
        return { op: 'set', coll: `us-board.ink.${doodle}`, id: newId(), data: { by, at: now(), pen: pens[n % 6], w: 1 + (n % 2), p: encodePoints(pts) } };
      });
      for (let i = 0; i < ops.length; i += 100) await db.batch(ops.slice(i, i + 100));
    }, [id, pair.a.memberId]);
    await expect(a.getByText('2 strokes of room left')).toBeVisible();
    await draw(a, [[0.1, 0.05], [0.9, 0.05]]);
    await expect(a.getByText('1 stroke of room left')).toBeVisible();
    await draw(a, [[0.1, 0.95], [0.9, 0.95]]);
    await expect(a.getByText('This page is full. Undo a little, or start a fresh doodle.')).toBeVisible();
    await draw(a, [[0.1, 0.5], [0.9, 0.5]]);
    expect(await strokes(a)).toBe(300);
    await shot('full-page');
    const took = await a.evaluate(async (doodle) => {
      const { db } = await import('/src/core/sdk/index.ts');
      const { paintAll } = await import('/src/features/us-board/paint.ts');
      const rows = db.list(`us-board.ink.${doodle}`).map((d) => ({ ...d.data, id: d.id }));
      const canvas = Object.assign(document.createElement('canvas'), { width: 748, height: 935 });
      const times = Array.from({ length: 5 }, () => {
        const from = performance.now();
        paintAll(canvas, rows);
        canvas.getContext('2d').getImageData(0, 0, 1, 1); // wait until it is really painted
        return performance.now() - from;
      });
      return times.map((t) => Math.round(t)).join(', ');
    }, id);
    log(`painting 300 strokes took ${took} ms on this machine`);
    await btn(a, 'Undo').click();
    await expect(a.getByText('1 stroke of room left')).toBeVisible();
    await btn(a, 'Done').click();
  });

  await step('sixty pins: the board says it is full, and a doodle note finds a place', async () => {
    const seeded = await a.evaluate(async (by) => {
      const { db, newId, now } = await import('/src/core/sdk/index.ts');
      const on = db.list('us-board.items').filter((d) => !d.data.deletedAt && !d.data.washId).length;
      const lines = ['Tea?', 'Good luck today', 'Nap at three', 'You were right', 'Ask me about the heron', 'Left the good cheese for you'];
      const colors = ['sand', 'coral', 'kelp', 'pearl', 'moss', 'sun'];
      const ops = Array.from({ length: 60 - on }, (_, n) => {
        const at = now();
        return { op: 'set', coll: 'us-board.items', id: newId(), data: { kind: 'note', text: lines[n % 6], color: colors[(n * 5) % 6], x: 190 + (n % 3) * 310, y: 900 + Math.floor(n / 3) * 300, w: 280, rot: (n % 7) - 3, z: at, by, pinnedAt: at, freshAt: at, freshBy: by } };
      });
      await db.batch(ops);
      return ops.length;
    }, pair.a.memberId);
    expect(seeded).toBeGreaterThan(40);
    await expect(a.locator('[data-board] [data-item]')).toHaveCount(60);
    await expect(a.getByText('Getting crowded. Let the tide take it?')).toBeVisible();
    await expect(b.locator('[data-board] [data-item]')).toHaveCount(60);
    await a.getByText('Getting crowded. Let the tide take it?').click({ trial: true }); // over the pins, not under them
    await shot('crowded');
    await btn(a, 'Pin something').click();
    await expect(sheet(a).getByText('The board is full. Unpin something, or let the tide take it.')).toBeVisible();
    await expect(sheet(a).getByRole('button', { name: 'Note', exact: true })).toBeDisabled();
    await expect(sheet(a).getByRole('button', { name: new RegExp(`^Doodle note for ${B}`) })).toBeEnabled();
    await shot('board-full');
    await sheet(a).getByRole('button', { name: 'Close' }).click();
    for (const p of [a, b]) await fits(p);
  });

  await step('both let the tide in at the same moment: one wash, and one phone hears it was beaten to it', async () => {
    const ask = async (p) => {
      await btn(p, 'Board options').click();
      await p.getByRole('menuitem', { name: 'Let the tide take it' }).click();
      await expect(btn(p, 'Let it go')).toBeVisible();
    };
    await ask(a);
    await ask(b);
    const before = (await docs(a, 'us-board.archive')).length;
    await Promise.all([a, b].map((p) => btn(p, 'Let it go').click()));
    await expect.poll(async () => (await Promise.all([a, b].map((p) => p.getByText(/just let the tide in/).count()))).reduce((x, y) => x + y)).toBe(1);
    for (const p of [a, b]) await expect(p.getByText('Fresh as low tide')).toBeVisible();
    const washes = await docs(a, 'us-board.archive');
    expect(washes).toHaveLength(before + 1);
    const last = washes.at(-1).id;
    expect((await docs(b, 'us-board.items')).filter((d) => d.washId === last)).toHaveLength(60);
  });

  await step('exactly one Pearl for drawing together', async () => {
    expect(await pearls(b)).toBe(pearlsBefore + 1);
    for (const p of [a, b]) await fits(p);
  });
}
