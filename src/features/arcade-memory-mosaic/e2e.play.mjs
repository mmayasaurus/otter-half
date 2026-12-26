// Two phones, one table: tap-to-move, a live hold with its soft lock, joins on both phones, hand-over and reload, the
// finish and the gallery, a surprise with its note, and a photo cut into 24.
import { deflateSync } from 'node:zlib';

export const timeout = 900;

const WAIT = 20_000;
const HOOK = '__mosaic';

/** A small colourful PNG made here, so no picture has to live in the repository. */
function png(w, h) {
  const table = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    let crc = 0xffffffff;
    for (const b of body) crc = table[(crc ^ b) & 255] ^ (crc >>> 8);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const at = y * (w * 3 + 1) + 1 + x * 3;
      const ring = Math.sin(Math.hypot(x - w * 0.6, y - h * 0.4) / 26);
      raw[at] = 120 + (x / w) * 110 + ring * 24;
      raw[at + 1] = 90 + (y / h) * 100 + ring * 40;
      raw[at + 2] = 190 - (x / w) * 100 - ring * 30;
    }
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const ready = (page) => page.waitForFunction((k) => window[k]?.ready === true, HOOK, { timeout: WAIT });
const joined = (page, n) => page.waitForFunction(([k, want]) => window[k]?.joined() === want, [HOOK, n], { timeout: WAIT });
const spot = (page, fn, p) => page.evaluate(([k, f, i]) => window[k][f](i), [HOOK, fn, p]);
const settle = (page) => page.waitForTimeout(450);

async function place(page, p) {
  const from = await spot(page, 'pieceCenter', p);
  await page.touchscreen.tap(from.x, from.y);
  await page.getByText('Tap where it should go').waitFor({ timeout: 5000 });
  const to = await spot(page, 'homeCenter', p);
  await page.touchscreen.tap(to.x, to.y);
  await page.getByText('Tap where it should go').waitFor({ state: 'detached', timeout: 5000 });
  await settle(page);
}

/** Waits until a piece lies still: a busy machine draws few frames, so the pieces may tumble out slowly. */
async function rest(page, p) {
  let now = await spot(page, 'pieceCenter', p);
  for (let k = 0; k < 20; k++) {
    await page.waitForTimeout(250);
    const next = await spot(page, 'pieceCenter', p);
    const still = Math.hypot(next.x - now.x, next.y - now.y) < 0.5;
    now = next;
    if (still) break;
  }
  return now;
}

/** Drags with the finger where it must be for the piece itself to sit at `to` (the lift keeps it above the finger). */
async function dragOnto(page, p, to) {
  let finger = to;
  for (let i = 0; i < 8; i++) {
    await page.mouse.move(finger.x, finger.y, { steps: 6 });
    const now = await rest(page, p);
    if (Math.hypot(to.x - now.x, to.y - now.y) < 3) return;
    finger = { x: finger.x + to.x - now.x, y: finger.y + to.y - now.y };
  }
}

async function start(page, scene, count) {
  await page.getByTestId('ak-mode-new').tap();
  await page.getByTestId(`scene-${scene}`).tap();
  await page.getByRole('radio', { name: `${count} pieces`, exact: true }).tap();
}

/** What the server keeps in the platform's collections: the only proof that something happened exactly once. */
async function kept(page, token, name) {
  const coll = name === 'inbox' ? 'core.inbox' : `core.${name}.${new Date().toISOString().slice(0, 7)}`;
  return page.evaluate(async ([coll, t]) => {
    const res = await fetch(`/api/docs?coll=${coll}&since=0`, { headers: { Authorization: `Bearer ${t}` } });
    return (await res.json()).docs.filter((d) => d.data?.feature === 'arcade-memory-mosaic');
  }, [coll, token]);
}

const home = (page) => page.goto(new URL('/f/arcade-memory-mosaic', page.url()).href);

