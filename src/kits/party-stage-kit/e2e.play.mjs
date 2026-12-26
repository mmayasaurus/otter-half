// Two phones, one sealed pair (acceptance 19), then the whole gallery on one phone: target sizes, overflow,
// console, network, and the three full-screen layers (acceptance 14, 17, 18).
import { loadavg } from 'node:os';

const PAGE = '/src/kits/party-stage-kit/dev/demo.html';
export const route = `${PAGE}?only=phones`;
export const timeout = 420;
/** gallery/Gallery.tsx, GALLERY_SECTIONS */
const SECTIONS = 11;

const demo = (page) => page.getByTestId('two-phone-demo');
const bubble = (page, state) => demo(page).locator(`[data-stage="SealedBubble"][data-state="${state}"]`);
const live = (page) => demo(page).locator('[data-reveal-live]');


/** Where each reveal header's otter is drawn, against its panel. The pet kit's reaction plays for about 1.5 s. */
const otters = (page) => demo(page).locator('[data-reveal-panel]').evaluateAll((panels) => panels.map((panel) => {
  const box = panel.getBoundingClientRect();
  const drawn = [...panel.querySelectorAll('[data-stage="PartnerOtter"] svg')].map((el) => el.getBoundingClientRect());
  return {
    reaction: panel.querySelectorAll('[data-otter-reaction]').length,
    outside: drawn.filter((r) => r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1).length,
    widest: Math.max(...drawn.map((r) => Math.round(r.width))),
    nameLeft: Math.round(panel.querySelector('[data-stage="PartnerOtter"] + span').getBoundingClientRect().left - box.left),
  };
}));

