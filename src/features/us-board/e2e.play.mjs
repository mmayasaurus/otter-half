// Two phones and one board (spec section 10, items 2–4, 6, 7, 9–13, 16, 17).
//   node scripts/play.mjs us-board                 --theme dark | --w 360 | --reduced-motion | --unpaired
export const timeout = 420;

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
    await btn(a, 'Pin it').click();
    await expect(pin(b, 'note')).toBeVisible({ timeout: 2500 });
    await expect(b.locator('[data-new]')).toHaveCount(1);
    await expect(b.getByRole('button', { name: `New. Note from ${A}: Soup tonight?` })).toBeVisible();
    await shot('note-lands', { settle: false });
    await expect(b.locator('[data-new]')).toHaveCount(0, { timeout: 5000 });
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
    await expect(pin(a, 'photo')).toHaveCount(1, { timeout: 10000 });
    await expect(pin(b, 'photo')).toHaveCount(1);
  });

  await step('long-press lifts a pin, a drag moves it, the corner and two fingers resize it', async () => {
    const t = await touch(a);
    const from = await middle(pin(a, 'note'));
    const before = await doc(a, noteId);
    await a.waitForTimeout(500);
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
    await pin(a, 'note').getByRole('button').click();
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
    await pin(b, 'note').getByRole('button').click();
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
    await pin(b, 'doodle').getByRole('button').click();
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
    await b.mouse.up();
    await expect.poll(() => strokes(a), { timeout: 2000 }).toBe(3);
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
    await expect(b.getByText(`${A} let the tide take the board`)).toBeVisible({ timeout: 2500 });
    for (const p of [a, b]) await expect(p.getByText('Fresh as low tide')).toBeVisible({ timeout: 5000 });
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
    await a.locator('[data-washed] [data-kind="sticker"] button').click();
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
    for (const text of ['One', 'Two', 'Three']) await note(a, text);
    await expect.poll(async () => (await inbox(b)).filter((l) => l.feature === 'us-board' && /pinned/.test(l.title)).map((l) => l.title)).toEqual([`${A} pinned 3 notes`]);
    log(JSON.stringify((await inbox(b)).filter((l) => l.feature === 'us-board').map((l) => l.title)));
  });

  await step('exactly one Pearl for drawing together', async () => {
    expect(await pearls(b)).toBe(pearlsBefore + 1);
    for (const p of [a, b]) await fits(p);
  });
}