export default async function ({ a, b, pair, shot, step, expect, reload, allowErrors }) {
  if (!b) {
    await step('alone: the lobby invites, and a mosaic can still be cut', async () => {
      await expect(a.getByText('Nothing on the table yet')).toBeVisible();
      await shot('unpaired-lobby');
      await start(a, 'lantern-raft', 12);
      await a.getByTestId('mosaic-cut').tap();
      await ready(a);
      await place(a, 0);
      await joined(a, 1);
      await shot('unpaired-board');
    });
    return;
  }
  const nameA = pair?.a?.name;

  await step('the empty lobby', async () => {
    await expect(a.getByText('Nothing on the table yet')).toBeVisible();
    await shot('lobby-empty');
  });

  await step('A cuts a Cove scene into 12; B finds it in the lobby', async () => {
    await start(a, 'lantern-raft', 12);
    await a.waitForTimeout(600);
    await shot('new-mosaic');
    await a.getByTestId('mosaic-cut').tap();
    await ready(a);
    const row = b.getByTestId('mosaic-row');
    await expect(row).toBeVisible();
    await shot('row-arrives');
    // A's own board is open by now, and must not have taken B's notice away. B opening the mosaic does.
    const news = async () => (await kept(b, pair.b.token, 'inbox')).filter((d) => /tipped out a new mosaic/.test(d.data.title)).map((d) => d.data.to);
    await a.waitForTimeout(1000);
    await expect.poll(news).toEqual([pair.b.memberId]);
    await row.getByRole('button').first().tap();
    await ready(b);
    await expect(a.getByTestId('partner-here')).toBeVisible();
    await expect.poll(news).toEqual([]);
    await a.waitForTimeout(700);
    await shot('table');
  });

  await step('A places a corner with two taps; both phones see it', async () => {
    await place(a, 0);
    await joined(a, 1);
    await joined(b, 1);
  });

  await step('A holds a piece; B sees who has it and cannot take it', async () => {
    const from = await spot(a, 'pieceCenter', 1);
    const to = await spot(a, 'homeCenter', 1);
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    await a.mouse.move(from.x, from.y);
    await a.mouse.down();
    await a.mouse.move(mid.x, mid.y, { steps: 8 });
    await expect(b.getByTestId('partner-hold')).toBeVisible();
    await b.waitForTimeout(500);
    const held = await spot(b, 'pieceCenter', 1);
    await b.touchscreen.tap(held.x, held.y);
    await b.waitForTimeout(300);
    await expect(b.getByText('Tap where it should go')).toHaveCount(0);
    await shot('partner-hold');
    await dragOnto(a, 1, { x: to.x + 4, y: to.y + 4 });
    await b.waitForTimeout(500);
    await shot('about-to-snap');
    await a.mouse.up();
    await joined(a, 2);
    await joined(b, 2);
    await expect(b.getByTestId('partner-hold')).toBeHidden();
    await shot('two-joined');
  });

  await step('A leaves; B carries on alone; A comes back to the news', async () => {
    await a.getByTestId('ak-pause').tap();
    await shot('pause');
    await home(a);
    await expect(a.getByTestId('mosaic-row')).toBeVisible();
    for (const p of [2, 3, 5]) await place(b, p);
    await joined(b, 5);
    await expect(a.getByText('5 of 12')).toBeVisible();
    await shot('lobby-progress');
    await a.getByTestId('mosaic-row').getByRole('button').first().tap();
    await ready(a);
    await joined(a, 5);
    await expect(a.getByText(/joined 3 pieces while you were away/)).toBeVisible();
    await shot('while-you-were-away');
  });

  await step('a reload keeps the table exactly', async () => {
    const before = await b.evaluate((k) => window[k].layout(), HOOK);
    await reload(b);
    await ready(b);
    await joined(b, 5);
    const after = await b.evaluate((k) => window[k].layout(), HOOK);
    expect(after).toEqual(before);
  });

  await step('offline on both sides: every join survives', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to load resource/);
    await a.context().setOffline(true);
    await b.context().setOffline(true);
    await place(a, 6);
    await place(b, 8);
    await joined(a, 6);
    await joined(b, 6);
    await a.context().setOffline(false);
    await b.context().setOffline(false);
    await a.waitForFunction((k) => window[k]?.joined() === 7, HOOK, { timeout: 60_000 });
    await b.waitForFunction((k) => window[k]?.joined() === 7, HOOK, { timeout: 60_000 });
    const [one, two] = await Promise.all([a, b].map((p) => p.evaluate((k) => window[k].layout(), HOOK)));
    expect(one).toEqual(two);
  });

  await step('edges filter, guide and lid', async () => {
    await b.getByRole('button', { name: /^Edges/ }).tap();
    await expect(b.getByRole('button', { name: /hidden/ })).toBeVisible();
    await b.getByRole('button', { name: 'Guide' }).tap();
    await b.waitForTimeout(300);
    await shot('edges-and-guide');
    await b.getByRole('button', { name: /^Edges/ }).tap();
    await b.getByTestId('mosaic-lid-button').tap();
    await expect(b.getByTestId('mosaic-lid')).toBeVisible();
    await b.waitForTimeout(300);
    await shot('lid');
    await b.getByTestId('mosaic-lid-button').tap();
    await expect(b.getByTestId('mosaic-lid')).toHaveCount(0);
  });

  await step('B finishes; both phones celebrate', async () => {
    for (const p of [9, 10, 11, 4]) await place(b, p);
    await joined(b, 11);
    await shot('one-to-go');
    await place(b, 7);
    await expect(a.getByTestId('mosaic-headline')).toBeVisible();
    await expect(b.getByTestId('mosaic-headline')).toBeVisible();
    await a.waitForTimeout(1200);
    await shot('finish');
    const words = await Promise.all([a, b].map((p) => p.getByTestId('mosaic-headline').innerText()));
    expect(words[0]).toBe(words[1]);
  });

  await step('one feed line, by the partner who placed the last piece, and one Pearl', async () => {
    await expect.poll(async () => (await kept(a, pair.a.token, 'activity')).length).toBe(1);
    await a.waitForTimeout(3000);
    const feed = await kept(a, pair.a.token, 'activity');
    expect(feed).toHaveLength(1);
    expect(feed[0].data.text).toBe('finished a 12-piece mosaic together');
    expect(feed[0].data.by ?? feed[0].createdBy).toBe(pair.b.memberId);
    const ledger = await kept(a, pair.a.token, 'ledger');
    expect(ledger.reduce((sum, d) => sum + (d.data.pearls ?? 0), 0)).toBe(1);
    expect(ledger.filter((d) => d.data.reason === 'Finished a mosaic')).toHaveLength(0);
  });

  await step('it hangs in the gallery with the tally', async () => {
    await a.getByRole('button', { name: 'Hang it in the gallery' }).tap();
    const tally = a.getByTestId('gallery-tally');
    await expect(tally).toContainText('3');
    await expect(tally).toContainText('9');
    if (nameA) await expect(tally).toContainText(`${nameA} 3`);
    await a.getByLabel('Caption').fill('The night we made lanterns.');
    await a.waitForTimeout(1000);
    await shot('gallery-detail');
    await a.goto(new URL('/f/arcade-memory-mosaic/gallery', a.url()).href);
    await expect(a.getByTestId('gallery-card')).toHaveCount(1);
    await shot('gallery');
  });

  await step('A wraps a surprise; B unwraps it and reads the note at the end', async () => {
    await home(a);
    await a.getByTestId('ak-mode-gift').tap();
    await a.getByTestId('scene-night-cove').tap();
    await a.getByRole('radio', { name: '12 pieces', exact: true }).tap();
    await a.getByLabel('Your note').fill('For the night we could not sleep. Same time tomorrow?');
    await a.waitForTimeout(1000);
    await shot('wrap');
    await a.getByTestId('mosaic-cut').tap();
    await home(b);
    await expect(b.getByText('For you', { exact: true })).toBeVisible();
    await shot('surprise-row');
    await b.getByTestId('mosaic-row').getByRole('button').first().tap();
    await ready(b);
    await expect(b.getByTestId('mosaic-lid-button')).toHaveCount(0);
    await b.waitForTimeout(1000);
    await a.getByTestId('mosaic-row').getByRole('button').first().tap();
    await ready(a);
    await expect(a.getByText(/You can watch/)).toBeVisible();
    await shot('surprise-board');
    for (let p = 0; p < 11; p++) await place(b, p);
    await joined(a, 11);
    // The note must open even with the author's phone, and the server, out of reach.
    await b.context().setOffline(true);
    await place(b, 11);
    await expect(b.getByTestId('mosaic-note')).toContainText('Same time tomorrow?');
    await b.waitForTimeout(1500);
    await shot('surprise-finish');
  });

  await step('finished offline: it hangs at once, and is settled when the connection is back', async () => {
    await b.getByRole('button', { name: 'Hang it in the gallery' }).tap();
    await expect(b.getByTestId('gallery-tally')).toContainText('12');
    await b.waitForTimeout(1500);
    await expect(b.getByTestId('gallery-tally')).toBeVisible();
    await expect(b.getByTestId('mosaic-headline')).toHaveCount(0);
    // The author is elsewhere when it is settled, and still sees the finish first when opening it from the gallery.
    await a.goto(new URL('/f/arcade-memory-mosaic/gallery', a.url()).href);
    await expect(a.getByTestId('gallery-card')).toHaveCount(1);
    await b.context().setOffline(false);
    await expect(a.getByTestId('gallery-card')).toHaveCount(2, { timeout: 60_000 });
    await a.getByTestId('gallery-card').first().tap();
    await expect(a.getByTestId('mosaic-headline')).toBeVisible({ timeout: 60_000 });
    await expect(a.getByTestId('mosaic-note')).toContainText('Same time tomorrow?');
    await a.waitForTimeout(1500);
    await shot('author-sees-the-finish');
    await a.getByRole('button', { name: 'Hang it in the gallery' }).tap();
    await expect(a.getByTestId('gallery-tally')).toBeVisible();
    await a.waitForTimeout(1000);
    await expect(a.getByTestId('mosaic-headline')).toHaveCount(0);
    // Seen offline, paid once back: the solver and the author each get their own Shells.
    await expect.poll(async () => (await kept(a, pair.a.token, 'ledger')).filter((d) => /gift/i.test(d.data.reason)).map((d) => d.data.by).sort())
      .toEqual([pair.a.memberId, pair.b.memberId].sort());
    const texts = (await kept(a, pair.a.token, 'activity')).map((d) => d.data.text);
    expect(texts.filter((t) => t === `finished a surprise mosaic from ${nameA}`)).toHaveLength(1);
    expect(texts).toHaveLength(2);
  });

  await step('A cuts a photo into 24, with the stopwatch on', async () => {
    await home(a);
    await a.getByTestId('ak-mode-new').tap();
    await a.getByTestId('mosaic-file').setInputFiles({ name: 'beach.png', mimeType: 'image/png', buffer: png(900, 700) });
    await expect(a.getByTestId('mosaic-preview')).toBeVisible();
    await a.getByRole('radio', { name: '24 pieces', exact: true }).tap();
    await a.getByRole('switch', { name: /Stopwatch/ }).tap();
    await a.waitForTimeout(400);
    await shot('photo-preview');
    await a.getByTestId('mosaic-cut').tap();
    await ready(a);
    expect(await a.evaluate((k) => window[k].groups(), HOOK)).toBe(24);
    await rest(a, 0);
    await a.waitForTimeout(1200);
    await shot('photo-board');
  });

  await step('taken off the table, it is gone from both phones', async () => {
    await home(b);
    await expect(b.getByTestId('mosaic-row')).toHaveCount(1);
    await a.getByTestId('ak-pause').tap();
    await a.getByRole('button', { name: 'Take this mosaic off the table' }).tap();
    await a.waitForTimeout(400);
    await shot('remove');
    await a.getByRole('button', { name: 'Take it off', exact: true }).tap();
    await expect(a.getByText('Taken off the table.')).toBeVisible();
    await expect(b.getByTestId('mosaic-row')).toHaveCount(0);
    await shot('lobby-with-gallery');
  });
}