export default async function ({ a, b, shot, step, expect, goto, allowErrors, log }) {
  // B is taken offline on purpose, so its background sync cannot reach the server for a moment.
  allowErrors(/ERR_INTERNET_DISCONNECTED/);

  await step('B drops off; A picks and seals, and reads nothing about B', async () => {
    await expect(bubble(a, 'empty')).toBeVisible();
    await expect(bubble(b, 'empty')).toBeVisible();
    await b.context().setOffline(true);
    await demo(a).getByRole('radio', { name: 'Fog picnic' }).click();
    await demo(a).getByRole('button', { name: 'Seal it' }).click();
    await expect(bubble(a, 'mine')).toBeVisible();
    await expect(demo(a).getByRole('button', { name: 'Sealed' })).toHaveAttribute('aria-disabled', 'true');
    await expect(demo(a).locator('[data-stage="WaitingPanel"] button')).toHaveCount(2);
    const body = await demo(a).locator('[data-stage="SessionShell"]').innerText();
    expect(body).not.toContain('Blake');
    expect(body).not.toMatch(/waiting|hasn't|not answered|offline/i);
    await b.waitForTimeout(1000);
    await expect(bubble(b, 'empty')).toBeVisible();
    await shot('sealed-alone');
  });

  await step('B returns; the bubble is there and says so', async () => {
    await b.context().setOffline(false);
    await expect(bubble(b, 'theirs')).toBeVisible({ timeout: 45000 });
    await expect(bubble(b, 'theirs')).toHaveAttribute('aria-label', 'A bubble from Avery is ready for you');
    await expect(demo(b).locator('[data-partner-state="sealed"]')).toBeVisible();
    await shot('bubble-ready');
  });

  await step('B seals; both phones pop together and hear the same sentence', async () => {
    await demo(b).getByRole('radio', { name: 'Dark museum' }).click();
    await demo(b).getByRole('button', { name: 'Seal it' }).click();
    // popDelay can only line the phones up when both know about the second seal 300 ms before the shared moment. On an
    // overloaded machine the message itself can arrive after it; the kit then falls back to its local delay, and the
    // round says nothing about the shared pop. Such a round is logged and played again. A round that was in time must
    // be within 400 ms, and at least one round has to be in time.
    let together = false;
    for (let round = 1; round <= 5 && !together; round += 1) {
      if (round > 1) {
        await demo(a).getByRole('button', { name: 'Reset both phones' }).click();
        for (const p of [a, b]) await expect(bubble(p, 'empty')).toBeVisible();
        await demo(a).getByRole('radio', { name: 'Fog picnic' }).click();
        await demo(a).getByRole('button', { name: 'Seal it' }).click();
        await expect(bubble(b, 'theirs')).toBeVisible();
        await demo(b).getByRole('radio', { name: 'Dark museum' }).click();
        await demo(b).getByRole('button', { name: 'Seal it' }).click();
      }
      // Server time, read inside the pages, so the harness's own lag is not part of the measurement.
      for (const p of [a, b]) await p.waitForFunction((n) => window.__stagePops?.length >= n, round, { timeout: 30000 });
      const pops = await Promise.all([a, b].map((p) => p.evaluate(() => window.__stagePops.at(-1))));
      const apart = Math.abs(pops[0].popped - pops[1].popped);
      const told = pops.map((p, i) => `${'AB'[i]} knew at ${p.learned - p.target}, popped at ${p.popped - p.target}`);
      log(`round ${round}: ${apart} ms apart (ms from the shared moment: ${told.join('; ')}; load ${loadavg()[0].toFixed(0)})`);
      await expect(live(a)).toHaveText('Avery: Fog picnic. Blake: Dark museum. New discovery.');
      await expect(live(b)).toHaveText('Blake: Dark museum. Avery: Fog picnic. New discovery.');
      if (pops.every((p) => p.learned <= p.target - 300)) {
        expect(apart).toBeLessThan(400);
        for (const p of pops) expect(p.popped - (p.target - 1500)).toBeLessThan(3500); // since the second seal
        together = true;
      }
    }
    expect(together).toBe(true);
    await a.waitForTimeout(1500);
    await shot('revealed');
  });

  await step('A stamps once; reset empties both phones', async () => {
    const stamp = demo(a).locator('[data-stamp="sweetest"]');
    await stamp.click();
    await expect(stamp).toHaveAttribute('aria-pressed', 'true');
    await demo(a).getByRole('button', { name: 'Reset both phones' }).click();
    await expect(bubble(a, 'empty')).toBeVisible();
    await expect(bubble(b, 'empty')).toBeVisible();
  });

  await step('a Twin Tide: both otters react inside their own headers', async () => {
    for (const p of [a, b]) await demo(p).getByRole('radio', { name: 'Fog picnic' }).click();
    await demo(a).getByRole('button', { name: 'Seal it' }).click();
    await demo(b).getByRole('button', { name: 'Seal it' }).click();
    if (await a.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      await expect(demo(a).locator('[data-mood-badge="delighted"]')).toHaveCount(2, { timeout: 30000 });
      for (const o of await otters(a)) expect(o).toMatchObject({ reaction: 0, outside: 0 });
      await shot('twin-still', { settle: 0 });
      return;
    }
    const reaction = demo(a).locator('[data-otter-reaction]').first();
    await expect(reaction).toBeAttached({ timeout: 30000 });
    const during = await otters(a);
    log(`during the reaction: ${JSON.stringify(during)}`);
    await shot('twin-reaction', { settle: 0 });
    await expect(demo(a).locator('[data-otter-reaction]')).toHaveCount(0, { timeout: 15000 });
    const after = await otters(a);
    expect(during.some((o) => o.reaction === 1)).toBe(true);
    for (const o of [...during, ...after]) {
      expect(o.outside).toBe(0);
      expect(o.widest).toBeLessThanOrEqual(41);
    }
    expect(during.map((o) => o.nameLeft)).toEqual(after.map((o) => o.nameLeft));
  });

  const strangers = [];
  a.on('request', (r) => {
    const url = new URL(r.url());
    if (!/^(data|blob):$/.test(url.protocol) && url.hostname !== '127.0.0.1') strangers.push(r.url());
  });

  for (const width of [360, 430]) {
    await step(`the whole gallery at ${width} px: 44 px targets, no sideways scroll`, async () => {
      await a.setViewportSize({ width, height: 844 });
      await goto(a, PAGE);
      await expect(a.locator('[data-gallery]')).toHaveCount(SECTIONS);
      const report = await a.evaluate(() => {
        const main = document.querySelector('main');
        const small = [];
        for (const el of document.querySelectorAll('button, [role=radio], [role=button]')) {
          const r = el.getBoundingClientRect();
          if (r.width < 43.5 || r.height < 43.5) small.push(`${el.getAttribute('aria-label') ?? el.textContent} ${r.width.toFixed(1)}x${r.height.toFixed(1)}`);
        }
        return { small, over: main.scrollWidth - main.clientWidth, count: document.querySelectorAll('button').length };
      });
      expect(report.count).toBeGreaterThan(80);
      expect(report.small).toEqual([]);
      expect(report.over).toBeLessThanOrEqual(0);
    });
  }

  await step('text at 200% on the narrowest phone: whole words, a whole title, no sideways scroll', async () => {
    await a.setViewportSize({ width: 360, height: 844 });
    await goto(a, `${PAGE}?only=frame,prompt,answering`);
    await expect(a.locator('[data-gallery]')).toHaveCount(3);
    await a.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
      window.dispatchEvent(new Event('resize'));
    });
    await expect(a.locator('[data-large-title]').first()).toBeVisible();
    const report = await a.evaluate(() => {
      const main = document.querySelector('main');
      const ribbon = [...document.querySelectorAll('[data-stage=PromptCard] header span')].find((el) => /bottle from/.test(el.textContent));
      const title = document.querySelector('[data-large-title]');
      return { over: main.scrollWidth - main.clientWidth, ribbon: ribbon.getBoundingClientRect().height,
        title: title.scrollWidth - title.clientWidth, layouts: [...document.querySelectorAll('[data-stage=ChoiceRow]')].map((el) => el.dataset.layout) };
    });
    log(JSON.stringify(report));
    expect(report.over).toBeLessThanOrEqual(0);
    expect(report.title).toBeLessThanOrEqual(0);
    expect(report.ribbon).toBeLessThan(140);
    expect(new Set(report.layouts)).toEqual(new Set(['stack']));
    await a.locator('[data-gallery=prompt]').scrollIntoViewIfNeeded();
    await a.locator('[data-stage=PromptCard]').nth(3).scrollIntoViewIfNeeded();
    await shot('text-200', { settle: 300 });
  });

  for (const scale of [100, 200]) {
    await step(`long words at ${scale}%: they break inside their button and the screen`, async () => {
      await a.setViewportSize({ width: 360, height: 844 });
      await goto(a, `${PAGE}?only=long`);
      await expect(a.locator('[data-gallery=long]')).toBeVisible();
      await a.evaluate((s) => {
        document.documentElement.style.fontSize = `${s}%`;
        window.dispatchEvent(new Event('resize'));
      }, scale);
      await a.waitForTimeout(300);
      // The words themselves are measured (a Range), not their boxes: text can spill out of a box that fits.
      const spills = () => a.evaluate(() => {
        const found = [];
        const scope = document.querySelector('[data-stage-overlay]') ?? document.querySelector('main');
        const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const el = node.parentElement;
          if (node.data.trim() === '' || el.closest('.psk-sr-only, .sr-only, .truncate, .oh-screen__title')) continue;
          const box = el.closest('button, [role=radio], [data-reveal-panel], [data-stage]')?.getBoundingClientRect();
          range.selectNodeContents(node);
          for (const r of range.getClientRects()) {
            const left = Math.max(0, box?.left ?? 0);
            const right = Math.min(document.documentElement.clientWidth, box?.right ?? Infinity);
            if (r.width > 1 && (r.left < left - 1 || r.right > right + 1)) {
              found.push(`${node.data.slice(0, 40)} ${Math.round(r.left)}..${Math.round(r.right)} in ${Math.round(left)}..${Math.round(right)}`);
            }
          }
        }
        return found;
      });
      expect(await a.locator('[data-gallery=long] [data-stage]').count()).toBeGreaterThan(12);
      const height = await a.evaluate(() => document.querySelector('main').scrollHeight);
      await a.setViewportSize({ width: 360, height: Math.min(height, 5000) });
      await shot(`long-${scale}`, { only: 'a' });
      await a.setViewportSize({ width: 360, height: 844 });
      expect(await spills()).toEqual([]);
      const panels = await a.locator('[data-gallery=long] [data-reveal-panel]').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
      expect(panels[1] - panels[0] > 40).toBe(scale === 200); // one under the other, so a name keeps its letters together
      await a.getByRole('button', { name: 'Pass to a long name' }).click();
      await expect(a.locator('[data-stage-overlay]')).toBeVisible();
      await a.waitForTimeout(400);
      await shot(`long-pass-${scale}`, { only: 'a' });
      expect(await spills()).toEqual([]);
      await a.locator('[data-stage-overlay] button').click(); // taller than the screen, it scrolls to its button
      await expect(a.locator('[data-stage-overlay]')).toHaveCount(0);
    });
  }

  await step('Pass the Phone covers everything, and only its button leaves', async () => {
    await a.setViewportSize({ width: 390, height: 844 });
    await goto(a, `${PAGE}?only=waiting`);
    await a.getByRole('button', { name: 'Pass the phone' }).click();
    const cover = a.getByRole('dialog', { name: 'Pass the phone to Blake' });
    await expect(cover).toBeVisible();
    const top = await a.evaluate(() => {
      const layer = document.querySelector('[data-stage-overlay]');
      const points = [[8, 8], [380, 8], [195, 60], [8, 836], [380, 836], [195, 780]];
      return { covered: points.every(([x, y]) => layer.contains(document.elementFromPoint(x, y))),
        alpha: getComputedStyle(layer).backgroundColor, opacity: getComputedStyle(layer).opacity };
    });
    expect(top.covered).toBe(true);
    expect(top.opacity).toBe('1');
    expect(top.alpha).not.toMatch(/\/|rgba/);
    await a.keyboard.press('Escape');
    await expect(cover).toBeVisible();
    const here = a.url();
    await a.goBack();
    await a.waitForTimeout(600);
    expect(a.url()).toBe(here);
    await expect(cover).toBeVisible(); // the first answer stays covered
    await shot('pass-the-phone');
    await a.waitForTimeout(450);
    await cover.getByRole('button', { name: "I'm Blake" }).click();
    await expect(cover).toHaveCount(0);
    await expect(a.getByRole('button', { name: 'Pass the phone' })).toBeFocused();
  });

  await step('Talking has no digits and Escape goes back', async () => {
    await a.getByRole('button', { name: 'Talk for a bit' }).click();
    const layer = a.getByRole('dialog', { name: 'Take your time' });
    await expect(layer).toBeVisible();
    await a.waitForTimeout(400);
    expect(await layer.innerText()).not.toMatch(/\d/);
    await shot('talking');
    await a.keyboard.press('Escape');
    await expect(layer).toHaveCount(0);
  });

  await step('the back gesture closes a layer, and only the layer', async () => {
    await a.waitForTimeout(500);
    const here = a.url();
    await a.getByRole('button', { name: 'Talk for a bit' }).click();
    const layer = a.getByRole('dialog', { name: 'Take your time' });
    await expect(layer).toBeVisible();
    await a.waitForTimeout(500);
    await a.goBack();
    await expect(layer).toHaveCount(0);
    expect(a.url()).toBe(here);
    await expect(a.getByRole('button', { name: 'Talk for a bit' })).toBeFocused();
    await goto(a, `${PAGE}?only=endings`);
    await a.getByRole('button', { name: 'Read the book' }).click();
    await expect(a.locator('[data-book-page]')).toBeVisible();
    await a.waitForTimeout(500);
    await a.goBack();
    await expect(a.locator('[data-book-page]')).toHaveCount(0);
    expect(a.url()).toContain('only=endings');
  });

  await step('the book turns by tap, swipe, button and key', async () => {
    await goto(a, `${PAGE}?only=endings`);
    await a.getByRole('button', { name: 'Read the book' }).click();
    const book = a.locator('[data-book-page]');
    await expect(book).toHaveAttribute('data-book-page', 'cover');
    await a.waitForTimeout(300);
    await shot('book-cover');
    const box = await a.locator('[data-book-region]').boundingBox();
    const y = box.y + box.height / 2;
    await a.mouse.click(box.x + box.width * 0.9, y);
    await expect(book).toHaveAttribute('data-book-page', '1');
    await a.getByRole('button', { name: 'Next page' }).click();
    await expect(book).toHaveAttribute('data-book-page', '2');
    await a.waitForTimeout(300);
    await shot('book-page');
    await a.mouse.move(box.x + box.width * 0.7, y);
    await a.mouse.down();
    await a.mouse.move(box.x + box.width * 0.3, y, { steps: 6 });
    await a.mouse.up();
    await expect(book).toHaveAttribute('data-book-page', '3');
    await a.keyboard.press('ArrowLeft');
    await expect(book).toHaveAttribute('data-book-page', '2');
    for (const next of ['3', '4', 'end']) {
      await a.keyboard.press('ArrowRight');
      await expect(book).toHaveAttribute('data-book-page', next);
    }
    await a.getByRole('button', { name: 'Keep this book' }).click();
    await expect(a.getByRole('button', { name: 'On the shelf' })).toBeVisible();
    await a.waitForTimeout(300);
    await shot('book-end');
    await a.keyboard.press('Escape');
    await expect(book).toHaveCount(0);
  });

  await step('the gallery also opens with nobody signed in', async () => {
    const context = await a.context().browser().newContext({ viewport: { width: 360, height: 844 } });
    try {
      const guest = await context.newPage();
      const problems = [];
      guest.on('pageerror', (e) => problems.push(String(e)));
      await guest.goto(new URL(PAGE, a.url()).href);
      await expect(guest.locator('[data-gallery]')).toHaveCount(SECTIONS, { timeout: 60000 });
      await expect(guest.getByText('Open this page from a signed-in Raft to try it with both phones.')).toBeVisible();
      await expect(guest.locator('[data-reveal-content]').first()).toBeAttached({ timeout: 5000 });
      expect(problems).toEqual([]);
    } finally {
      await context.close();
    }
  });

  await step('nothing was fetched from anywhere else', async () => {
    expect(strangers).toEqual([]);
  });
}
