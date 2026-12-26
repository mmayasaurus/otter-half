// Line Fishing on two phones: a closed jetty, a first fish by hand, two hooks on one page, pegs, no signal, and a day's crate.
// Fish are chosen and played through window.__fishing (development builds only); what is checked is what the two phones show and keep.
export const timeout = 900;
const FISH = '/f/rpg-fishing';
const SAVE = '/src/kits/rpg-save/index.ts';
const SDK = '/src/core/sdk/index.ts';

export default async function ({ a, b, goto, step, shot, expect, reload, allowErrors }) {
  allowErrors(/ERR_INTERNET_DISCONNECTED|ERR_FAILED|WebSocket/);
  const long = { timeout: 45_000 };
  const both = [a, b];
  const button = (page, name) => page.getByRole('button', { name });
  const thumb = (page) => page.locator('.fish-thumb');
  const stage = (page) => page.locator('.fish-stage');
  const strip = (page) => page.getByTestId('strip');
  const phase = (page, is) => expect(stage(page)).toHaveAttribute('data-phase', is, long);
  const jetty = async (page, spot = 'bollard-end') => { await goto(page, `${FISH}/spot/${spot}`); await expect(thumb(page)).toBeVisible(long); };
  const fits = async (...pages) => {
    for (const page of pages) {
      const wide = await page.evaluate(() => [...document.querySelectorAll('button, a, input')].filter((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && !el.closest('[role="tablist"]') && (box.right > innerWidth + 1 || box.left < -1);
      }).map((el) => el.textContent).concat(document.documentElement.scrollWidth > innerWidth + 1 ? ['page'] : []));
      expect(wide).toEqual([]);
    }
  };
  /** One whole cast with a thumb that never gets it wrong. */
  const land = (page, species) => page.evaluate((id) => {
    const f = window.__fishing;
    f.advance(150, false);
    f.next(id);
    f.advance(30, true);
    let now = f.advance(1, false);
    for (let i = 0; i < 6000 && now !== 'landed' && now !== 'gone'; i++) now = f.advance(1, 'auto');
    f.advance(150, false);
    return now;
  }, species);
  const docs = (page, coll) => page.evaluate(async ([sdk, name]) => {
    const { db } = await import(sdk);
    await db.load(name);
    return db.list(name).map((d) => ({ id: d.id, ...d.data }));
  }, [SDK, coll]);
  const receipts = async (page, start) => (await page.evaluate(async ([save, sdk]) => {
    const { COLLECTIONS } = await import(save);
    const { db } = await import(sdk);
    await db.load(COLLECTIONS.receipts);
    return db.list(COLLECTIONS.receipts).map((d) => d.id);
  }, [SAVE, SDK])).filter((id) => id.startsWith(start)).sort();
  const page = (who, species) => goto(who, `${FISH}/book/${species}`);

  // the second phone is the smallest there is, and dark
  await b.setViewportSize({ width: 360, height: 640 });
  await b.emulateMedia({ colorScheme: 'dark' });

  await step('with one island tied every way in is closed, and says when it opens', async () => {
    await goto(a, `${FISH}/dev/seed?tie=ch0`);
    for (const path of ['', '/spot/bollard-end', '/book', '/book/harbor-dab']) {
      await goto(a, FISH + path);
      await expect(a.getByText('The rods are still in a knot')).toBeVisible(long);
      await expect(button(a, 'To the adventure')).toBeVisible();
    }
    await shot('closed', { only: 'a' });
  });

  await step('with two tied there are two places to sit, and a third that is not open yet', async () => {
    await goto(a, `${FISH}/dev/seed`);
    await goto(b, `${FISH}/dev/seed`);
    for (const p of both) {
      await expect(button(p, 'First cast')).toBeVisible(long);
      await expect(p.getByText(/^Opens when .+ is tied\.$/)).toBeVisible();
    }
    await a.waitForTimeout(800);
    await shot('empty', { fullPage: true });
    await fits(a, b);
    await goto(a, `${FISH}/spot/quiet-jetty`);
    await expect(button(a, 'First cast')).toBeVisible(long);
  });

  await step('the first cast: one long press and ordinary holding lands a Harbor Dab', async () => {
    await button(a, 'First cast').click();
    await expect(thumb(a)).toHaveText('Hold to cast', long);
    await a.waitForTimeout(700);
    await shot('ready', { only: 'a' });
    // anywhere on the water will do
    await a.mouse.move(180, 420);
    await a.mouse.down();
    await phase(a, 'aiming');
    await shot('aiming', { only: 'a', settle: 0 });
    await a.mouse.up();
    await phase(a, 'waiting');
    await shot('waiting', { only: 'a', settle: 0 });
    await phase(a, 'take');
    await a.mouse.down();
    await phase(a, 'reeling');
    await shot('reeling', { only: 'a', settle: 0 });
    await a.mouse.up();
    // from here a key is the thumb, pressed and let go inside the page: a real one, only quicker than this script could be
    await a.evaluate(() => {
      const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { key: ' ', bubbles: true }));
      let down = false;
      const timer = setInterval(() => {
        const s = window.__fishing?.state();
        if (!s || s.phase !== 'reeling') { if (down) key('keyup'); clearInterval(timer); return; }
        const want = s.T < s.B;
        if (want !== down) { down = want; key(want ? 'keydown' : 'keyup'); }
      }, 60);
    });
    await phase(a, 'landed');
    await expect(a.getByRole('heading', { name: 'Harbor Dab' })).toBeVisible(long);
    await expect(a.getByText('Entered in the book', { exact: true })).toBeVisible();
    await expect(a.getByText(/^Into the crate: \d /)).toBeVisible();
    const { time } = await a.evaluate(() => window.__fishing.state());
    expect(time).toBeLessThan(45); // time to take pictures included
    await a.waitForTimeout(700);
    await shot('landed', { only: 'a' });
    await fits(a);
  });

  await step('both at one spot: each sees the other line, and it goes when they go', async () => {
    await jetty(b);
    for (const p of both) await expect(p.getByTestId('partner-here')).toContainText('is fishing here too', long);
    await a.evaluate(() => window.__fishing.advance(200, false));
    await shot('two-lines');
    expect(await land(a, 'clerkfish')).toBe('landed');
    await expect(b.getByTestId('partner-here')).toHaveText('Fern landed a Clerkfish', { timeout: 10_000 });
    await shot('partner-lands');
    await button(b, 'Back').click();
    const left = Date.now();
    await expect(a.getByTestId('partner-here')).toHaveCount(0, { timeout: 10_000 });
    console.log(`    the other line was gone after ${Date.now() - left} ms`);
  });

  await step('one hook, then two: both phones show both sizes, my own first', async () => {
    await page(b, 'clerkfish');
    await expect(b.getByText(/^First landed by Fern, /)).toBeVisible(long);
    await expect(b.getByRole('img', { name: 'Met by one of you' })).toBeVisible();
    await expect(b.getByText('Fern has met this one.')).toBeVisible();
    await shot('one-hook', { only: 'b' });
    await jetty(b);
    expect(await land(b, 'clerkfish')).toBe('landed');
    await expect(b.getByText('You have both met this one now')).toBeVisible(long);
    await shot('both-met', { only: 'b' });
    await fits(b);
    await button(b, 'See its page').click();
    await page(a, 'clerkfish');
    for (const [p, names] of [[a, ['Fern', 'Moss']], [b, ['Moss', 'Fern']]]) {
      await expect(p.getByRole('img', { name: 'Met by both of you' })).toBeVisible(long);
      const lines = p.getByRole('listitem').filter({ hasText: 'Best: ' });
      await expect(lines).toHaveCount(2, long);
      for (const i of [0, 1]) await expect(lines.nth(i)).toContainText(names[i]);
    }
    await shot('two-hooks', { fullPage: true });
  });

  await step('the joint act is on record once, however many fish are shared', async () => {
    const id = 'joint.fishing.bollard-end';
    const halves = async (p) => (await p.evaluate(async ([save, sdk, key]) => {
      const { COLLECTIONS } = await import(save);
      const { db } = await import(sdk);
      await db.load(COLLECTIONS.receipts);
      return JSON.stringify(db.get(COLLECTIONS.receipts, key)?.data ?? null);
    }, [SAVE, SDK, id]));
    await expect.poll(() => halves(a), long).not.toBe('null');
    await a.waitForTimeout(1500);
    const once = await halves(a);
    console.log(`    ${once}`);
    await jetty(b);
    expect(await land(b, 'harbor-dab')).toBe('landed');
    await b.waitForTimeout(2500);
    expect(await receipts(b, 'joint.fishing.')).toEqual([id]);
    expect(await halves(a)).toBe(once);
  });

  await step('a remark on a peg reaches the other phone, and the next one replaces it', async () => {
    await page(a, 'clerkfish');
    await button(a, 'Pin my best one').click();
    await expect(a.getByRole('radio')).toHaveCount(8);
    await a.waitForTimeout(500);
    await shot('remark', { only: 'a' });
    const words = await a.locator('[role="radiogroup"] label').nth(3).textContent();
    await a.getByRole('radio').nth(3).click();
    await button(a, 'Hang it on my peg').click();
    await goto(b, FISH);
    await expect(b.getByTestId('their-peg')).toContainText('Clerkfish', long);
    await expect(b.getByTestId('their-peg')).toContainText(words);
    await page(a, 'harbor-dab');
    await button(a, 'Pin my best one').click();
    await button(a, 'Hang it on my peg').click();
    await expect(b.getByTestId('their-peg')).toContainText('Harbor Dab', long);
    await goto(a, FISH);
    await expect(a.getByTestId('my-peg')).toContainText('Harbor Dab', long);
    await a.waitForTimeout(800);
    await shot('quay', { fullPage: true });
    await fits(a, b);
  });

  await step('the book: who has been met, and blank pages with a hint', async () => {
    for (const p of both) await goto(p, `${FISH}/book`);
    for (const p of both) await expect(p.getByText('Not met').first()).toBeVisible(long);
    await a.waitForTimeout(500);
    await shot('book');
    await a.getByRole('tab', { name: 'Oddities' }).click();
    await page(b, 'bollard-goby');
    await expect(b.getByText('A blank page, and in no hurry.')).toBeVisible(long);
    await a.waitForTimeout(400);
    await shot('blank-pages');
    await fits(a, b);
  });

  await step('out of sight in the middle of a reel: held, and still on afterwards', async () => {
    await jetty(a);
    await a.evaluate(() => {
      const f = window.__fishing;
      f.next('bollard-goby');
      f.advance(20, true);
      let now = f.advance(1, false);
      for (let i = 0; i < 3000 && now !== 'reeling'; i++) now = f.advance(1, 'auto');
      f.advance(90, 'auto');
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.visibilityState;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(button(a, 'Resume')).toBeVisible(long);
    const was = await a.evaluate(() => window.__fishing.state());
    await a.waitForTimeout(1500);
    await shot('held', { only: 'a' });
    const is = await a.evaluate(() => window.__fishing.state());
    expect([is.phase, is.P]).toEqual([was.phase, was.P]);
    await button(a, 'Resume').click();
    await phase(a, 'reeling');
    expect(await a.evaluate(() => { let now = ''; for (let i = 0; i < 6000 && now !== 'landed' && now !== 'gone'; i++) now = window.__fishing.advance(1, 'auto'); return now; })).toBe('landed');
  });

  await step('two that got away: a relaxed line is offered once, and works', async () => {
    await jetty(b);
    const slip = () => b.evaluate(() => {
      const f = window.__fishing;
      f.advance(150, false);
      f.advance(20, true);
      let now = f.advance(1, false);
      for (let i = 0; i < 6000 && now !== 'gone'; i++) now = f.advance(1, now === 'reeling' ? false : 'auto');
      return now;
    });
    expect(await slip()).toBe('gone');
    expect(await slip()).toBe('gone');
    await expect(button(b, 'Try a relaxed line')).toBeVisible(long);
    await shot('offer', { only: 'b' });
    await button(b, 'Try a relaxed line').click();
    await button(b, 'Fishing settings').click();
    await expect(b.getByRole('switch', { name: 'Relaxed line' })).toBeChecked();
    await b.getByText('Left', { exact: true }).click();
    await b.waitForTimeout(500);
    await shot('settings', { only: 'b' });
    await b.keyboard.press('Escape');
    await expect(b.getByRole('switch')).toHaveCount(0, long);
    // relaxed, no thumb after the take; left-handed
    const end = await b.evaluate(() => {
      const f = window.__fishing;
      f.advance(150, false);
      f.advance(20, true);
      let now = f.advance(1, false);
      for (let i = 0; i < 3000 && now !== 'reeling'; i++) now = f.advance(1, 'auto');
      f.advance(200, false);
      return now;
    });
    expect(end).toBe('reeling');
    await shot('left-relaxed', { only: 'b' });
    expect(await b.evaluate(() => { let now = ''; for (let i = 0; i < 6000 && now !== 'landed' && now !== 'gone'; i++) now = window.__fishing.advance(1, false); return now; })).toBe('landed');
  });

  await step('no signal on either phone: each lands somebody new, and afterwards both books agree', async () => {
    for (const p of both) await jetty(p, 'shade-pool');
    await Promise.all(both.map((p) => p.context().setOffline(true)));
    expect(await land(a, 'moss-perch')).toBe('landed');
    expect(await land(b, 'moss-perch')).toBe('landed');
    expect(await land(b, 'hedge-blenny')).toBe('landed');
    for (const p of both) await expect(p.getByText('Entered in the book', { exact: true })).toBeVisible(long);
    await Promise.all(both.map((p) => p.context().setOffline(false)));
    const read = async (p) => (await docs(p, 'rpg-fishing.records')).filter((r) => /moss-perch|hedge-blenny/.test(r.id)).map((r) => `${r.id} ${r.n}`).sort();
    await expect.poll(async () => (await read(a)).length, long).toBe(3);
    await expect.poll(async () => (await read(b)).length, long).toBe(3);
    expect(await read(a)).toEqual(await read(b));
    expect((await read(a)).every((line) => line.endsWith(' 1'))).toBe(true);
    for (const p of both) await page(p, 'moss-perch');
    const first = await Promise.all(both.map((p) => p.getByText(/^First landed by /).textContent(long)));
    expect(first[0]).toBe(first[1]);
    expect(first[0]).toContain('Fern');
  });

  await step('the day\'s crate: landings without signal, a reload, then three parcels, once', async () => {
    const crate = async (p) => (await docs(p, 'rpg-fishing.crates'));
    await jetty(a);
    await a.context().setOffline(true);
    for (let i = 0; i < 5; i++) expect(await land(a, 'ferry-mullet')).toBe('landed');
    const before = (await receipts(a, 'grant.fish.')).length;
    // the app comes back up without ever reaching the other end
    const cut = (r) => r.abort();
    await a.goto('about:blank').catch(() => undefined);
    await a.context().route('**/api/**', cut);
    await a.context().setOffline(false);
    await a.goto(new URL(FISH, b.url()).href);
    await expect(a.getByTestId('crate')).toBeVisible(long);
    await expect(a.getByTestId('crate').getByRole('listitem').filter({ hasText: 'Opens at landing' })).toHaveCount(0, long);
    await a.waitForTimeout(500);
    await shot('crate', { only: 'a', fullPage: true });
    await a.context().unroute('**/api/**', cut);
    await reload(a);
    await expect(a.getByText('Crate full. The rest go back with thanks.')).toBeVisible(long);
    const mine = (await crate(a)).find((c) => Object.keys(c.parcels).length === 3);
    await expect.poll(async () => (await receipts(a, `grant.fish.${mine.day}.${mine.by}.`)).length, long).toBe(3);
    console.log(`    ${before} fishing grants before the signal came back, 3 of this phone after`);
    // one more goes in the book, and nowhere else
    await jetty(a);
    expect(await land(a, 'ferry-mullet')).toBe('landed');
    await expect(a.getByRole('heading', { name: 'Ferry Mullet' })).toBeVisible(long);
    await expect(a.getByText(/^Into the crate/)).toHaveCount(0);
    await a.waitForTimeout(1500);
    expect((await receipts(a, `grant.fish.${mine.day}.${mine.by}.`))).toHaveLength(3);
    expect(Object.keys((await crate(a)).find((c) => c.by === mine.by).parcels)).toHaveLength(3);
  });

  await step('everything is still there after a reload', async () => {
    for (const p of both) { await goto(p, FISH); await reload(p); }
    await expect(a.getByTestId('my-peg')).toContainText('Harbor Dab', long);
    await expect(b.getByTestId('their-peg')).toContainText('Harbor Dab', long);
    await shot('end', { fullPage: true });
  });
  await expect(strip(a)).toHaveCount(0);
}
