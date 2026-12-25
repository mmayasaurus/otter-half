// Two phones, one art kit: the same seed and board give the same printouts, calm effects belong to one phone,
// and the kit works offline and stores nothing. A kit has no route, so each phone mounts the gallery as an
// overlay through the dev server.
export const timeout = 600;

const MOUNT = '/src/kits/arcade-board-kit/gallery-mount.tsx';

/**
 * Mount the gallery and wait for it. The dev server may reload a page once while it bundles dependencies, which
 * takes the overlay with it, and a busy one needs a while for the lazy gallery chunk: so look, mount if it is
 * missing, and look again.
 */
async function openGallery(page) {
  const gallery = page.getByTestId('board-kit-gallery');
  let lastError = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      await page.evaluate(async (path) => {
        if (document.getElementById('board-kit-gallery-host')) return;
        globalThis.__boardKitGallery = { seed: '20261225' };
        await import(/* @vite-ignore */ path);
      }, MOUNT);
      await gallery.waitFor({ timeout: 25_000 });
      return;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

/** Do two pictures of a canvas, taken a moment apart, differ? */
async function isMoving(page, id) {
  await page.locator(`#${id}`).scrollIntoViewIfNeeded();
  const grab = () => page.evaluate((x) => document.getElementById(x).toDataURL(), id);
  const first = await grab();
  await page.waitForTimeout(700);
  return (await grab()) !== first;
}

const text = (page, id) => page.getByTestId(id).innerText();

export default async function ({ a, b, shot, step, expect, reload, pair, baseUrl, allowErrors }) {
  await step('both phones open the gallery', async () => {
    await Promise.all([openGallery(a), openGallery(b)]);
  });

  await step('the same seed and board give identical printouts', async () => {
    const draws = await text(a, 'bag-probe');
    expect(draws.split(' ').length).toBe(30);
    expect(await text(b, 'bag-probe')).toBe(draws);
    const packed = await text(a, 'pack-probe');
    expect(packed.length).toBe(75);
    expect(await text(b, 'pack-probe')).toBe(packed);
  });

  await step('both phones draw both otters in the same colours', async () => {
    const crew = await text(a, 'crew-probe');
    expect(crew.split(' ').length).toBe(2);
    expect(await text(b, 'crew-probe')).toBe(crew);
    const pixels = (page) => page.evaluate(() => document.getElementById('crew').toDataURL());
    expect((await pixels(a)) === (await pixels(b))).toBe(true);
    for (const page of [a, b]) await page.getByTestId('crew-probe').scrollIntoViewIfNeeded();
  });
  await shot('probes');

  await step('calm effects on A leaves B lively', async () => {
    await a.getByRole('switch', { name: 'Calm effects' }).click();
    await a.getByRole('button', { name: 'Shake' }).click();
    await b.getByRole('button', { name: 'Shake' }).click();
    await expect(a.getByTestId('shake-probe')).toHaveText('calm \u2014 no shake');
    await expect(b.getByTestId('shake-probe')).toHaveText('medium: 200 ms / 6 px');
    expect(await isMoving(a, 'water-band')).toBe(false);
    expect(await isMoving(b, 'water-band')).toBe(true);
  });
  await shot('calm-a-lively-b');

  await step('the choice survives a reload, on A only', async () => {
    await reload(a);
    await openGallery(a);
    await expect(a.getByRole('switch', { name: 'Calm effects' })).toHaveAttribute('aria-checked', 'true');
    await expect(b.getByRole('switch', { name: 'Calm effects' })).toHaveAttribute('aria-checked', 'false');
  });

  await step('redrawing every frame does not grow the sprite cache', async () => {
    await b.waitForTimeout(1200);
    const before = await text(b, 'sprite-count');
    await b.waitForTimeout(3000);
    expect(await text(b, 'sprite-count')).toBe(before);
    expect(Number(before)).toBeLessThan(200);
  });

  await step('the kit stored no documents', async () => {
    const res = await fetch(`${baseUrl}/api/export`, { headers: { Authorization: `Bearer ${pair.a.token}` } });
    expect(res.status).toBe(200);
    expect((await res.text()).includes('arcade-board-kit')).toBe(false);
  });

  await step('every probe works with the network gone', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED|WebSocket|Failed to fetch|Failed to load resource/);
    await b.context().setOffline(true);
    await b.getByRole('button', { name: 'Shake' }).click();
    await expect(b.getByTestId('shake-probe')).toHaveText('medium: 200 ms / 6 px');
    for (let i = 0; i < 4; i++) await b.getByRole('button', { name: 'Chain pop' }).click();
    expect(await b.locator('[data-score-pop]').count()).toBeGreaterThan(0);
    await shot('offline-pops', { only: 'b', settle: 0 });
    expect(await isMoving(b, 'water-band')).toBe(true);
    await b.context().setOffline(false);
  });
}
